# OdaEmUp — Spec 07: UI y HUD

## 1. Propósito
Define el HUD in-game (minimal) y las pantallas fuera del gameplay: título, pausa, game over. Estilo de diseño: **no distraer del combate**.

## 2. HUD minimal in-game

Tres elementos, nada más:
- Barra de HP del jugador
- Número de oleada actual
- Contador de kills totales

### 2.1 Layout

Canvas interno 480×270. Todo el HUD se pinta en `uiLayer` (cámara separada, scrollFactor 0).

```
┌─────────────────────────────────────────────────────┐
│ [♥]■■■■■■■□□ 70/100                  WAVE 7        │ ← 6px de margen superior
│                                       KILLS 42      │ ← debajo del wave, alineado der
│                                                     │
│                  ZONA DE JUEGO                      │
│                                                     │
│                                                     │
│                                                     │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### 2.2 Barra de HP

| Prop | Valor |
|------|-------|
| Posición | `(8, 8)` (esquina sup izq) |
| Icono corazón | 10×10 px a `(8, 8)` |
| Barra | 80×8 px a `(22, 9)` |
| Color barra llena | `#ff4b6e` (rojo) |
| Color barra fondo | `#2f2f44` (oscuro) |
| Borde | 1px `#ecece4` |
| Texto numérico | `70/100` a la derecha de la barra, bitmap font, color `#ffffff` |
| Animación al perder HP | La barra baja con tween de 200ms (no snap) |
| Animación al ganar HP | Igual, 200ms tween. (MVP no tiene curación, pero queda definido.) |
| Flash al recibir daño | Borde de la barra parpadea `#fff14b` 2 veces durante 300ms |

### 2.3 Número de oleada

| Prop | Valor |
|------|-------|
| Posición | Esquina sup der, padding `(8, 8)` |
| Texto | `WAVE 7` (bitmap font) |
| Color | `#ffffff` |
| Font size | equivalente a ~10px de altura |
| Actualización | Al recibir evento `wave-started` |
| Efecto al cambiar | Escala pulse 1.0 → 1.3 → 1.0 en 300ms, una sola vez |

### 2.4 Contador de kills

| Prop | Valor |
|------|-------|
| Posición | Debajo del número de oleada, `(derecha, 22)` |
| Texto | `KILLS 42` (bitmap font) |
| Color | `#b8b8c8` (gris claro, menos prominente que WAVE) |
| Actualización | Al recibir `enemy-killed`, suma 1 al contador |
| Efecto al incrementar | Flash color blanco 100ms, sin escala (menos ruidoso que el WAVE) |

## 3. Título

Escena: `TitleScene`.

Elementos mínimos:
- Fondo negro con una copia del escenario de gameplay sin enemigos ni player, con parallax sutil scrolleando hacia la izquierda (efecto "el mundo sigue").
- Título "ODAEMUP" en bitmap font grande, centrado, color `#fff14b`, con outline negro.
- Subtítulo "BEAT 'EM UP · ENDLESS" en font más chico, color `#b8b8c8`.
- Prompt "PRESS START" parpadeando (alpha 1 → 0.3 → 1 cada 800ms) en la parte inferior.
- Versión de build en esquina inf der, `v0.1.0-mvp`, color `#4a4a66`.

Input:
- Cualquier tecla (`any key`) o click inicia el juego → transición a `GameScene`.

Transición:
- Fade to black 400ms, luego fade in `GameScene` 400ms.

## 4. Pausa

Se activa con `P` o `Esc` durante `GameScene`.

Comportamiento:
- `scene.physics.pause()` + pausa de timers (`scene.time.paused = true`) + pausa de tweens.
- Overlay: rectángulo negro `#000000` con alpha 0.6 sobre todo el viewport.
- Texto "PAUSED" centrado, font grande, color `#ffffff`.
- Subtítulo "PRESS P TO RESUME" debajo, color `#b8b8c8`, parpadeante.

Al despausar:
- Fade out del overlay en 200ms.
- Reanudar physics, timers, tweens.

No hay menú de opciones en pausa en MVP.

## 5. Game Over

Escena: `GameOverScene`.

Se entra al recibir evento `player-died` desde `GameScene`, con fade-to-black de 600ms.

