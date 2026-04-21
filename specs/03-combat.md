# OdaEmUp — Spec 03: Combate

## 1. Propósito
Consolidar las reglas generales del combate que usan todas las entidades (jugador y enemigos). Los specs 01 y 02 describen los valores por entidad; este spec describe el **sistema**: cómo se detectan golpes, cómo se aplica daño, cómo se siente el impacto.

Cuando haya conflicto entre este spec y otro, prevalece **este** para lo sistémico. Para la base visual de sheets/animaciones prevalece el spec 05 (graphics).

### 1.1 Baseline visual asumido (ver spec 05)
- Canvas **1280×720**, FIT + CENTER_BOTH, sin zoom.
- Walkable Y: **440–700**. Arena 1280, padding lateral 64.
- Player sheets: `player_idle`, `player_walk`, `player_attack`, `player_death`. 1536×1536 RGBA, grid 6×6, celdas 256×256, 35 frames (0–34).
- **No existe `player_hurt`** como sheet ni como animación. El estado HURT es puro feedback de tint sobre el sprite base (ver §6 y §12).
- Runner y Tank reusan `player_attack` con `timeScale`: Runner 1.27 (~460 ms), Tank 0.60 (~970 ms).

### 1.2 Timing canónico del `player_attack` a 60 fps
| Fase | Frames | Duración base | Con `timeScale = 1.4` (Player runtime) |
|------|--------|---------------|----------------------------------------|
| Windup | 0–9 (10f) | 166 ms | 119 ms |
| **Active** | **10–17 (8f)** | **133 ms** | **95 ms** |
| Recovery | 18–34 (17f) | 283 ms | 202 ms |
| **Total** | 35f | **582 ms** | **~416 ms** |

Este timing es **la fuente de verdad** para la ventana activa del hitbox (§2.1) y para cancel policies (§12).

**Post-G3 tuning**: el Player reproduce `player-attack` con `sprite.anims.timeScale = 1.4` en runtime (ver spec 01 §6 y spec 05 §14). Los `delayedCall` del hitbox en `Player.attack()` también se escalan 1.4×. La ventana Active efectiva del Player es **~95 ms** (en vez de 133 ms). Runner y Tank no usan este 1.4× del Player; sus propios timeScale (1.27 y 0.60) se aplican sobre el baseline 582 ms.

## 2. Modelo de hitbox

Todas las hitboxes de ataque en OdaEmUp son **rectángulos AABB no sólidos** (solo overlap, no empujan físicamente). Se crean dinámicamente y viven solo durante los frames activos del ataque.

### 2.1 Ciclo de vida (alineado al sheet de ataque)
```
frame  0–9  Windup   → hitbox NO existe            (166 ms)
frame 10–17 Active   → hitbox creado, registrado   (133 ms)   ← ventana de daño
frame 18–34 Recovery → hitbox destruido            (283 ms)
```

El hitbox vive **exactamente 133 ms** dentro del total de 582 ms del ataque (baseline). Justificación: alinear el daño con los 8 frames "conectivos" del `player_attack` da una ventana lo bastante generosa para que el input se sienta responsivo, pero lo bastante corta para que el espaciado (Z) y el timing importen. Antes este valor era 80 ms implícito; se sube a 133 ms para casar con el sheet nuevo de 35 frames.

**Runtime efectivo**:
- Player (timeScale 1.4 post-G3): active ≈ 95 ms. El `delayedCall` de spawn y el `ttl` del hitbox se escalan con el mismo factor en `Player.attack()`.
- Runner (timeScale 1.27): active ≈ 105 ms.
- Tank (timeScale 0.60): active ≈ 222 ms.

### 2.2 Grupos de colisión
- `scene.playerHitboxes` — hitboxes ofensivos del jugador.
- `scene.enemyHitboxes` — hitboxes ofensivos de los enemigos.
- `scene.enemies` — cuerpos de los enemigos (receptores de daño).
- `player` — referencia directa (único, no grupo).

### 2.3 Reglas de overlap
- `playerHitboxes` vs `enemies` → callback: dañar enemigo.
- `enemyHitboxes` vs `player` → callback: dañar jugador.
- **No hay friendly fire**: hitboxes enemigos no se dañan entre sí.

