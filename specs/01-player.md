# OdaEmUp — Spec 01: Player

## 1. Propósito
Define el personaje controlable del jugador: stats, estados, controles, ataque, daño recibido, muerte y feedback. Única entidad jugable del MVP.

**Nota sobre arte:** el arte actual del player es provisional — se trata de una **criatura mutante** renderizada 3D→sprite. La narrativa "young male brawler" queda como hipótesis a confirmar en G3; la identidad visual/narrativa definitiva se decide post-G3. El canvas del juego es **1280×720 nativo** (sin zoom ×4).

## 2. Stats base (valores iniciales, tuneables)

| Stat | Valor | Unidad | Nota |
|------|-------|--------|------|
| HP máximo | 100 | pts | |
| HP inicial | 100 | pts | |
| Velocidad horizontal | 220 | px/s | Movimiento X (izq/der) — tuneado post-G3 (previo: 80) |
| Velocidad vertical (Z) | 165 | px/s | Movimiento arriba/abajo en la franja caminable — tuneado post-G3 (previo: 60) |
| Daño por ataque | 15 | pts | Aplicado al enemigo en overlap válido |
| Rango de ataque | 24 | px | Extensión horizontal del hitbox desde el frente del sprite |
| Ancho del hitbox de ataque | 24 | px | Dimensión X |
| Alto del hitbox de ataque | 32 | px | Dimensión Y (tolera diferencia de Z) |
| Cooldown de ataque | 0 | ms | Sin cooldown duro; el ataque dura ~416 ms total (timeScale 1.4 sobre la anim de 582 ms) y bloquea re-input hasta terminar |
| i-frames tras daño | 600 | ms | Invulnerabilidad temporal |
| Knockback al recibir daño | 20 | px | Desplazamiento instantáneo en dirección opuesta al atacante |
| Fricción / deceleración | Inmediata | — | Sin inercia: soltar tecla = 0 velocidad |

**Tolerancia Z para combate:** para que un golpe conecte, la diferencia `|player.y - enemy.y|` debe ser ≤ 12 px. Esto obliga a alinear Z antes de golpear.

### Spritesheets y animaciones

El player usa 4 spritesheets provisionales (criatura mutante, render 3D→sprite):

| Key | Dimensiones hoja | Frames usables | Grid | FPS | Loop |
|-----|-----------------|----------------|------|-----|------|
| `player_idle` | 1536×1536 RGBA | 35 (celda 36 vacía) | 6×6, cell 256×256 | 12 | Sí |
| `player_walk` | 1536×1536 RGBA | 35 (celda 36 vacía) | 6×6, cell 256×256 | 24 | Sí |
| `player_attack` | 1536×1536 RGBA | 35 (celda 36 vacía) | 6×6, cell 256×256 | 60 | No |
| `player_death` | 1536×1536 RGBA | 35 (celda 36 vacía) | 6×6, cell 256×256 | 24 | No |

Carga estándar en Phaser: `generateFrameNumbers(key, { start: 0, end: 34 })`. **No existe `player_hurt`**: el estado HURT reutiliza `player_idle`/`player_walk` con tint (ver §5 y §7).

## 3. Estados (state machine)

```
        ┌──────┐
  init→ │ IDLE │ ←───────────────┐
        └──┬───┘                 │
   input X/Y│                    │
           ▼                     │
        ┌──────┐   attack input  │
        │ WALK │ ─────────────┐  │
        └──┬───┘              │  │
   stop in.│                  ▼  │
           └──────────→   ┌────────┐
                          │ ATTACK │─anim end→ IDLE/WALK
                          └────┬───┘
                               │
         received damage (any state, if not i-frames)
                               ▼
                          ┌──────┐  i-frames end
                          │ HURT │ ───────────→ IDLE
                          └──┬───┘
                             │ hp ≤ 0
                             ▼
                          ┌──────┐  anim end
                          │ DEATH│ ───────────→ GameOver
                          └──────┘
```

Reglas de transición:
- **IDLE → WALK**: cualquier input direccional.
- **WALK → IDLE**: sin input direccional.
- **IDLE/WALK → ATTACK**: input de ataque. Ignora input direccional durante ATTACK.
- **ATTACK → IDLE/WALK**: al terminar la animación de ataque (frame final).
- *** → HURT**: recibe daño fuera de i-frames. Interrumpe ATTACK y WALK.
- **HURT → IDLE/WALK**: al finalizar i-frames, según haya input direccional o no.
- *** → DEATH**: HP ≤ 0. Bloquea todo input.

### Estado HURT (sin animación dedicada)

El set de spritesheets **no incluye `player_hurt`**. El estado HURT se expresa con feedback no-animado:

