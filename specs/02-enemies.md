# OdaEmUp — Spec 02: Enemigos

## 1. Propósito
Define los dos tipos de enemigos del MVP: **Runner** (rápido, frágil) y **Tank** (lento, resistente). Ambos comparten la misma IA base (alinear Z → cargar X → atacar); el contraste sale de sus **stats**, **tempo de ataque** y **reskin visual por tint + scale**.

**Decisión de dirección artística (MVP):** Runner y Tank **no tienen arte propio**. Reusan los 4 spritesheets del Player (`player_idle`, `player_walk`, `player_attack`, `player_death`) vía `setTint` + `setScale`, y se diferencian en combate por stats y por el `timeScale` aplicado a la animación de ataque. Esto se valida en el gate G3 (ver §12).

## 2. Reskin por tint + scale (sin assets propios)

Toda la diferenciación visual de Runner y Tank en MVP se resuelve en runtime, sobre las texturas del Player. Las constantes viven en `src/config/graphics.js` (spec 05 §4) y **no se duplican acá**: este spec las referencia por nombre.

### 2.1 Tabla de diferenciación

| Aspecto | Player | Runner | Tank |
|---------|--------|--------|------|
| Sheet `idle` | `player_idle` | `player_idle` | `player_idle` |
| Sheet `walk` | `player_walk` | `player_walk` | `player_walk` |
| Sheet `attack` | `player_attack` | `player_attack` (timeScale 1.27) | `player_attack` (timeScale 0.60) |
| Sheet `death` | `player_death` | `player_death` | `player_death` |
| Tint base | — (sin tint) | `TINT_RUNNER` = `0xe04b3a` | `TINT_TANK` = `0x4fa84f` |
| Tint durante windup | — | — | `TINT_TANK_WINDUP` = `0xfff14b` (pulsante) |
| Tint al recibir daño | `TINT_HURT` (flash) | `TINT_HURT` (flash) | `TINT_HURT` (flash) |
| Scale multiplicador | 1.0 | 0.9 | 1.15 |
| Silueta | Base | Base más chica y roja | Base más grande y verde |
| Tempo ataque | 582 ms | ~460 ms (timeScale 1.27) | ~970 ms (timeScale 0.60) |

El `setScale` del enemigo se aplica **encima** de la escala-por-Y (spec 05 §6). Fórmula:

```js
const zScale = 0.85 + (enemy.y - Y_MIN) / (Y_MAX - Y_MIN) * 0.15
enemy.setScale(zScale * enemy.spriteScale)   // spriteScale = 0.9 Runner / 1.15 Tank
```

### 2.2 Aplicación inicial (constructor del enemigo)

```js
// Enemy.js (base)
create() {
  this.sprite = this.scene.add.sprite(this.x, this.y, 'player_idle')
  this.sprite.setTint(this.baseTint)      // TINT_RUNNER o TINT_TANK
  this.sprite.spriteScale = this.typeScale // 0.9 o 1.15
  this.sprite.anims.play('player-idle')
}
```

Importante: **la paleta de los PNGs es libre RGBA** (spec 05 §4). El tint multiplica; si el arte base cambia, los tints deben revalidarse para preservar legibilidad.

## 3. IA compartida (state machine)

```
           ┌──────┐
  spawn →  │ IDLE │ (breve, ~200ms, se ubica en el mundo)
           └──┬───┘
              ▼
           ┌────────────┐
           │ ALIGN_Z    │ ← objetivo: igualar Y con el player (±4px)
           └──┬─────────┘
              ▼ (alineado)
           ┌────────────┐
           │ CHARGE_X   │ ← avanza en X hacia el player
           └──┬─────────┘
              │ player se desalineó en Y > 12px
              ├──────────────→ vuelve a ALIGN_Z
              │
              ▼ (distancia X ≤ rango de ataque)
           ┌────────────┐
           │ ATTACK     │ ← windup + active + recovery
           └──┬─────────┘  (Tank: tint amarillo pulsante durante windup)
              ▼ (anim end)
              vuelve a ALIGN_Z

    (en cualquier estado, si recibe daño y no está en i-frames)
              ▼
           ┌──────┐     i-frames end
           │ HURT │ ─────────────────→ ALIGN_Z
           └──┬───┘  (sin anim; tintFill rojo + hitstop + knockback)
              │ hp ≤ 0
              ▼
           ┌──────┐  anim end
           │ DEATH│ ──────→ destroy
           └──────┘  (player_death + tint del tipo)
```

