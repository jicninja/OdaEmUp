# OdaEmUp — Spec 07: UI y HUD

## 1. Propósito
Define el HUD in-game (minimal) y las pantallas fuera del gameplay: título, pausa, game over. Principio de diseño: **no distraer del combate**. El HUD es fijo respecto a la cámara, no scrollea con el mundo, y nunca recibe post-FX.

## 2. Canvas y sistema de coordenadas
- Resolución interna: **1280×720** (ver spec 08 §5.3).
- Escalado: `Phaser.Scale.FIT + CENTER_BOTH`. Sin zoom interno.
- Paleta: **RGBA libre**, sin indexado. Colores hex directo en el código, o constantes semánticas exportadas desde `src/config/graphics.js` cuando se reutilizan (ej. `HUD_COLOR_GOOD`, `HUD_COLOR_WARN`, `HUD_COLOR_DANGER`).
- Todas las coordenadas de este spec son en **espacio de pantalla**, no de mundo.

## 3. HUD minimal in-game

Tres elementos:
- Barra de HP del jugador (top-left group).
- Número de oleada actual (top-right).
- Contador de kills totales (top-right, debajo del wave).

```
(0,0)┌──────────────────────────────────────────────────────────────┐(1280,0)
     │ ♥ ███████░░░░░░░░░░ 70/100                    WAVE 01        │ y=24
     │ HP                                             KILLS 42      │ y=54
     │                                                              │
     │                     ZONA DE JUEGO                            │
     │                                                              │
     │                                                              │
     │                                                              │
     │                                                              │
(0,720)└────────────────────────────────────────────────────────────┘(1280,720)
```

Origen del grupo HUD top-left: `(24, 24)`. Origen del grupo top-right: `(1256, 24)` con `origin(1, 0)`.

### 3.1 Barra de HP (top-left group)

| Prop | Valor |
|------|-------|
| Posición (origen del grupo) | `(24, 24)` |
| Corazón decorativo | Sprite `hud_heart`, 28×28 px, posición `(24, 24)`, `origin(0, 0)` |
| Barra contenedora | 180×24 px, posición `(60, 24)` (a la derecha del corazón, 8 px de gap), `origin(0, 0)` |
| Fondo de la barra | Rect `#2f2f44`, 180×24 px |
| Fill de la barra | Rect dinámico, width `180 * (hp / hpMax)`, height 24 px, color según §3.1.1 |
| Borde | Línea blanca `#ffffff`, grosor 2 px, alrededor del contenedor 180×24 |
| Texto numérico | `70/100`, color `#ffffff`, font ~14 px, centrado sobre la barra en `(150, 36)`, `origin(0.5, 0.5)` |
| Etiqueta "HP" opcional | Texto en `(24, 54)`, font ~14 px, color `#b8b8c8`, `origin(0, 0)` |
| Animación al cambiar HP | Tween del width del fill en 200 ms (no snap) |
| Flash al recibir daño | Borde parpadea a `#fff14b` dos veces durante 300 ms |

#### 3.1.1 Color del fill según HP%

El fill cambia de color según el ratio `hp / hpMax`:

| Rango | Color (semántica) | Hex |
|-------|-------------------|-----|
| ≥ 60 % | `HUD_COLOR_GOOD` (verde) | `#4caf50` |
| 30 – 59 % | `HUD_COLOR_WARN` (amarillo) | `#ffc107` |
| < 30 % | `HUD_COLOR_DANGER` (rojo) | `#f44336` |

Ejemplo:

```js
// src/ui/HUD.js
import { HUD_COLORS } from '../config/graphics.js'

function fillColorForHp(hp, hpMax) {
  const ratio = hp / hpMax
  if (ratio >= 0.6) return HUD_COLORS.GOOD
  if (ratio >= 0.3) return HUD_COLORS.WARN
  return HUD_COLORS.DANGER
}

updateHpBar(hp, hpMax) {
  const w = 180 * Phaser.Math.Clamp(hp / hpMax, 0, 1)
  this.scene.tweens.add({
    targets: this.hpFill,
    width: w,
    duration: 200,
    ease: 'Quad.easeOut',
  })
  this.hpFill.fillColor = fillColorForHp(hp, hpMax)
}
```