## 3. Regla de tolerancia Z

Para que un overlap AABB cuente como "golpe conectado", además de tocarse en XY, la diferencia en `y` entre atacante y receptor debe ser ≤ **32 px**.

```
hitConnected = aabbOverlap(hitbox, target)
             && abs(attacker.y - target.y) <= 32
```

Motivo: sin esta regla, el eje Z caminable sería decorativo. Con 32 px, alinearse en Z es parte del gameplay.

**Recalibración desde el spec viejo:** el valor anterior (12 px) estaba pensado para un canvas 480×270. Al pasar a 1280×720 (factor ~2.67), el rango equivalente cae en 20–40 px. Se fija en 32 px por defecto, dentro del rango sugerido de tuning. Queda como primer valor a iterar post-playtest (§14).

Aplica tanto a ataques del player como de enemigos.

## 4. Regla AoE (decisión de diseño)

### 4.1 Jugador → enemigos: **AoE**
- Un único ataque del jugador puede impactar a **todos** los enemigos que cumplan overlap + tolerancia Z simultáneamente.
- El daño se aplica a cada uno por separado, en el mismo frame.
- **Set de ya-impactados por ataque**: cada hitbox mantiene un `Set<enemyId>`. Si un enemigo ya fue golpeado por este hitbox, se ignora en frames posteriores del mismo active. Esto evita multi-hit dentro del mismo ataque (el active dura 133 ms / 8 frames a 60 fps y Phaser emite overlap por tick).
- Se resetea al crearse el próximo hitbox.

### 4.2 Enemigos → jugador: **single target** (implícito)
- Un hitbox enemigo solo puede dañar al jugador una vez por ataque.
- No hay AoE enemigo (no hay múltiples jugadores).

### 4.3 Partículas y SFX en AoE
- `hit_spark` se emite **una vez por enemigo golpeado** (si golpeás a 3, 3 partículas).
- `hit.wav` se reproduce **una sola vez** por ataque (no se apilan 3 sonidos — evita saturación).
- Feedback numérico (opcional post-MVP): número flotante por enemigo mostrando daño.

## 5. Aplicación de daño

### 5.1 Valores de daño (MVP)
| Atacante | Daño |
|----------|------|
| Player | 1 |
| Runner | 1 |
| Tank | 2 |

Son los valores heredados; si spec 01/02 los cambia, ese spec manda para la tabla por entidad, pero la lógica de §5.2 no cambia.

### 5.2 Flujo canónico
```
1. Overlap detectado por Phaser physics
2. Validar tolerancia Z → si falla, ignorar
3. Validar que el target no esté en i-frames → si está, ignorar
4. Validar que el hitbox no haya golpeado ya al target → si ya, ignorar
5. target.hp -= hitbox.damage
6. Marcar target en el set de impactados del hitbox
7. Disparar eventos y feedback (§7)
8. Si target.hp <= 0 → transición a DEATH del target (§11)
   Si target.hp > 0  → transición a HURT del target (§6)
```

### 5.3 Orden de resolución en caso de simultaneidad
Si en el mismo frame player y enemy se golpean mutuamente (hitbox del player activo + hitbox de un enemy activo que lo alcanza):
- Se resuelven **ambos daños** (no hay prioridad).
- El enemy recibe su golpe; el player recibe el suyo.
- Ambos entran a HURT; si alguno llega a 0, muere.

No implementamos "trade canceling" ni parry en MVP.

## 6. Estado HURT (sin animación dedicada)

**No hay `player_hurt` ni sheet equivalente.** El estado HURT es un modo visual/lógico superpuesto sobre la animación base del actor, que dura exactamente la duración de los i-frames (600 ms para el player).