### Reglas de alineación Z
- **ALIGN_Z**: el enemigo se mueve solo en eje Y hacia `player.y`. Si la diferencia Y es ≤ 4 px, transiciona a CHARGE_X.
- **CHARGE_X**: el enemigo se mueve solo en eje X hacia el player. Si durante esta fase el player se desalinea Y > 12 px, vuelve a ALIGN_Z (re-seek).
- Mientras ALIGN_Z o CHARGE_X, el sprite corre `player-walk` con el tint base del tipo.
- La IA **no predice** movimiento del player — siempre apunta a la posición actual (perseguidor tonto pero efectivo).

### Detección de rango de ataque
- Rango = stat `attackRange` del tipo.
- Condición para entrar a ATTACK: `|enemy.x - player.x| ≤ attackRange` **y** `|enemy.y - player.y| ≤ 12`.
- Si se cumple en cualquier momento de CHARGE_X, corta el movimiento y entra a ATTACK.

## 4. Stats por tipo

| Stat | Runner | Tank | Unidad |
|------|--------|------|--------|
| HP máximo | 20 | 60 | pts |
| Golpes para morir (vs playerDamage = 15) | 2 | 4 | golpes |
| Velocidad horizontal (CHARGE_X) | 95 | 40 | px/s |
| Velocidad vertical (ALIGN_Z) | 80 | 35 | px/s |
| Daño por ataque | 8 | 18 | pts |
| Rango de ataque | 20 | 28 | px |
| Windup de ataque (frames `player_attack`) | 0–9 | 0–9 | — |
| Active de ataque (frames `player_attack`) | 10–17 | 10–17 | — |
| Recovery de ataque (frames `player_attack`) | 18–34 | 18–34 | — |
| `anims.timeScale` sobre `player-attack` | **1.27** | **0.60** | — |
| Duración total del ataque (aprox.) | 460 | 970 | ms |
| Duración del windup (aprox.) | 131 | 277* | ms |
| i-frames tras daño | 600 | 600 | ms |
| Knockback al recibir golpe | 20 | 20 | px |
| XP / contador de kills | 1 | 3 | unidades |

\* El windup del Tank queda en ~277 ms solo por el stretch del timeScale de la anim, **pero la ventana de tell amarillo se bloquea a 450 ms** (ver §6). Si el active frame llegaría antes de los 450 ms, se insertan los ms restantes como extensión del windup (freeze en frame 9). Esto garantiza legibilidad del tell.

**Observaciones de diseño:**
- El Runner pega poco y rápido, pero es fácil de interrumpir con golpes (bajo HP + knockback de 20 px en 600 ms de i-frames ≈ pierde su iniciativa al ser alcanzado).
- El Tank tiene un **tell de windup largo y visible** (450 ms con tint amarillo pulsante) que da ventana al jugador para esquivar caminando en Z. Esto es clave para que no sea solo "absorber daño".
- Los valores de i-frames y knockback son **iguales al Player** por simplicidad MVP — spec 03 define el contrato unificado de recibir daño.

## 5. Hitbox de ataque (enemigo)

Mismo esquema que el jugador (spec 01 §6):
- Hitbox activo solo durante los **frames 10–17** de `player-attack` (fase Active).
- Posición: frente al enemigo en la dirección al player (`facingDir * (body.width/2 + range/2)`).
- Dimensión:
  - Runner: 20×32
  - Tank: 28×40 (hitbox más amplio → más peligroso a media distancia)
- Detecta overlap contra el jugador.
- Al conectar:
  1. Aplica daño al jugador (ver spec 01 §7).
  2. Dispara SFX de impacto (evento `HIT_CONNECTED`, AudioManager resuelve).
  3. El enemigo no puede golpear dos veces al jugador con el mismo ataque (set de impactados por ataque).