### 3.2 Número de oleada (top-right)

| Prop | Valor |
|------|-------|
| Posición | `(1256, 24)` |
| Origin | `(1, 0)` (right-aligned) |
| Texto | `WAVE 01` (padded a 2 dígitos) |
| Font | system placeholder `'Arial'` 24 px bold — reemplazar por bitmap font en M4 (§7) |
| Color | `#ffffff` |
| Stroke/shadow | Stroke negro `#000000` 3 px, o shadow `(2, 2, '#000', 2, true, true)` para legibilidad sobre cualquier fondo |
| Actualización | Al recibir `EVENTS.WAVE_STARTED` |
| Efecto al cambiar | Scale tween `1.0 → 1.2 → 1.0` en 400 ms (ease `Sine.easeInOut`), una sola vez |

```js
this.scene.tweens.add({
  targets: this.waveText,
  scale: { from: 1.0, to: 1.2 },
  duration: 200,
  yoyo: true,
  ease: 'Sine.easeInOut',
})
```

### 3.3 Contador de kills (top-right)

| Prop | Valor |
|------|-------|
| Posición | `(1256, 54)` |
| Origin | `(1, 0)` |
| Texto | `KILLS 42` |
| Font | `'Arial'` 18 px |
| Color | `#b8b8c8` (menos prominente que WAVE) |
| Stroke | Stroke negro 2 px |
| Actualización | Al recibir `EVENTS.ENEMY_KILLED`, suma 1 |
| Efecto al incrementar | Flash color blanco 100 ms, sin escala (menos ruidoso) |

## 4. Anclaje a cámara (no-scroll)

Las coordenadas del HUD son **fijas respecto al viewport**, no al mundo. Se implementa con una **UIScene dedicada** corriendo en paralelo a `GameScene`:

- `GameScene` escucha input, lógica y eventos del mundo.
- `UIScene` se arranca con `this.scene.launch('UIScene')` desde `GameScene.create`.
- `UIScene` instancia `HUD.js` y escucha el event bus compartido.
- La cámara de `UIScene` no se mueve; el HUD se dibuja siempre en las mismas coordenadas.

Alternativa más simple (aceptable en MVP): un único `Phaser.GameObjects.Container` dentro de `GameScene` con `container.setScrollFactor(0, 0)` aplicado a todos los hijos. Se elige una u otra según evolucione el proyecto — para MVP, **usar el Container con `scrollFactor(0, 0)`** (menos complejidad, menos eventos cruzados entre escenas).

```js
// src/ui/HUD.js
this.container = scene.add.container(0, 0)
this.container.setScrollFactor(0, 0)
this.container.setDepth(1000) // siempre por encima del mundo
// ...agregar hijos (heart, hpBar, waveText, killsText)
```

Regla: ningún objeto del HUD recibe post-FX (bloom, chromatic aberration, DOF). Si se aplica un pipeline global, excluir el `depth >= 1000` o mover el HUD a una UIScene aparte sin pipeline.

## 5. Pausa overlay

Se activa con `P` o `Esc` durante `GameScene`.

Comportamiento:
- `scene.physics.pause()` + `scene.time.paused = true` + pausa de tweens del gameplay.
- Overlay: rectángulo negro `#000000` a pantalla completa 1280×720, alpha **0.5**.
- Texto "PAUSED" centrado en `(640, 360)`, font ~48 px, color `#ffffff`, stroke negro 3 px.
- Subtítulo "PRESS P TO RESUME" centrado en `(640, 410)`, font ~18 px, color `#b8b8c8`, parpadeante (alpha 1 → 0.4 → 1 cada 800 ms).

Al despausar:
- Fade out del overlay en 200 ms.
- Reanudar physics, timers, tweens.

No hay menú de opciones en pausa en MVP.

## 6. Game Over overlay

Se dispara al recibir `EVENTS.PLAYER_DIED` desde `GameScene`. Puede implementarse como overlay dentro de `GameScene` (fade in) o como `GameOverScene` separada. Para MVP se usa **`GameOverScene`** dedicada con fade-to-black desde `GameScene`.

### 6.1 Layout