### 5.1 Layout

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│                                                     │
│                  GAME OVER                          │ ← rojo grande
│                                                     │
│              Reached WAVE 12                        │ ← blanco medio
│              42 kills                               │ ← gris
│                                                     │
│         [R] Retry         [T] Title                 │ ← prompts
│                                                     │
└─────────────────────────────────────────────────────┘
```

### 5.2 Elementos

| Elemento | Texto | Color | Tamaño |
|----------|-------|-------|--------|
| Título | `GAME OVER` | `#ff4b6e` | Grande |
| Wave alcanzada | `Reached WAVE <N>` | `#ffffff` | Medio |
| Kills totales | `<K> kills` | `#b8b8c8` | Medio |
| Prompt retry | `[R] Retry` | `#fff14b` | Normal |
| Prompt title | `[T] Title` | `#fff14b` | Normal |

### 5.3 Input
- `R` → reinicia `GameScene` desde cero (wave 1, HP full).
- `T` → vuelve a `TitleScene`.
- `Enter` → equivalente a `R` (default rápido).

### 5.4 Persistencia
MVP no guarda high score. Cada sesión empieza en cero. (Nota para post-MVP: localStorage con best wave.)

## 6. Transiciones entre escenas

| De → A | Trigger | Efecto |
|--------|---------|--------|
| Title → Game | Any key | Fade out 400ms → Fade in 400ms |
| Game → GameOver | `player-died` | Fade to black 600ms (con screen shake final 300ms durante el fade) |
| GameOver → Game | `R` / `Enter` | Fade out 300ms → Fade in 300ms |
| GameOver → Title | `T` | Fade out 300ms → Fade in 300ms |
| Game → Pause | `P` / `Esc` | Overlay tween 200ms |
| Pause → Game | `P` / `Esc` | Overlay tween 200ms |

## 7. Font bitmap

- Usar una bitmap font monoespaciada estilo arcade. En placeholders podemos usar `scene.add.text` con font del sistema (ej: `'monospace', 10px`), pero para Fase B se reemplaza por un `.xml` + `.png` de bitmap font real.
- Fuente sugerida para Fase B: **Press Start 2P** o una custom pixel art.
- Archivos: `/assets/ui/font.png` + `/assets/ui/font.xml`.

## 8. Paleta de UI (subset de spec 05 §4)

```
#ffffff   texto principal
#b8b8c8   texto secundario
#fff14b   acentos / prompts / títulos
#ff4b6e   HP / peligro / game over
#2f2f44   fondos de UI
#ecece4   bordes
```

Cualquier color nuevo necesita pedir permiso y agregarse a la paleta global.

## 9. Archivos

- `src/scenes/TitleScene.js`
- `src/scenes/GameOverScene.js`
- `src/ui/HUD.js` (componente usado dentro de `GameScene`, gestiona HP bar, wave, kills)
- `src/ui/PauseOverlay.js` (overlay usado en `GameScene`)

## 10. Integración con event bus

HUD escucha:
- `player-took-damage` → actualiza barra HP con tween.
- `wave-started` → actualiza número de oleada + pulse.
- `enemy-killed` → incrementa kills + flash.

PauseOverlay escucha:
- Input `P`/`Esc` globales en `GameScene`.

## 11. Criterios de aceptación
- [ ] HUD muestra HP (icono + barra + número), WAVE N, KILLS K.
- [ ] Barra de HP tween 200ms al cambiar.
- [ ] Número de oleada hace pulse en cada `wave-started`.
- [ ] Pausa funciona con P y Esc; congela physics, timers y tweens.
- [ ] Game Over muestra wave alcanzada y kills.
- [ ] Retry reinicia gameplay sin recargar la página.
- [ ] Title hace fade correcto al empezar.
- [ ] UI nunca scrollea con la cámara.
- [ ] UI no recibe post-FX (bloom/CA/DOF) — se ve nítida.
- [ ] Todos los colores de UI pertenecen a la paleta §8.

## 12. Fuera de alcance (MVP)
- High score persistente (localStorage).
- Menú de opciones (volumen, controles).
- Leaderboard online.
- Selección de personaje / dificultad.
- Tutorial interactivo.
- Subtítulos / accesibilidad.
- Animaciones elaboradas de transición (wipes, splits).
- Portrait del personaje en el HUD.
- Indicador de dirección del próximo enemigo off-screen.
- Texto flotante de daño numérico.
- Barra de "super" / especial.
