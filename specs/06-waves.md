# OdaEmUp — Spec 06: Oleadas (WaveManager)

## 1. Propósito
Define el sistema de oleadas **endless**: cuántos enemigos aparecen por oleada, en qué proporción, con qué cadencia y cómo escala la dificultad. Una oleada = una arena (spec 04).

## 2. Resumen del modelo

- Dificultad creciente **lineal + milestones**.
- Cada **5 oleadas** cambia la composición Runner/Tank (ratio).
- Cada oleada **múltiplo de 5** usa una "plantilla especial" (5 templates rotando cíclicamente).
- Cada **10 oleadas** los enemigos ganan un buff leve de stats.
- Nunca termina: el sistema es infinito hasta que el jugador muera.

## 3. Fórmulas base

### 3.1 Cantidad de enemigos por oleada
```
count(N) = clamp(2 + floor(N * 0.5), 2, 20)
```

Ejemplos:
| N | count |
|---|-------|
| 1 | 2 |
| 2 | 3 |
| 3 | 3 |
| 5 | 4 |
| 10 | 7 |
| 20 | 12 |
| 30 | 17 |
| 40 | 20 (cap) |

**Cap en 20** para evitar que el juego se vuelva ingobernable en pantalla.

### 3.2 Proporción Runner / Tank
Porcentaje base de Tanks por rango de oleada:

| Oleada N | % Tank | % Runner |
|----------|--------|----------|
| 1–2 | 0% | 100% (onboarding) |
| 3–4 | 20% | 80% |
| 5–9 | 30% | 70% |
| 10–14 | 40% | 60% |
| 15+ | 50% | 50% |

Redondeo: `tankCount = round(count * ratio)`, `runnerCount = count - tankCount`. Mínimo 1 de cada si `count ≥ 2` y estamos fuera del rango 1–2.

### 3.3 Stat scaling (cada 10 oleadas)
A partir de la oleada 11, al pasar cada hito de 10, todos los enemigos que spawneen aplican un multiplicador acumulativo:

```
tier = floor((N - 1) / 10)      // wave 1-10: tier 0; 11-20: tier 1; 21-30: tier 2; ...
hpMultiplier     = 1 + tier * 0.10
damageMultiplier = 1 + tier * 0.05
```

Ejemplos de HP del Tank (base 60):
| Tier | Oleadas | HP Tank | Daño Tank |
|------|---------|---------|-----------|
| 0 | 1–10 | 60 | 18 |
| 1 | 11–20 | 66 | 18.9 |
| 2 | 21–30 | 72 | 19.8 |
| 3 | 31–40 | 78 | 20.7 |

**Nota:** Speed y tiempos de ataque **NO** escalan. Solo HP y daño. Motivo: cambiar velocidad o windup rompe la "sensación" del combate; cambiar HP/daño solo cambia el número de golpes.

## 4. Milestones (oleadas especiales)

Cada oleada múltiplo de 5 usa una plantilla de un **ciclo de 5 templates** que se repite. Identificador: `milestoneIndex = (N / 5 - 1) % 5`.

| milestoneIndex | Nombre | Composición | Count override |
|----------------|--------|-------------|----------------|
| 0 | **Runner Rush** | 100% Runners | count * 1.5 (capped 20) |
| 1 | **Double Trouble** | Comienza con 2 Tanks juntos, luego Runners normales | normal count, pero 2 Tanks al inicio simultáneos |
| 2 | **Tank Parade** | 70% Tanks, 30% Runners | normal count |
| 3 | **Endless Horde** | 50/50, pero +50% count | count * 1.5 (capped 20) |
| 4 | **Mixed Assault** | Ratio estándar de la oleada, pero cadencia de spawn 2× más rápida | normal count |

Ciclo de ejemplo:
- Oleada 5 → Runner Rush
- Oleada 10 → Double Trouble
- Oleada 15 → Tank Parade
- Oleada 20 → Endless Horde
- Oleada 25 → Mixed Assault
- Oleada 30 → Runner Rush (cycle restart)

**El stat scaling de §3.3 se sigue aplicando dentro de milestones**: una Tank Parade en oleada 45 (tier 4) tiene enemigos mucho más duros que una en oleada 15.

**Oleadas no-milestone**: composición estándar de §3.2, cadencia estándar de §5.

## 5. Cadencia y reglas de spawn

### 5.1 Intervalo entre spawns
- **Normal**: 1500 ms entre spawns.
- **Milestone Mixed Assault**: 750 ms (2× más rápido).
- El primer enemigo de la oleada spawnea inmediatamente al iniciar la oleada (o tras 300ms de delay para dar tiempo a leer "Wave N").

### 5.2 Máximo concurrente en pantalla
- `maxAlive = min(count, 5)`.
- Si al momento del próximo spawn ya hay `maxAlive` vivos, se pospone 500ms y se reintenta.
- Esto evita que oleadas grandes (count=20) saturen la pantalla al inicio.