```
(0,0)┌──────────────────────────────────────────────────────────────┐(1280,0)
     │                                                              │
     │                                                              │
     │                                                              │
     │                       GAME OVER                              │ (640, 320), 64 px
     │                                                              │
     │                   Press R to restart                         │ (640, 400), 20 px
     │                   Reached WAVE 12                            │ (640, 440), 18 px
     │                   42 kills                                   │ (640, 470), 18 px
     │                                                              │
     │                   [R] Retry      [T] Title                   │ (640, 540), 20 px
     │                                                              │
(0,720)└────────────────────────────────────────────────────────────┘(1280,720)
```

### 6.2 Elementos

| Elemento | Texto | Color | Tamaño | Posición | Origin |
|----------|-------|-------|--------|----------|--------|
| Overlay | rect `#000000` alpha 0.7 | — | 1280×720 | `(0, 0)` | `(0, 0)` |
| Título | `GAME OVER` | `#ffffff` | 64 px | `(640, 320)` | `(0.5, 0.5)` |
| Hint restart | `Press R to restart` | `#ffffff` | 20 px | `(640, 400)` | `(0.5, 0.5)` |
| Wave alcanzada | `Reached WAVE <N>` | `#ffffff` | 18 px | `(640, 440)` | `(0.5, 0.5)` |
| Kills totales | `<K> kills` | `#b8b8c8` | 18 px | `(640, 470)` | `(0.5, 0.5)` |
| Prompts | `[R] Retry      [T] Title` | `#fff14b` | 20 px | `(640, 540)` | `(0.5, 0.5)` |

Todos los textos llevan stroke negro 2–3 px.

### 6.3 Entrada

- Fade to black en **600 ms** al disparar `EVENTS.PLAYER_DIED`. Durante el fade, screen shake final de 300 ms.
- Al terminar el fade, se levanta `GameOverScene` con los elementos §6.2.

### 6.4 Input

- `R` o `Enter` → reinicia `GameScene` desde cero (wave 1, HP full).
- `T` → vuelve a `TitleScene`.

### 6.5 Persistencia
MVP no guarda high score. Cada sesión empieza en cero. (Post-MVP: `localStorage` con best wave.)

## 7. Fonts

- **MVP (M1–M3)**: system font `'Arial'` como placeholder, aplicada vía `this.add.text(x, y, str, { fontFamily: 'Arial', fontSize: '24px', color: '#fff' })`. Todos los textos de UI deben llevar `setStroke('#000', 2)` o `setShadow(...)` para legibilidad.
- **M4 (polish)**: reemplazar por **bitmap font** estilo arcade (sugerido: *Press Start 2P* o custom pixel). Archivos: `/assets/ui/font.png` + `/assets/ui/font.xml`. API: `this.add.bitmapText(x, y, 'font', str, size)`.

La sustitución se hace vía una factory `makeHudText(scene, x, y, str, opts)` en `src/ui/HUD.js` para que el cambio sea un solo punto.

## 8. Título

Escena: `TitleScene`.

Elementos:
- Fondo: copia del escenario de gameplay sin enemigos ni player, con parallax sutil scrolleando hacia la izquierda.
- Título "ODAEMUP" centrado en `(640, 260)`, font 96 px, color `#fff14b`, stroke negro 4 px.
- Subtítulo "BEAT 'EM UP · ENDLESS" centrado en `(640, 340)`, font 24 px, color `#b8b8c8`.
- Prompt "PRESS START" en `(640, 560)`, font 28 px, color `#ffffff`, parpadeando (alpha 1 → 0.3 → 1 cada 800 ms).
- Versión de build en `(1256, 696)`, `origin(1, 1)`, font 14 px, color `#4a4a66`, ej: `v0.1.0-mvp`.

Input: cualquier tecla o click → `GameScene`.

Transición: fade to black 400 ms, luego fade in `GameScene` 400 ms.

## 9. Transiciones entre escenas

| De → A | Trigger | Efecto |
|--------|---------|--------|
| Title → Game | Any key / click | Fade out 400 ms → Fade in 400 ms |
| Game → GameOver | `EVENTS.PLAYER_DIED` | Fade to black 600 ms (screen shake final 300 ms durante el fade) |
| GameOver → Game | `R` / `Enter` | Fade out 300 ms → Fade in 300 ms |
| GameOver → Title | `T` | Fade out 300 ms → Fade in 300 ms |
| Game → Pause | `P` / `Esc` | Overlay tween 200 ms |
| Pause → Game | `P` / `Esc` | Overlay tween 200 ms |

