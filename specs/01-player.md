# OdaEmUp — Spec 01: Player

## 1. Propósito
Define el personaje controlable del jugador: stats, estados, controles, ataque, daño recibido, muerte y feedback. Única entidad jugable del MVP.

## 2. Stats base (valores iniciales, tuneables)

| Stat | Valor | Unidad | Nota |
|------|-------|--------|------|
| HP máximo | 100 | pts | |
| HP inicial | 100 | pts | |
| Velocidad horizontal | 80 | px/s | Movimiento X (izq/der) |
| Velocidad vertical (Z) | 60 | px/s | Movimiento arriba/abajo en la franja caminable |
| Daño por ataque | 15 | pts | Aplicado al enemigo en overlap válido |
| Rango de ataque | 24 | px | Extensión horizontal del hitbox desde el frente del sprite |
| Ancho del hitbox de ataque | 24 | px | Dimensión X |
| Alto del hitbox de ataque | 32 | px | Dimensión Y (tolera diferencia de Z) |
| Cooldown de ataque | 0 | ms | Sin cooldown duro; el ataque dura 300ms total y bloquea re-input hasta terminar |
| i-frames tras daño | 600 | ms | Invulnerabilidad temporal |
| Knockback al recibir daño | 20 | px | Desplazamiento instantáneo en dirección opuesta al atacante |
| Fricción / deceleración | Inmediata | — | Sin inercia: soltar tecla = 0 velocidad |

**Tolerancia Z para combate:** para que un golpe conecte, la diferencia `|player.y - enemy.y|` debe ser ≤ 12 px. Esto obliga a alinear Z antes de golpear.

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
- **HURT → IDLE**: al finalizar i-frames.
- *** → DEATH**: HP ≤ 0. Bloquea todo input.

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
- Mientras ATTACK está activo, inputs direccionales quedan descartados hasta terminar la animación.
- Buffer de input: si el jugador pulsa ataque durante los últimos 80ms de la animación de ataque, se encadena un segundo ataque. **Fuera de MVP** (combo). Para MVP: sin buffer, un ataque a la vez.

## 5. Movimiento

- Vector de input: `(x, y)` normalizado a magnitud 1 si es diagonal (evita que diagonal sea más rápida).
- Posición nueva: `pos += inputNormalized * speedVec * dt`, donde `speedVec = (velX, velY)` con los valores de §2.
- **Clamp vertical**: `y` se limita a `[yMin, yMax]` de la zona caminable (spec 05 §6: `yMin=170`, `yMax=250`).
- **Clamp horizontal**: sin clamp duro; la cámara se encarga de mantener al jugador visible (ver spec 04).
- **Facing (dirección visual)**: el sprite mira hacia donde fue el último input horizontal (no cambia con input solo vertical). Se implementa con `setFlipX(true/false)`.

## 6. Ataque

### Timing (total 300ms)
| Fase | Duración | Hitbox activo | Descripción |
|------|----------|---------------|-------------|
| Windup | 100 ms | No | Anticipación visual (frame 0 del spritesheet `player_attack`) |
| Active | 80 ms | **Sí** | Frame 1: puño extendido, hitbox generado |
| Recovery | 120 ms | No | Frame 2: retirando, input bloqueado |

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
2. Transición a HURT.
3. Aplica knockback de 20 px en dirección opuesta al atacante (vector normalizado desde enemigo a jugador).
4. Activa i-frames (600 ms).
5. Efecto visual: sprite parpadea alternando tint blanco/normal cada 100 ms durante los i-frames.
6. SFX: `player_hurt.wav`.
7. Screen shake leve: 120ms, intensidad 0.003 (Phaser `camera.shake`).
8. Al terminar los i-frames (independiente de la duración de la animación HURT), vuelve a IDLE si `hp > 0`.

**Durante i-frames:** el jugador puede moverse y atacar normalmente. Solo no recibe daño.

## 8. Muerte

Al llegar a `hp ≤ 0`:
1. Transición inmediata a DEATH.
2. Input bloqueado.
3. Reproduce animación `player_death` (one-shot, 4 frames a 8 fps = 500ms).
4. SFX: `player_hurt.wav` con pitch bajo o `death.wav` si existe.
5. Al terminar la animación, esperar 800ms y emitir evento `'player-died'`.
6. `GameScene` escucha el evento y hace fade-out a `GameOverScene`.

## 9. Feedback visual y audio por estado

| Estado | Sprite/anim | SFX trigger | Extras |
|--------|-------------|-------------|--------|
| IDLE | `player-idle` loop | — | Sombra visible |
| WALK | `player-walk` loop | Partícula `dust` cada 300ms bajo los pies | Sombra visible |
| ATTACK | `player-attack` one-shot | `swing` al entrar Active; `hit` al conectar | — |
| HURT | `player-hurt` corto + flash | `player_hurt` | Screen shake |
| DEATH | `player-death` one-shot | `death` | Sombra desaparece al tocar suelo |

## 10. Integración con el resto del juego

- **Sprite**: creado en `GameScene.create()` con clase `Player` (archivo `src/entities/Player.js`).
- **Grupo**: el jugador no pertenece a un grupo (es único); los enemigos colisionan contra referencia directa.
- **Depth sorting**: `player.depth = player.y` en cada update para que la clasificación Z funcione con enemigos.
- **Escala-por-Y**: aplicar fórmula de spec 05 §6 en `update()`:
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
- [ ] Ataque dispara animación completa de 300ms y no se puede spamear cancelando.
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