## 6. Tell del Tank durante el windup

Único feedback específico de tipo enemigo en MVP. Duración: **450 ms** desde que entra a ATTACK hasta que se habilita el hitbox (active frame).

Implementación sugerida con tween de color en loop:

```js
// al entrar a ATTACK, solo Tank:
this.windupTween = this.scene.tweens.addCounter({
  from: 0, to: 1, duration: 120, yoyo: true, repeat: -1,
  onUpdate: (tween) => {
    const t = tween.getValue()
    // interpola TINT_TANK ↔ TINT_TANK_WINDUP
    this.sprite.setTint(lerpColor(TINT_TANK, TINT_TANK_WINDUP, t))
  }
})

// al llegar al active frame (10):
this.windupTween.stop()
this.sprite.setTint(TINT_TANK)  // vuelve al tint base del Tank
```

Reglas:
- El tween **no se aplica al Runner** ni al Player.
- Si el Tank entra a HURT durante el windup, se cancela el tween y el sprite pasa al feedback de daño estándar (§7). Al salir de HURT vuelve a ALIGN_Z (no retoma el ataque).
- El parpadeo es intencionalmente lento (ciclo 240 ms ida-y-vuelta) para que se lea como "aviso", no como "glitch".

## 7. Recibir daño (feedback unificado sin sheet `hurt`)

Cuando el hitbox del jugador conecta con un enemigo fuera de i-frames:

1. `hp -= playerDamage` (15 en MVP).
2. Transición a HURT.
3. **Hitstop 100 ms**: pausa `sprite.anims` y `body.setVelocity(0)` por 100 ms (atacante y receptor comparten esta pausa, spec 03).
4. **Feedback visual** (no hay sheet `enemy_hurt` — no se carga):
   - `sprite.setTintFill(TINT_HURT)` (`0xff0000`) durante los primeros ~120 ms.
   - Luego blink alternado entre `TINT_HURT` y el tint base del tipo (`TINT_RUNNER` / `TINT_TANK`) cada 60 ms, hasta completar los 600 ms de i-frames.
   - Al terminar los i-frames: `sprite.clearTint()` seguido de `sprite.setTint(baseTint)` — nunca queda sin el tint de reskin, salvo durante los flashes.
5. **Knockback**: 20 px en el vector opuesto al jugador. Durante el knockback el enemigo no puede mover por IA ni atacar.
6. **i-frames**: 600 ms (mismo valor que Player).
7. **SFX**: evento `HIT_CONNECTED` al bus; AudioManager dispara `hit.wav` con anti-stack (spec 08 §8.2).
8. **Partícula** `hit_spark` en el punto de impacto (capa `fx`).
9. Si `hp > 0` al terminar i-frames → ALIGN_Z.
10. Si `hp ≤ 0` → DEATH.

**Nota:** durante HURT el enemigo **no** puede atacar ni moverse por IA (el knockback es el único desplazamiento). Esto es lo que hace al Runner castigable en cadena.

## 8. Muerte

1. Transición a DEATH al llegar a `hp ≤ 0`.
2. Cancelar cualquier tween activo (incluido el de tell del Tank si aplica).
3. Reproducir `player-death` (one-shot, 35 frames @ 24 fps, ≈ 1.46 s) con el **tint base del tipo aplicado encima** (`setTint(TINT_RUNNER)` o `setTint(TINT_TANK)`). No hay sheet propio de muerte por tipo.
4. Emite evento `ENEMY_KILLED` con payload `{ type, x, y, xp }`.
5. Tras la animación:
   - Fade-out alpha en 200 ms.
   - Destruye el sprite y el body de física.
   - La sombra elíptica (spec 05 §8) también se destruye.
6. El `WaveManager` escucha el evento para contar kills y decidir siguiente oleada (spec 06).

## 9. Feedback visual y audio (resumen por estado)