## 10. Paleta de UI

```
#ffffff   texto principal
#b8b8c8   texto secundario
#fff14b   acentos / prompts / títulos
#4caf50   HP good (≥60 %)     → HUD_COLOR_GOOD
#ffc107   HP warn (30–59 %)    → HUD_COLOR_WARN
#f44336   HP danger (<30 %)    → HUD_COLOR_DANGER
#2f2f44   fondos de UI (hp bar bg)
#000000   overlays y stroke
```

Exportar las tres constantes HP desde `src/config/graphics.js`:

```js
// src/config/graphics.js
export const HUD_COLORS = Object.freeze({
  GOOD:   0x4caf50,
  WARN:   0xffc107,
  DANGER: 0xf44336,
})
```

Nota: `TINT_HURT` y compañía (spec 05) son para **sprites del mundo**, no para UI. Las constantes de color de UI son las de arriba.

## 11. Archivos

- `src/scenes/TitleScene.js`
- `src/scenes/GameOverScene.js`
- `src/ui/HUD.js` (componente usado dentro de `GameScene`, gestiona HP bar, wave, kills, anclaje con `scrollFactor(0, 0)`)
- `src/ui/PauseOverlay.js` (overlay usado en `GameScene`)

## 12. Integración con event bus

HUD escucha:
- `EVENTS.PLAYER_TOOK_DAMAGE` → actualiza barra HP con tween + flash de borde.
- `EVENTS.WAVE_STARTED` → actualiza número de oleada + pulse tween.
- `EVENTS.ENEMY_KILLED` → incrementa kills + flash blanco.

PauseOverlay escucha:
- Input `P` / `Esc` globales en `GameScene`.

GameScene escucha:
- `EVENTS.PLAYER_DIED` → inicia fade-to-black y transición a `GameOverScene`.

Regla: **nada de strings literales** de eventos fuera de `utils/eventBus.js`. Siempre `EVENTS.*`.

## 13. Flecha next-arena

El indicador de flecha que pide al jugador avanzar al siguiente arena vive en **spec 04 (world-scroll)**, no acá. Si en el futuro migra al HUD, documentarlo en este spec.

## 14. Criterios de aceptación

- [ ] HUD muestra corazón + barra HP 180×24 con fill dinámico (color según HP%) + número `hp/hpMax` + `WAVE NN` + `KILLS K`.
- [ ] Barra de HP tween 200 ms al cambiar, color cambia en los umbrales 60 % y 30 %.
- [ ] Borde de la barra flashea al recibir daño.
- [ ] Número de oleada hace scale pulse `1.0 → 1.2 → 1.0` en 400 ms al recibir `WAVE_STARTED`.
- [ ] Pausa funciona con `P` y `Esc`; overlay alpha 0.5; texto "PAUSED" en `(640, 360)` 48 px; congela physics, timers y tweens.
- [ ] Game Over overlay: rect negro alpha 0.7 full-screen, "GAME OVER" 64 px en `(640, 320)`, "Press R to restart" 20 px en `(640, 400)`, fade in 600 ms al disparar `PLAYER_DIED`.
- [ ] Retry reinicia gameplay sin recargar la página.
- [ ] Title hace fade correcto al empezar.
- [ ] HUD nunca scrollea con la cámara (`scrollFactor(0, 0)` o UIScene aparte).
- [ ] HUD no recibe post-FX (bloom / CA / DOF) — se ve nítido.
- [ ] Ningún texto de UI depende solo del color para ser legible (todos llevan stroke o shadow).
- [ ] Todos los colores de UI pertenecen a la paleta §10.

## 15. Fuera de alcance (MVP)

- High score persistente (localStorage).
- Menú de opciones (volumen, controles).
- Leaderboard online.
- Selección de personaje / dificultad.
- Tutorial interactivo.
- Subtítulos / accesibilidad completa.
- Animaciones elaboradas de transición (wipes, splits).
- Portrait del personaje en el HUD.
- Indicador de dirección del próximo enemigo off-screen.
- Texto flotante de daño numérico.
- Barra de "super" / especial.
- Minimapa.