### 6.1 Qué hace HURT
- El sprite **congela su frame actual** del `player_idle` o `player_walk` que estuviera reproduciendo (pausar `anims`, no resetear).
- Se aplica `setTintFill(TINT_HURT)` (ver constantes en `src/config/graphics.js`, `TINT_HURT = 0xff0000`).
- El tint **parpadea**: on/off cada ~120 ms → ~5 blinks en los 600 ms de i-frames.
- Se aplica knockback visual leve (§8).
- El input del player NO se bloquea (puede moverse y atacar). Los enemigos en HURT sí quedan inmóviles porque su AI respeta la flag, no por el estado en sí.

### 6.2 Implementación sugerida
```
onHurt(target):
  target.state = 'HURT'
  target.iFramesUntil = now + 600
  target.anims.pause()           // congela el frame del idle/walk en curso
  blinkTween = scene.tweens.add({
    targets: target,
    duration: 120,
    repeat: 4,                   // 5 toggles ≈ 600 ms
    onYoyo: () => target.setTintFill(TINT_HURT),
    onRepeat: () => target.clearTint(),
  })
  // al finalizar i-frames: clearTint(), anims.resume(), state = previo
```

### 6.3 Qué NO hace HURT
- No cambia el sheet (no hay `player_hurt`).
- No reinicia la animación cuando sale del estado: reanuda el `idle`/`walk` que estaba corriendo.
- No dispara partículas adicionales (eso lo hace §7).

## 7. Feedback al conectar un golpe

Toda conexión de golpe (hitConnected = true) dispara:

| Tipo | Dónde | Detalle |
|------|-------|---------|
| SFX impacto | 1 por ataque | `hit.wav` (no se apila) |
| Partícula | 1 por target | `hit_spark` en el punto medio del overlap |
| Tint parpadeante | target | `setTintFill(TINT_HURT)` on/off cada 120 ms durante 600 ms de i-frames (§6) |
| Knockback | target | Ver §8 |
| Screen shake | Solo al player recibir daño | 120 ms, intensidad 0.003 |
| Hitstop | ambos (atacante + target) | 100 ms, ver §9 |
| Evento | bus de escena | `'hit-connected'`, payload `{ attacker, target, damage }` |

Las constantes de tint (`TINT_HURT`, `TINT_I_FRAMES`, `TINT_TANK_WINDUP`, `TINT_RUNNER`, `TINT_TANK`) viven en `src/config/graphics.js` y no se hardcodean acá.

## 8. Knockback

### 8.1 Fórmula
```
direction = normalize(target.position - attacker.position)
// En vez de asignación directa, tweenear la distancia a lo largo de los 600 ms de i-frames
scene.tweens.add({
  targets: target,
  x: target.x + direction.x * knockbackDistance,
  y: target.y + direction.y * knockbackDistance,
  duration: 600,
  ease: 'Quad.easeOut',     // velocidad decreciente
})
```

El knockback corre **sobre la ventana de i-frames (600 ms)** con ease-out: empuje fuerte al impacto que se apaga suave. Se coordina naturalmente con el blink del tint (§6).

### 8.2 Valores por entidad (receptores)
| Receptor | knockbackDistance |
|----------|-------------------|
| Player | 20 px |
| Runner | 16 px |
| Tank | 6 px |

El Player cumple la decisión del pivot: **20 px a lo largo de los 600 ms de i-frames**.

### 8.3 Clamp
El knockback no puede sacar al receptor de la zona caminable (`y ∈ [440, 700]`). Si el cálculo lo llevaría fuera, se clampea al límite en cada tick del tween. Lo mismo con el padding lateral (64 px a cada lado en una arena de 1280).

## 9. Hitstop (hit-pause)

Pequeña congelación de ambos sprites al conectar un golpe. Transforma el feel del combate. Barato de implementar.

### 9.1 Comportamiento
- Al conectar un golpe, **atacante y target** pausan animación y movimiento durante **100 ms** (antes 50 ms; se sube porque el nuevo sheet es más lento y necesita más peso de impacto).
- El resto del mundo sigue andando (otros enemigos, cámara, fondo).

### 9.2 Implementación elegida

`scene.physics.pause()` **no sirve** porque pausa la física globalmente (afectaría a todos los enemigos, cámara, etc.). Hay dos alternativas válidas:

**A. Flag `frozen` por sprite + parado manual (directa, preferida para MVP):**
```
onHit(a, t):
  for (sprite of [a, t]):
    sprite.anims.pause()
    sprite.body.setVelocity(0, 0)
    sprite.frozen = true
  scene.time.delayedCall(100, () => {
    for (sprite of [a, t]):
      sprite.anims.resume()
      sprite.frozen = false
  })
// En update(): if (this.frozen) return
```

**B. Tweenear `anims.timeScale = 0` por 100 ms (más elegante pero más cara):**
```
scene.tweens.add({
  targets: [attacker.anims, target.anims],
  timeScale: 0,
  duration: 1,            // salto seco
  yoyo: true,
  hold: 100,
})
// Movimiento se detiene aparte con setVelocity(0,0) en el mismo frame.
```

**Decisión MVP: método A.** Más simple, más previsible, no depende del scheduler de tweens, y es consistente con el flag `frozen` que ya usamos para otros estados.

### 9.3 Escalado con AoE
- Si un ataque del player golpea a 3 enemigos, el player queda frozen 100 ms **una sola vez** (no 300 ms acumulativos).
- Los 3 enemigos quedan frozen 100 ms cada uno.

### 9.4 Flag global
- `scene.registry.set('hitstopEnabled', true)` — si alguna vez molesta para debug, se puede desactivar.

## 10. Invulnerabilidad (i-frames)

| Entidad | Duración i-frames |
|---------|-------------------|
| Player | 600 ms |
| Runner | 200 ms |
| Tank | 150 ms |

Durante i-frames el receptor **no recibe daño nuevo** de ningún ataque (ni AoE, ni múltiples enemigos). La validación está en el paso 3 del flujo de §5.2.

**Importante:** los i-frames **no** bloquean acciones. El player sigue pudiendo moverse y atacar. El enemigo en HURT queda inmóvil por la lógica de su AI, no por los i-frames.

**Interacción con feedback visual:** el período de i-frames es el mismo durante el cual corre el blink de tint (§6), el knockback (§8) y el estado HURT en general. Son 600 ms cohesionados: impacto → congelado 100 ms (hitstop) → 600 ms de i-frames con tint parpadeando + knockback tweenéandose → fin.

## 11. Muerte

Cuando `target.hp <= 0`:
1. Se cancela cualquier tween pendiente (knockback, blink).
2. Se hace `clearTint()`.
3. Se reproduce el sheet de muerte del actor (`player_death` para el jugador, el equivalente para cada enemigo) **hasta el último frame**. Sin loop.
4. Durante la animación de muerte el actor no recibe daño (`invulnerable = true`) ni aplica hitboxes.
5. Al terminar la animación:
   - Enemigos: `destroy()` y emisión de `enemy-killed`.
   - Player: emisión de `player-died` y transición a `GameOverScene`.

La duración del `player_death` es la propia del sheet (35 frames a 60 fps ≈ 582 ms si se respeta el baseline, o lo que dicte spec 05 si define otro timeScale).

## 12. Cancel policies

Recalibradas al total de 582 ms del nuevo `player_attack` (baseline). Post-G3, con `timeScale = 1.4` del Player, las duraciones se reducen al ~71% (ver §1.2).

| Fase | Frames | Duración base | Duración ×1.4 | ¿Cancela? |
|------|--------|---------------|----------------|-----------|
| Windup | 0–9 | 166 ms | 119 ms | **No**. El input de ataque se ignora; movimiento reduce a 0 (el player queda clavado). |
| Active | 10–17 | 133 ms | 95 ms | **No**. Ni ataque ni movimiento cancelan. Compromiso total. |
| Recovery | 18–34 | 283 ms | 202 ms | **Sí, con movimiento** (solo a partir del frame ~24 / ~116 ms dentro del recovery, i.e. ~400 ms desde el inicio en baseline, ~285 ms con ×1.4). Con otro ataque: **no** en MVP (no hay combo). |

Regla runtime (post-G3): durante todo el `ATTACK` (y durante `HURT`) el player está **locked** — `Player.update()` descarta `getMoveVector()` si `state === 'ATTACK' || state === 'HURT'`. Esto es una regla más estricta que el cancel-a-movimiento en recovery y lo reemplaza en el MVP actual; el recovery tardío queda reservado para un futuro sistema de combos.