### 5.3 Lado de spawn
- Por defecto: aleatorio 50/50 entre `arenaLeft - 32` y `arenaRight + 32`.
- Excepción en **Double Trouble**: los 2 Tanks iniciales spawnean uno de cada lado simultáneamente.
- Y posición: `Phaser.Math.Between(yMin, yMax)` (toda la franja caminable).

### 5.4 Orden de tipos
Cuando la composición incluye runners y tanks mixtos:
- Se arma una lista de N enemigos (R + T según ratio).
- Se **baraja** la lista (shuffle Fisher-Yates).
- Se spawnean en ese orden según cadencia.
- Excepción **Double Trouble**: los primeros 2 Tanks van forzados al principio, el resto baraja.

### 5.5 Condición de "wave cleared"
```
waveCleared = (enemiesSpawned == count)
            && (enemiesAlive == 0)
```

Se evalúa en el callback de `enemy-killed`. Cuando se cumple, emite `'wave-cleared'` y transfiere control al ArenaController (spec 04) para la transición.

## 6. Lifecycle de una oleada

```
1. Arena entra en ARENA_ACTIVE
2. WaveManager.startWave(N):
   - Calcula count, ratio, milestone template, tier stats
   - Emite 'wave-started' con payload { waveNumber: N, enemyCount: count, isMilestone, milestoneName? }
   - Arma la lista de enemigos, la baraja, arranca timer de spawn
3. Timer spawnea enemigos uno a uno según §5
4. Cada enemy-killed incrementa contador; al llegar a count → wave-cleared
5. 'wave-cleared' → ArenaController transiciona → al finalizar → WaveManager.startWave(N+1)
```

## 7. Eventos emitidos

| Evento | Payload | Cuándo |
|--------|---------|--------|
| `wave-started` | `{ waveNumber, enemyCount, isMilestone, milestoneName }` | Al llamar startWave |
| `enemy-spawned` | `{ type, x, y, waveNumber }` | Cada spawn individual |
| `wave-cleared` | `{ waveNumber, killsThisWave }` | Último enemy killed |

## 8. Parámetros configurables (tuning)

Exponer en `src/config/waves.js`:
```js
export const WAVE_CONFIG = {
  baseCount: 2,
  countGrowth: 0.5,
  maxCount: 20,
  maxAlive: 5,
  spawnIntervalMs: 1500,
  milestoneSpawnIntervalMs: 750, // solo Mixed Assault
  hpScalePerTier: 0.10,
  damageScalePerTier: 0.05,
  tierWaveSize: 10,
  onboardingWaves: 2,  // primeras N oleadas sin Tanks
  tankRatios: [
    { fromWave: 1, ratio: 0.0 },
    { fromWave: 3, ratio: 0.2 },
    { fromWave: 5, ratio: 0.3 },
    { fromWave: 10, ratio: 0.4 },
    { fromWave: 15, ratio: 0.5 },
  ],
}
```

Cualquier playtest debe tocar estos valores, no hardcodear.

## 9. Archivos
- `src/systems/WaveManager.js` — clase principal
- `src/systems/MilestoneTemplates.js` — funciones puras que dado N devuelven composición
- `src/config/waves.js` — constantes tuneables

## 10. Criterios de aceptación
- [ ] Oleada 1 spawnea 2 Runners, cero Tanks.
- [ ] Oleada 5 es Runner Rush (100% runners, count = 4 * 1.5 = 6).
- [ ] Oleada 10 es Double Trouble: los primeros 2 enemigos son Tanks que aparecen simultáneamente desde lados opuestos.
- [ ] En oleada 25, los enemigos tienen HP +20% y daño +10% respecto a oleada 1 (tier 2).
- [ ] Nunca hay más de 5 enemigos vivos simultáneamente.
- [ ] La cadencia de spawn respeta el intervalo configurado.
- [ ] El evento `wave-cleared` se dispara solo cuando los `count` enemigos fueron spawneados y todos fueron matados.
- [ ] Al avanzar a la siguiente arena (evento `arena-changed`), arranca inmediatamente `startWave(N+1)`.
- [ ] Todos los parámetros de §8 son leídos desde config, no hardcoded en la lógica.
- [ ] No hay memory leaks tras 20+ oleadas (objetos destruidos correctamente).

## 11. Fuera de alcance (MVP)
- Oleadas con bosses.
- Enemigos nuevos (ranged, elites, etc.).
- Patrones de spawn coordinados (ej: emboscadas en V).
- Recompensas entre oleadas (curación, mejoras).
- Modificadores temporales (ej: "oleada nocturna" con menos visibilidad).
- Pausa forzada entre oleadas con menú.
- Save / resume a mitad de run.

## 12. Nota sobre infinitud y end-game
Matemáticamente el sistema corre hasta el infinito. En la práctica:
- Con cap de 20 enemigos/oleada y stat scaling perpetuo, hacia la oleada ~50 los enemigos son casi invencibles.
- El "end game real" del MVP es **cuántas oleadas podés aguantar** antes de morir. El score no es tiempo ni puntos, es `waveNumber alcanzada`.
- El HUD debe dejarlo claro (spec 07).