1. **Tint intermitente**: `setTintFill(TINT_HURT)` (ver `src/config/graphics.js`, constante `TINT_HURT=0xff0000`) alternando con `setTintFill(TINT_I_FRAMES)` (`TINT_I_FRAMES=0xffffff`) cada ~100 ms durante los i-frames (600 ms).
2. **Hitstop**: 100 ms de pausa (scale de tiempo 0 o `anims.pause()`) al entrar en HURT, para dar peso al impacto.
3. **Knockback**: 20 px en dirección opuesta al atacante, aplicado durante el hitstop / primeros frames de i-frames.
4. **Animación base**: el sprite sigue mostrando `player_idle` o `player_walk` (según input al salir del hitstop); no hay frames específicos de daño.
5. Al finalizar i-frames (600 ms), limpia el tint (`clearTint()`) y transiciona a IDLE o WALK según input direccional actual.

Las constantes `TINT_HURT` y `TINT_I_FRAMES` se definen en `src/config/graphics.js` (fuera de este spec); este doc las referencia por nombre, no por valor hex.

## 4. Controles

| Acción | Tecla primaria | Tecla alternativa |
|--------|----------------|-------------------|
| Mover izquierda | A | ← |
| Mover derecha | D | → |
| Mover arriba (Z) | W | ↑ |
| Mover abajo (Z) | S | ↓ |
| Atacar | J | Espacio |
| Pausa | P | Esc |

- Inputs diagonales permitidos (ej: W+D → arriba-derecha).
- Mientras ATTACK o HURT estén activos, inputs direccionales quedan descartados (el player queda plantado hasta terminar la animación o los i-frames).
- Buffer de input: si el jugador pulsa ataque durante los últimos 80ms de la animación de ataque, se encadena un segundo ataque. **Fuera de MVP** (combo). Para MVP: sin buffer, un ataque a la vez.

## 5. Movimiento

- Vector de input: `(x, y)` normalizado a magnitud 1 si es diagonal (evita que diagonal sea más rápida).
- Posición nueva: `pos += inputNormalized * speedVec * dt`, donde `speedVec = (velX, velY)` con los valores de §2.
- **Clamp vertical**: `y` se limita a `[yMin, yMax]` de la zona caminable (spec 05 §6: `yMin=440`, `yMax=700`, canvas 1280×720 nativo).
- **Clamp horizontal**: sin clamp duro; la cámara se encarga de mantener al jugador visible (ver spec 04).
- **Facing (dirección visual)**: el sprite mira hacia donde fue el último input horizontal (no cambia con input solo vertical). Se implementa con `setFlipX(true/false)`.
- **Pivote horizontal del frame**: el personaje dibujado no está centrado en el frame 256×256. Para que al girar (`flipX`) no salte visualmente, el origin.x se ajusta simétricamente usando `FRAME_PIVOT_X` (`src/config/graphics.js`): `setOrigin(flipped ? 1 - FRAME_PIVOT_X : FRAME_PIVOT_X, FRAME_PIVOT_Y)`. Valor actual: `FRAME_PIVOT_X = 0.65`, `FRAME_PIVOT_Y = 0.9` (pies cerca del borde inferior del frame).

## 6. Ataque

### Timing (total ~416 ms con timeScale 1.4)

La animación `player_attack` base corre a 60 fps (582 ms). En runtime se aplica `anims.timeScale = 1.4` para agilizar el combate, escalando también los delays del hitbox. Fases resultantes:

| Fase | Frames | Duración base | Duración con ×1.4 | Hitbox activo | Descripción |
|------|--------|---------------|-------------------|---------------|-------------|
| Windup | 0–9 (10 frames) | 166 ms | ~119 ms | No | Anticipación: el player carga el golpe. Input direccional ignorado. |
| Active | 10–17 (8 frames) | 133 ms | ~95 ms | **Sí** | Golpe conectando: hitbox vivo durante toda la fase. |
| Recovery | 18–34 (17 frames) | 283 ms | ~202 ms | No | Retirada del golpe, input bloqueado hasta el último frame. |

Total: 582 ms / 1.4 ≈ **416 ms**.

El hitbox de ataque se crea al entrar a Active y se destruye al entrar a Recovery (~95 ms con el timeScale). Los parámetros de daño, rango y AoE no cambian.

### Hitbox
- Es una zona de colisión **no sólida** (solo overlap), creada al entrar en Active y destruida al salir.
- Posición: `hitbox.x = player.x + facingDir * (player.width/2 + rango/2)`, `hitbox.y = player.y` (mismo Y que el jugador).
- Dimensión: 24×32 (ver §2).
- Detecta overlap contra grupo `enemies`.
- Al conectar con un enemigo:
  1. Aplica `damage = 15` al enemigo.
  2. Dispara SFX `hit.wav`.
  3. Dispara partícula `hit_spark` en el punto medio del overlap.
  4. Aplica micro-knockback al enemigo (ver spec 02).
  5. Un mismo ataque no puede golpear al mismo enemigo dos veces: set de enemigos ya impactados por este ataque, se resetea al iniciar el siguiente.
- Si no conecta con nadie, igual dispara SFX `swing.wav` al inicio de Active (una sola vez por ataque).

### Cancelación
- El ataque **no puede** ser cancelado por input direccional.
- El ataque **sí** se interrumpe al entrar en HURT (daño recibido).

## 7. Recibir daño