Enemigos (Runner/Tank):
- **No cancelan nunca** durante su propio active.
- Al recibir HURT se interrumpe el ataque en curso (aplica knockback y tint, el hitbox enemigo se destruye si estaba vivo).

## 13. Evento bus centralizado

Todos los sistemas se comunican vía `scene.events` (no acceso directo). Eventos canónicos:

| Evento | Emisor | Payload | Escucha |
|--------|--------|---------|---------|
| `hit-connected` | Sistema combate | `{ attacker, target, damage, x, y }` | FX, Audio, HUD |
| `player-took-damage` | Player | `{ amount, hp }` | HUD, Camera (shake) |
| `player-died` | Player | `{}` | GameScene → GameOverScene |
| `enemy-killed` | Enemy | `{ type, x, y, xp }` | WaveManager, HUD (kill counter) |
| `wave-started` | WaveManager | `{ waveNumber, enemyCount }` | HUD |
| `wave-cleared` | WaveManager | `{ waveNumber }` | HUD |

Este bus se define en spec 09 pero los eventos viven aquí.

## 14. Criterios de aceptación
- [ ] El hitbox del `player_attack` aparece solo durante los frames 10–17 (133 ms) y se destruye en el frame 18.
- [ ] Un ataque del jugador con 3 enemigos en rango los daña a los 3 simultáneamente.
- [ ] Un mismo hitbox no daña al mismo target dos veces durante el active.
- [ ] La tolerancia Z de 32 px se respeta: enemigos desalineados no reciben daño aunque estén en overlap XY.
- [ ] Durante i-frames, un segundo golpe no aplica daño.
- [ ] El target en HURT **no** cambia de sheet: sigue mostrando el frame congelado de `idle` / `walk`.
- [ ] El tint parpadea en rojo (`TINT_HURT`) ~5 veces durante los 600 ms de i-frames.
- [ ] `hit.wav` se reproduce una sola vez por ataque aunque haya AoE.
- [ ] `hit_spark` se emite por cada enemigo golpeado.
- [ ] Knockback de 20 px se aplica al player con ease-out a lo largo de 600 ms y respeta los límites de zona caminable (440–700 Y, 64–1216 X).
- [ ] Hitstop congela ambos sprites durante 100 ms al conectar; el resto del mundo sigue corriendo.
- [ ] Screen shake solo al player recibir daño, no cuando pega.
- [ ] Al morir, el actor reproduce su sheet `*_death` sin loop hasta el último frame.
- [ ] Todos los eventos de la tabla §13 se emiten con el payload correcto.

## 15. Fuera de alcance (MVP)
- Parry / bloqueo activo.
- Esquiva con i-frames propios (roll).
- Combos con ventana de cancel inter-ataque.
- Daño crítico o multiplicadores.
- Damage types (físico/elemental).
- Armadura o reducción de daño porcentual.
- Status effects (stun extendido, poison, burn).
- Counterattack / contragolpe automático.
- Animación dedicada `*_hurt` (decisión de pivot: se reemplaza por tint sobre sheet base).

## 16. Notas de tuning post-playtest

Valores a iterar primero si el combate "no se siente bien":
1. **Hitstop**: probar 100 → 120 → 80 ms. El punto dulce depende del arte del nuevo sheet.
2. **Tolerancia Z**: bajar a 24 px si el combate se siente "demasiado permisivo en profundidad"; subir a 40 px si alinearse se siente frustrante.
3. **Knockback player**: si el jugador se siente débil al recibir golpe, bajar a 15 px; si se siente "inmóvil" tras ser golpeado, bajar duración del tween a 400 ms y dejar los últimos 200 ms solo para blink.
4. **Frecuencia de blink en HURT**: probar 100 / 120 / 150 ms on-off. Cambia mucho la legibilidad del estado.
5. **Active window**: si 133 ms se siente difícil de conectar, evaluar extender a 10–19 (167 ms) sin tocar el total de 582 ms (se roba del recovery).
