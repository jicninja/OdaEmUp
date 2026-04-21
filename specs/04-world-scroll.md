# OdaEmUp — Spec 04: Mundo, cámara y scroll

## 1. Propósito
Define cómo se mueve el mundo: modelo de **tramos/arenas** (cámara sigue al Player en X durante el tramo, avanza al limpiar la ola), parallax en runtime con 3 capas, banda caminable en profundidad, spawn zones, wave gating.

Estilo de referencia: Final Fight, Streets of Rage, TMNT.

Baseline (spec 05 y 08 son la fuente de verdad):
- Canvas **1280×720** con `Phaser.Scale.FIT + CENTER_BOTH`. Sin zoom de cámara.
- Sprites del Player a 256×256 px por frame, pero el **body/hitbox lógico** es ~48–64 px de ancho. La arena se calibra al hitbox lógico, no al visual del sprite.

## 2. Dimensiones de la arena

Una **arena** (tramo) es el espacio de combate activo durante una ola. El Player camina por una **banda walkable** en Y (profundidad del plano beat'em up).

### 2.1 Canvas y capas verticales
- Alto total del canvas: **720 px**.
- `y ∈ [0, 440)` → sky / background (parallax lejano, no caminable).
- `y ∈ [440, 700]` → **banda walkable** (el "piso" donde viven Player y enemigos).
- `y ∈ (700, 720]` → ground strip (borde inferior del piso visible, mantiene la textura de suelo bajo los pies).

### 2.2 Arena base (un tramo)
| Parámetro | Valor | Notas |
|-----------|-------|-------|
| Ancho de tramo | **1280 px** | Igual al viewport. Olas posteriores pueden ser 1920 o 2560. |
| Padding lateral | **64 px** | "Pared invisible" en ambos bordes del tramo. Ni Player ni enemigos caminan ahí ni spawnean. |
| `xMin` (caminable) | `tramoLeft + 64` | |
| `xMax` (caminable) | `tramoRight - 64` | |
| `yMin` (caminable) | **440** | Línea más "lejana" (atrás en el plano). |
| `yMax` (caminable) | **700** | Línea más cercana a cámara. |
| Banda vertical | **260 px** | `yMax - yMin`. |

La coordenada Y dentro de la banda representa **profundidad** (no altura). El jugador que está en `y = 700` está "adelante"; el que está en `y = 440` está "atrás". El orden de dibujo (depth/Y-sort) se resuelve en spec 05.

### 2.3 Numeración de olas/tramos
- Ola 0 / Tramo 0: inicial, donde arranca el juego.
- Ola N / Tramo N: la N-ésima.
- Sistema infinito en MVP: no hay tramo final.

### 2.4 Estado de arena
```
   ┌───────────────┐
   │ ARENA_ACTIVE  │  ← ola en curso, cámara NO avanza más allá del tramo, Player clamped
   └──────┬────────┘
          │ evento 'wave-cleared' (enemies.length == 0 y no hay pendientes)
          ▼
   ┌───────────────┐
   │ ARENA_CLEARED │  ← arrow_next visible y pulsando
   └──────┬────────┘
          │ Player cruza threshold X (cam.scrollX + 1000)
          ▼
   ┌───────────────┐
   │ TRANSITIONING │  ← cámara scrollea al siguiente tramo, input atenuado
   └──────┬────────┘
          │ cámara alcanza inicio del siguiente tramo
          ▼
   ARENA_ACTIVE (N+1)
```

## 3. Comportamiento por estado

### 3.1 ARENA_ACTIVE
- La cámara **sigue al Player en X** con lerp (ver §4), pero **no excede los bounds del tramo actual**: `cameras.main.setBounds(tramoLeft, 0, tramoWidth, 720)` mientras la ola esté activa.
- Player clamped a `[xMin, xMax]` del tramo.
- Enemigos spawnean fuera del viewport lateral (ver §5) y están clamped al mismo tramo.
- Parallax se mueve proporcionalmente al `scrollX` de la cámara (ver §6).
- `WaveManager` escucha `enemy-killed`; cuando `enemies.length == 0` y no quedan spawns pendientes, emite `'wave-cleared'`.

### 3.2 ARENA_CLEARED
- Bounds de cámara siguen en el tramo actual (no avanza todavía).
- Aparece `arrow_next` en el borde derecho del viewport — ver §7.
- Clamp horizontal del Player **se extiende** hasta `xMax + 60` (para que pueda empujar la pantalla hacia el trigger).
- Si el Player cruza `x > cam.scrollX + 1000` (threshold relativo al viewport actual), se dispara transición.
- Duración del estado: ilimitada (el jugador decide cuándo avanzar).

### 3.3 TRANSITIONING
- Input de ataque deshabilitado (no hay enemigos).
- Input de movimiento atenuado: el Player se auto-desplaza con la cámara; `A/D` siguen funcionando pero no sumados.
- Los bounds de cámara se **expanden** para incluir el siguiente tramo: `cameras.main.setBounds(0, 0, WORLD_WIDTH_acum, 720)` donde `WORLD_WIDTH_acum` es la suma de todos los tramos hasta el próximo inclusive.
- Tween de `scrollX` desde el final del tramo actual al inicio del siguiente:
  - Duración: **1200 ms**
  - Easing: `Phaser.Math.Easing.Sine.InOut`
- Al terminar:
  - Player reposicionado en `xMin` del nuevo tramo.
  - Bounds de cámara se contraen al nuevo tramo.
  - Se emite `'arena-changed'` con payload `{ newArenaIndex }`.
  - Estado → `ARENA_ACTIVE`.
  - `WaveManager` spawna la ola siguiente.

## 4. Cámara

### 4.1 Setup
```js
cameras.main.setBounds(0, 0, WORLD_WIDTH, 720)
cameras.main.setRoundPixels(true)
cameras.main.startFollow(player, true, 0.1, 0) // lerp X = 0.1, lerp Y = 0 (sin follow vertical)
```

- `WORLD_WIDTH` es la suma acumulada de tramos hasta la ola en curso. Al entrar a `TRANSITIONING` se amplía para incluir el siguiente tramo.
- **Sin follow vertical**: el mundo es horizontal. `lerpY = 0` garantiza que la cámara no se desplace cuando el Player sube/baja dentro de la banda walkable.
- Zoom: **1** (el escalado a cualquier tamaño de ventana lo hace Phaser Scale Manager con `Phaser.Scale.FIT + CENTER_BOTH`).

### 4.2 Segunda cámara para UI
- `const uiCam = scene.cameras.add(0, 0, 1280, 720)`
- `uiCam.ignore([farLayer, nearLayer, groundLayer, entitiesLayer, fxLayer])`
- `mainCam.ignore(uiLayer)`
- HUD usa **coordenadas de cámara fijas, no de mundo** (ver spec 07 para detalle).

### 4.3 Shake y efectos
- Shake solo sobre `cameras.main`, nunca sobre UI.
- `cameras.main.shake(120, 0.003)` al Player recibir daño (ver spec 03).

## 5. Spawn de enemigos (coordinación con WaveManager)

La **posición** válida de spawn depende del tramo y del viewport actual de la cámara:

### 5.1 Spawn por derecha (default)
- Cada ola arranca con un set de enemigos preposicionados **justo fuera del viewport derecho**:
  - `x = cam.scrollX + 1280 + 64` (padding + borde del viewport)
  - `y = Phaser.Math.Between(440, 700)` (random dentro de la banda walkable)
- Aparecen caminando hacia el Player.

### 5.2 Spawn por izquierda (flanqueo, opcional)
Para olas con flanqueo definido por diseño:
- `x = cam.scrollX - 64`
- `y = Phaser.Math.Between(440, 700)`

### 5.3 Clamp
- Los enemigos comparten los mismos bounds del tramo activo que el Player: no se salen del tramo ni entran en los 64 px de padding lateral.
- Clamp vertical: `y ∈ [440, 700]`.

## 6. Parallax runtime

El parallax reacciona al `camera.scrollX` usando scroll factors. Tres capas de mundo + overlays:

| Layer | Tamaño PNG | Scroll factor | Cobertura Y | Rol |
|-------|-----------|---------------|-------------|-----|
| `bg_far` | **1280×460** | 0.2 | `y = 0..460` | Sky + horizonte. Se mueve al 20% de la cámara. |
| `bg_near` | **1280×300** | 0.5 | `y ≈ 140..440` | Silueta lejana / edificios. Se mueve al 50%. |
| `ground` | **1280×280** | 1.0 | `y = 440..720` | Piso caminable + ground strip. Ligado al mundo. |
| `entities` | — | 1.0 | — | Player, enemigos, FX ligados al mundo. |
| `ui` | — | 0 | — | Cámara separada, fija. |

Justificación de las dimensiones:
- `ground` cubre exactamente `y ∈ [440, 720]` (280 px) → incluye toda la banda walkable (260 px) más el ground strip de 20 px en el borde inferior.
- `bg_near` llega hasta `y ≈ 440` para empalmar con el borde superior del ground.
- `bg_far` cubre `y ∈ [0, 460]` con 20 px de solape con `bg_near`, garantizando que no se vea el fondo del canvas al hacer parallax.

Implementación:
```js
const farLayer = add.tileSprite(0, 0, 1280, 460, 'bg_far').setOrigin(0, 0)
farLayer.setScrollFactor(0.2)

const nearLayer = add.tileSprite(0, 140, 1280, 300, 'bg_near').setOrigin(0, 0)
nearLayer.setScrollFactor(0.5)

const groundLayer = add.tileSprite(0, 440, 1280, 280, 'ground').setOrigin(0, 0)
groundLayer.setScrollFactor(1.0) // default, explícito para legibilidad
```

### 6.1 TileSprite y loops
- `bg_far`, `bg_near` y `ground` son `Phaser.GameObjects.TileSprite`. Ante cualquier ancho de `WORLD_WIDTH` acumulado, se repiten horizontalmente gracias al tileado.
- El ancho lógico del TileSprite puede ser `WORLD_WIDTH` o mantenerse 1280 con `setScrollFactor` haciéndose cargo del desplazamiento visual; se prefiere esta segunda forma (TileSprite de 1280 de ancho con scrollFactor). Phaser resuelve el offset visual según el factor.

### 6.2 Perspectiva
- La perspectiva del piso (§6 de spec 05) está **pintada en la textura** de `ground`. No se recalcula en runtime.

### 6.3 Variación post-MVP
- 2–3 variantes de `bg_near` para rotar entre olas. Fuera de MVP.

## 7. Wave gating / arrow prompt

### 7.1 Trigger de `wave-cleared`
- `WaveManager` observa `enemies.length == 0` **y** `pendingSpawns == 0`.
- Al cumplirse, emite `'wave-cleared'` y la arena pasa a `ARENA_CLEARED`.

### 7.2 Arrow prompt
- Al entrar en `ARENA_CLEARED` aparece el sprite `arrow_next` en coordenadas:
  - `x ≈ cam.scrollX + 1200` (cerca del borde derecho del viewport)
  - `y = 600` (dentro de la banda walkable, alto visible)
- Anclaje visual al viewport: el sprite se reposiciona cada frame relativo a `cam.scrollX`, o bien se pone con `setScrollFactor(0)` y se coloca en `(1200, 600)` en coordenadas de cámara.
- **Tween de opacidad pulsante**:
  ```js
  scene.tweens.add({
    targets: arrowNext,
    alpha: { from: 0.3, to: 1.0 },
    duration: 500,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.InOut'
  })
  ```
- Placeholder visual: triángulo `#fff14b`, 32×32.

### 7.3 Threshold de avance
- Si el Player cruza `x > cam.scrollX + 1000`, el ArenaController:
  - Emite `EVENTS.WAVE_CLEARED` (string `'wave-cleared'`, ver spec 08 §6) si no se había disparado antes, y/o dispara transición.
  - Destruye `arrow_next`.
  - Estado → `TRANSITIONING` (ver §3.3). Cámara scrollea al siguiente tramo.

## 8. Tramos variables

- **Ola 0**: tramo de **1280 px**. No hay scroll hasta `wave-cleared`.
- **Olas subsiguientes**: el diseño de nivel puede elegir tramos de **1280, 1920 o 2560 px**.
- El ancho del tramo se define en el descriptor de la ola (ver spec 06). `ArenaController` lee ese valor al spawnear la ola y setea los bounds de cámara acordes.

## 9. Controles e input durante transición

Durante `TRANSITIONING`:
- `J / Space` (ataque): **ignorado**.
- `A/D/←/→`: atenuados — el Player se desplaza solo con la cámara; input direccional no suma velocidad extra.
- `W/S/↑/↓`: ignorados (evita romper composición del cierre de tramo).
- Pausa `P / Esc`: **sí** funciona (detiene el tween y el mundo).

## 10. HUD y coordenadas

- El HUD usa **coordenadas de cámara fijas** (cámara UI dedicada, `scrollFactor = 0` efectivo). No se mueve con el scroll de mundo.
- Detalles completos del layout del HUD en spec 07.

## 11. Debug (modo dev)

Opcional, detrás de flag `DEBUG_WORLD = true`:
- Rectángulo verde semitransparente mostrando la **banda walkable**: `(xMin, 440) → (xMax, 700)`.
- Rectángulos rojos en las **zonas de spawn**: franjas de 64 px de ancho en los bordes lateral-exterior del viewport, a la altura de la banda walkable.
- Línea vertical amarilla en `x = cam.scrollX + 1000` marcando el threshold de avance.
- Overlay de texto: `cam.scrollX`, `WORLD_WIDTH`, `tramoIndex`, `enemies.length`.

## 12. Integración con otros sistemas

- **WaveManager (spec 06)**: emite `wave-cleared`; recibe `arena-changed` para spawnar la siguiente ola; define ancho del tramo por ola.
- **Player (spec 01)**: `ArenaController` aplica clamp en `[xMin, xMax]` y `[440, 700]` cada frame.
- **HUD (spec 07)**: muestra número de ola/tramo; escucha `arena-changed`.
- **Enemies (spec 02)**: reciben coordenadas de spawn del WaveManager; su IA persigue al Player respetando el clamp del tramo.

## 13. Archivos
- `src/world/ArenaController.js` — máquina de estados de tramo, clamps, transición, threshold de avance.
- `src/world/Parallax.js` — setup de las 3 capas (`bg_far`, `bg_near`, `ground`) con scrollFactor.
- `src/world/Ground.js` — TileSprite del piso + cobertura de la banda walkable + ground strip.

## 14. Criterios de aceptación
- [ ] Canvas 1280×720, `Phaser.Scale.FIT + CENTER_BOTH`, sin zoom de cámara.
- [ ] Al iniciar, `cameras.main.startFollow(player, true, 0.1, 0)` y `setBounds(0, 0, 1280, 720)` para el tramo 0.
- [ ] Player clamped a `x ∈ [64, 1216]` y `y ∈ [440, 700]` en el tramo 0.
- [ ] Cámara sigue al Player en X con lerp 0.1, no se mueve en Y.
- [ ] Enemigos spawnean en `x = cam.scrollX + 1344` (o `-64` si flanqueo), con `y` random en `[440, 700]`.
- [ ] Al matar al último enemigo sin pendientes, se emite `wave-cleared` y aparece `arrow_next` en `(cam.scrollX + 1200, 600)` con tween de opacidad 0.3 ↔ 1.0.
- [ ] Cruzar `x > cam.scrollX + 1000` dispara transición y destruye el arrow.
- [ ] Transición dura 1200 ms, `Sine.InOut`, expande bounds de cámara para incluir el siguiente tramo.
- [ ] Al terminar transición: Player en `xMin` del nuevo tramo, bounds de cámara contraídos al nuevo tramo, `arena-changed` emitido, ola spawneada.
- [ ] `bg_far` se mueve al 20%, `bg_near` al 50%, `ground` al 100% de `cam.scrollX`.
- [ ] TileSprites continuos sin cortes al avanzar varios tramos.
- [ ] HUD no se mueve con la cámara (cámara UI fija).
- [ ] Shake solo afecta cámara principal, no UI.
- [ ] Modo debug renderiza banda walkable, zonas de spawn y threshold de avance.

## 15. Fuera de alcance (MVP)
- Scroll vertical real (la cámara nunca sigue Y).
- Obstáculos / props con colisión (barriles, autos).
- Zonas de peligro (caídas, pinchos).
- Cambios de bioma / mapa.
- Zoom dramático en boss / final.
- Split-screen.
- Retroceso: una vez avanzás de tramo, no podés volver.

## 16. Notas de tuning
- Si la transición se siente lenta, bajar a 900 ms.
- Si el Player se siente "encajonado", probar padding lateral de 48 px en vez de 64.
- Si el `arrow_next` pasa desapercibido, agregar SFX `advance_hint.wav` al aparecer o subir el rango del tween a 0.2 ↔ 1.0.
- Si la banda walkable de 260 px queda corta para el hitbox lógico del Player (~48–64 px), evaluar bajar `yMin` a 420.