Cuando un enemigo con hitbox activa golpea al jugador y el jugador no está en i-frames ni DEATH:
1. `hp -= damage_del_enemigo` (ver spec 02).
2. Transición a HURT (sin animación dedicada — ver §3).
3. **Hitstop** de 100 ms (pausa el update de animación del player y, opcionalmente, del atacante).
4. Aplica knockback de 20 px en dirección opuesta al atacante (vector normalizado desde enemigo a jugador).
5. Activa i-frames (600 ms).
6. Efecto visual: `setTintFill(TINT_HURT)` alternando con `setTintFill(TINT_I_FRAMES)` cada ~100 ms durante los i-frames. Constantes en `src/config/graphics.js`.
7. SFX: `player_hurt.wav`.
8. Screen shake leve: 120 ms, intensidad 0.003 (Phaser `camera.shake`).
9. Al terminar los i-frames, `clearTint()` y transiciona a IDLE o WALK según input direccional si `hp > 0`.

**Durante i-frames:** el jugador puede moverse y atacar normalmente. Solo no recibe daño.

## 8. Muerte

Al llegar a `hp ≤ 0`:
1. Transición inmediata a DEATH.
2. Input bloqueado.
3. Reproduce animación `player_death` (one-shot, 35 frames a 24 fps ≈ 1458 ms).
4. SFX: `player_hurt.wav` con pitch bajo o `death.wav` si existe.
5. Al terminar la animación, esperar 800ms y emitir evento `'player-died'`.
6. `GameScene` escucha el evento y hace fade-out a `GameOverScene`.

## 9. Feedback visual y audio por estado

| Estado | Sprite/anim | SFX trigger | Extras |
|--------|-------------|-------------|--------|
| IDLE | `player_idle` loop @ 12 fps | — | Sombra visible |
| WALK | `player_walk` loop @ 24 fps | Partícula `dust` cada 300ms bajo los pies | Sombra visible |
| ATTACK | `player_attack` one-shot @ 60 fps (582 ms) | `swing` al entrar Active; `hit` al conectar | — |
| HURT | **Sin animación propia**: `player_idle`/`player_walk` + tint `TINT_HURT`/`TINT_I_FRAMES` alternante + hitstop 100 ms | `player_hurt` | Screen shake, knockback 20 px |
| DEATH | `player_death` one-shot @ 24 fps (≈1458 ms) | `death` | Sombra desaparece al tocar suelo |

## 10. Integración con el resto del juego

- **Sprite**: creado en `GameScene.create()` con clase `Player` (archivo `src/entities/Player.js`).
- **Grupo**: el jugador no pertenece a un grupo (es único); los enemigos colisionan contra referencia directa.
- **Depth sorting**: `player.depth = player.y` en cada update para que la clasificación Z funcione con enemigos (ver spec 05 §10 y mantenido en este spec).
- **Escala-por-Y**: aplicar fórmula de spec 05 §6 en `update()` con los límites actuales (`yMin=440`, `yMax=700`):
  ```
  scale = 0.85 + (player.y - yMin) / (yMax - yMin) * 0.15
  ```
- **Shadow**: entidad ellipse hija que sigue al player; actualiza posición en `update()` pero no se escala (o escala 0.95-1.0 según y).
- **HUD**: `GameScene` lee `player.hp` cada frame para actualizar la barra de HP (spec 07).
- **Eventos emitidos** (usando `scene.events`):
  - `'player-attacked'` (al iniciar ATTACK)
  - `'player-hit-enemy'` (al conectar, payload: enemy ref)
  - `'player-took-damage'` (al entrar HURT, payload: damageAmount)
  - `'player-died'` (tras animación DEATH)

## 11. Criterios de aceptación
- [ ] Se puede mover en 8 direcciones dentro de la franja caminable.
- [ ] Soltar la tecla detiene el movimiento inmediatamente.
- [ ] Ataque dispara animación completa de ~416 ms (582 ms base × 1/1.4 de timeScale; windup 119 / active 95 / recovery 202) y no se puede spamear cancelando.
- [ ] El hitbox de ataque conecta solo con enemigos alineados en Z (tolerancia 12px).
- [ ] Un ataque no puede golpear dos veces al mismo enemigo.
- [ ] Al recibir daño hay knockback, flash, screen shake e i-frames funcionales.
- [ ] Durante i-frames no se aplica daño adicional.
- [ ] Al morir, tras la animación, se dispara `'player-died'` y la escena transiciona a GameOver.
- [ ] Facing se invierte correctamente según último input horizontal.
- [ ] Depth sorting (`depth = y`) hace que el jugador se dibuje delante/detrás de enemigos según Z.

## 12. Fuera de alcance (MVP)
- Combos encadenados.
- Salto / ataque aéreo.
- Ataque especial o magia.
- Agarre / lanzamiento de enemigos.
- Rolling / esquiva.
- Recoger ítems (comida para curarse, armas).
- Múltiples personajes jugables.
- Gamepad (solo teclado en MVP).

## 13. Pendientes que decide otro spec
- Hitbox de enemigos contra jugador: detalle en spec 02 y 03.
- Cámara y límites horizontales: spec 04.
- HUD de HP: spec 07.