| Estado | Runner | Tank |
|--------|--------|------|
| IDLE | `player-idle` + `TINT_RUNNER`, scale 0.9 | `player-idle` + `TINT_TANK`, scale 1.15 |
| ALIGN_Z / CHARGE_X | `player-walk` + `TINT_RUNNER` | `player-walk` + `TINT_TANK` |
| ATTACK windup | `player-attack` frames 0–9, timeScale 1.27, tint base | `player-attack` frames 0–9, timeScale 0.60, tween `TINT_TANK` ↔ `TINT_TANK_WINDUP` (tell) |
| ATTACK active | `player-attack` frames 10–17, hitbox activa, tint base | `player-attack` frames 10–17, hitbox activa, `setTint(TINT_TANK)` |
| ATTACK recovery | `player-attack` frames 18–34, sin daño | `player-attack` frames 18–34, sin daño |
| HURT | `setTintFill(TINT_HURT)` + blink + hitstop + knockback 20 px | ídem |
| DEATH | `player-death` + `setTint(TINT_RUNNER)` + fade | `player-death` + `setTint(TINT_TANK)` + fade + screen shake leve 80 ms |

**Principio:** el Tank debe telegrafiar su ataque de forma inequívoca. El tint amarillo pulsante durante el windup es el aviso "esquivá en Z ahora". Si en playtest no se lee, primero subir el contraste del tween (más tiempo en `TINT_TANK_WINDUP` que en `TINT_TANK`), no cambiar stats.

## 10. Integración con otros sistemas

- **Archivos**: `src/entities/Enemy.js` (clase base), `src/entities/Runner.js`, `src/entities/Tank.js` extienden base. Definidos en spec 08 §3.
- **Grupo**: se agregan al grupo `scene.enemies` (Phaser Group) para overlap contra hitbox del jugador.
- **Depth sorting**: `enemy.depth = enemy.y` en cada update (helper en `src/utils/depth.js`).
- **Escala-por-Y**: aplicada antes del multiplicador de tipo (spec 05 §6). Resultado: `scale = zScale * typeScale`.
- **Shadow**: ellipse bajo cada enemigo, dimensionada por `body.width` (spec 05 §8), no por `displayWidth`.
- **Spawn**: gestionado por `WaveManager` (spec 06). El enemigo no decide dónde aparece; recibe `(x, y)` en el constructor.
- **Walkable Y**: `Y_MIN = 440`, `Y_MAX = 700` (spec 05 §6). El enemigo clampa su `y` a este rango.
- **Eventos escuchados**: ninguno; la IA es reactiva al estado del player por polling en `update()`.
- **Eventos emitidos** (nombres del `EVENTS` bus, spec 08 §6):
  - `ENEMY_SPAWNED` (al crearse, payload `{ type, x, y }`)
  - `HIT_CONNECTED` (al recibir daño, payload `{ type, hp, hpMax }`)
  - `PLAYER_TOOK_DAMAGE` (al conectar ataque contra player; el payload lo arma CombatSystem)
  - `ENEMY_KILLED` (al morir)

## 11. Balance inicial verificable

Con stats de §4, tiempos esperados de combate 1-vs-1:
- Runner: `ceil(20/15) = 2` golpes → muere en ~0.6 s de combate efectivo.
- Tank: `ceil(60/15) = 4` golpes → muere en ~1.2 s de combate efectivo.

Con 450 ms garantizados de tell amarillo en el Tank, el jugador tiene ventana clara para pegar y retroceder en Z antes del active frame. Si en playtest se siente injusto, primero ajustar **duración mínima del tell** y **velocidad del Runner** (no el HP).

## 12. Validación G3 y backlog post-MVP (costo reconocido)

**Riesgo asumido:** al compartir las mismas texturas y animaciones, Runner y Tank pueden leerse como "el mismo bicho de dos colores y tamaños distintos" más que como **tipos de enemigo** diferenciados. La diferenciación recae en:
1. Color (`TINT_RUNNER` vs `TINT_TANK`, suficientemente separados en hue).
2. Escala (0.9 vs 1.15, delta visible ≈ 28 %).
3. Tempo de ataque (timeScale 1.27 vs 0.60).
4. Tell amarillo exclusivo del Tank.

Si durante el **gate G3 (Fase A MVP jugable)** playtest valida que "no se distinguen visualmente" — entonces se activa la entrada de backlog:

**Backlog post-MVP (solo si G3 lo pide):**
- Generar 4 spritesheets `tank_*` propios (`tank_idle`, `tank_walk`, `tank_attack`, `tank_death`) con silueta más voluminosa, en el mismo pipeline 3D→sprite del Player (spec 05 §13).
- Opcionalmente, 4 sheets `runner_*` con silueta más delgada/ágil.
- Actualizar `assetManifest.js` y las clases `Tank` / `Runner` para cargar las nuevas keys; eliminar `setTint(baseTint)` de su ciclo (se mantiene `TINT_HURT` y, en el Tank, `TINT_TANK_WINDUP`).
- Costo estimado: ~4 sheets por tipo × pipeline 3D→sprite actual.

Hasta que G3 pida lo contrario, **la postura por defecto es no generar arte propio de enemigos**.

## 13. Criterios de aceptación
- [ ] Runner y Tank se instancian cargando **exclusivamente** las texturas `player_idle/walk/attack/death` (no hay keys `runner_*` ni `tank_*` en el manifest).
- [ ] Runner aplica `setTint(TINT_RUNNER)` y `spriteScale = 0.9`; Tank aplica `setTint(TINT_TANK)` y `spriteScale = 1.15`.
- [ ] Ambos tipos siguen el flujo ALIGN_Z → CHARGE_X → ATTACK → ALIGN_Z.
- [ ] Si el jugador se mueve en Z durante CHARGE_X, el enemigo vuelve a alinearse.
- [ ] La animación `player-attack` corre con `anims.timeScale = 1.27` en Runner y `0.60` en Tank.
- [ ] El Tank muestra tween `TINT_TANK ↔ TINT_TANK_WINDUP` durante los 450 ms iniciales del ataque, y vuelve a `TINT_TANK` al entrar al active frame.
- [ ] Runner muere en 2 golpes del jugador con stats base.
- [ ] Tank muere en 4 golpes del jugador con stats base.
- [ ] Feedback de daño enemigo = `setTintFill(TINT_HURT)` blink + hitstop 100 ms + knockback 20 px + i-frames 600 ms, sin sheet `hurt`.
- [ ] Knockback respeta los i-frames (no se pueden mover ni atacar durante HURT).
- [ ] El mismo ataque enemigo no daña dos veces al player.
- [ ] Depth sorting respetado: enemigos más al fondo (y menor) se dibujan detrás.
- [ ] Al morir, corre `player-death` con el tint del tipo aplicado, se emite `ENEMY_KILLED`, y se destruyen sprite + body + sombra (no memory leak tras N oleadas).

## 14. Fuera de alcance (MVP)
- Arte propio de Runner y Tank (ver §12: entra al backlog solo si G3 lo pide).
- Sheet `enemy_hurt` dedicado (resuelto con `setTintFill` runtime).
- IA de flanqueo o rodeo coordinado.
- Enemigos ranged (proyectiles).
- Bosses o mini-bosses.
- Drops de ítems al morir.
- Variantes de color adicionales del mismo tipo (palette swap). Los tints actuales son únicos por tipo.
- Escudos, bloqueo o esquiva enemiga.
- Enemigos agrupados que se mueven coordinados.

## 15. Pendientes de otros specs
- **Spawn logic y composición de oleadas**: spec 06.
- **Contrato de hitbox, i-frames, hitstop y feedback de impacto** (compartido Player / Enemy): spec 03.
- **Constantes de tint (`TINT_HURT`, `TINT_RUNNER`, `TINT_TANK`, `TINT_TANK_WINDUP`, `TINT_I_FRAMES`) y animaciones base**: spec 05 §4 y §14.
- **Keys de assets y manifest**: spec 08 §7 (Runner/Tank no aportan keys nuevas al manifest).
- **Pooling de enemigos para performance**: decisión en spec 08 §9 si hace falta post-MVP.
