# OdaEmUp — Spec 05: Gráficos (Fake HD-2D)

## 1. Dirección visual
Estética **pixel art HD chunky** (estilo Dead Cells / Blasphemous) sobre Phaser 3 (2D puro). Los sprites son texturas HD con pixels grandes como decisión artística, no como constraint técnico de resolución. Lo que buscamos: **silueta pixel art legible + mundo con profundidad + luz atmosférica + post-FX cinematográfico**.

Tres pilares visuales:
1. **Profundidad falseada**: suelo en perspectiva (peso principal) + 2 capas de parallax (far + near) + escala por Y.
2. **Luz y sombra**: luz 2D direccional + sombra bajo cada entidad + outline suave.
3. **Post-procesado**: bloom + chromatic aberration + DOF leve en lejos.

## 2. Estrategia en tres fases

### Fase A — Gameplay plano con placeholders
- Rectángulos de colores, sin post-FX, sin luz 2D, sin parallax.
- Objetivo: validar gameplay (movimiento, ataque, oleadas, game over) a máxima velocidad de iteración.

### Fase B — Arte pixel generado por IA
- Reemplazo 1:1 de placeholders por spritesheets y tiles.
- Normal maps para los sheets del Player (ver §7).
- Sin post-FX todavía (activarlos aquí oculta problemas de arte).

### Fase C — HD-2D pass
- Activar parallax de 2 capas (far + near).
- Activar pipeline `Light2D` + luz direccional.
- Activar post-FX (bloom → CA → DOF, en ese orden).
- Aplicar suelo con perspectiva trapezoidal.
- Ajustar escala-por-Y en entidades.

**Regla:** cada fase debe dejar el juego jugable. No mezclar fases.

## 3. Resolución y display
| Parámetro | Valor |
|-----------|-------|
| Canvas lógico | **1280×720 px** (nativo, sin zoom) |
| Escala | `Phaser.Scale.FIT` + `autoCenter: Phaser.Scale.CENTER_BOTH` |
| `pixelArt` | `true` |
| `roundPixels` | `true` |
| Frame base del Player | 256×256 px |
| Profundidad de color | RGBA8 (Phaser default) |
| Renderer | **WebGL obligatorio** (necesario para Light2D y post-FX) |

El canvas se escala proporcional al viewport del navegador; no hay zoom entero porque la textura ya viene HD.

## 4. Paleta

**Regla:** paleta libre por sheet, cohesiva a ojo, exportada **RGBA con alpha** directamente desde el pipeline 3D→sprite. No hay paleta indexada global, no hay tope de N colores. La coherencia visual la garantiza la iluminación y el tono de render, no una LUT compartida.

Los únicos colores que viven como **constantes del proyecto** son los de UI / feedback de gameplay. Se definen en `src/config/graphics.js`:

```js
// Feedback de daño / estados (tints en runtime sobre sprites del Player)
export const TINT_HURT         = 0xff0000  // flash rojo al recibir daño
export const TINT_TANK_WINDUP  = 0xfff14b  // tell amarillo del Tank durante windup
export const TINT_I_FRAMES     = 0xffffff  // blink blanco durante i-frames

// Tints de reskin (Runner/Tank reusan texturas del Player)
export const TINT_RUNNER       = 0xe04b3a
export const TINT_TANK         = 0x4fa84f
```

Cualquier otro color vive dentro de los PNGs de arte. No se enumeran acá.

## 5. Capas de render (orden depth, de atrás a adelante)

| # | Layer | Qué va | Parallax | Post-FX específico |
|---|-------|--------|----------|--------------------|
| 0 | `far` | Cielo + skyline lejano (gradiente, montañas, edificios distantes) — todo en una imagen | ×0.2 | DOF (blur medio) |
| 1 | `near` | Edificios cercanos, postes, señales, detalles de calle | ×0.6 | DOF (blur suave) |
| 2 | `ground` | Suelo con perspectiva falseada | ×1.0 | — |
| 3 | `entities` | Player + enemigos + hitboxes | ×1.0 (depth = y) | Iluminación 2D |
| 4 | `fx` | Partículas, impactos, polvo | ×1.0 | Bloom prioritario |
| 5 | `ui` | HUD, texto, game over | fijo | Sin post-FX |

La capa `ui` vive en una **cámara separada** (`scene.cameras.add(...)`) que no recibe ni parallax ni post-FX.

**Nota:** el "cielo" va pintado dentro de `bg_far` (la parte superior de la imagen). Así mantenemos 2 texturas de fondo únicas.

## 6. Suelo con perspectiva falseada

No hay 3D real. Implementación sugerida:
- El suelo se dibuja con `Phaser.GameObjects.Mesh` deformando un quad tileado en trapezoide: ancho arriba < ancho abajo.
- Alternativa más simple (Fase C inicial): dibujar el suelo por **filas horizontales**, donde cada fila tiene un scale X creciente de lejos a cerca. Crea la ilusión de zoom in.
- Líneas de guía (baldosas, marcas) van **pintadas en la textura del suelo** siguiendo la perspectiva, no calculadas en runtime.

**Zona caminable (coordenadas canvas 1280×720):**
- `yMin = 440` (línea de horizonte del suelo)
- `yMax = 700` (borde inferior útil, antes del HUD)
- Altura caminable en Z ≈ 260 px

**Arena:**
- Ancho 1280 px.
- Padding lateral 64 px (el player no puede salirse de `[64, 1216]` en X dentro de un segmento).

**Escala-por-Y de entidades:**
- En `yMin` el sprite se renderiza a scale `0.85`.
- En `yMax` el sprite se renderiza a scale `1.0`.
- Interpolación lineal. Fórmula: `scale = 0.85 + (y - yMin) / (yMax - yMin) * 0.15`.
- Esto hace que al caminar "arriba" (alejarse) el personaje se vea más chico → refuerza la perspectiva.

## 7. Iluminación 2D

- Activar `scene.lights.enable()`.
- Color ambiente: `0x4a4a66` (neutro medio).
- Una **luz direccional** simulada con un `PointLight` muy lejano + amplio radio (ej: desde arriba-izquierda, color cálido tipo "atardecer urbano").
- Cada sprite de entidad con normal map usa pipeline `Light2D`.

**Normal maps (qué sheets los tienen):**
- `player_idle_n.png`
- `player_walk_n.png`
- `player_attack_n.png`

`player_death` **no** tiene normal map: usa pipeline estándar (fallback sin luz dinámica). Runner y Tank reusan las texturas del Player, por lo que heredan automáticamente los normals de `idle/walk/attack`.

**Generación:** los normal maps vienen del mismo pipeline 3D→sprite que el diffuse (render de normal pass), o generados con herramientas tipo SpriteIlluminator. Convención RGB-to-XYZ estándar. Dimensiones y layout de frames idénticos al diffuse.

## 8. Sombra y outline por sprite

**Sombra proyectada:**
- Un `Ellipse` negro con alpha ~0.4 dibujado en la capa `ground`, posicionado en los pies del sprite (`x = sprite.x`, `y = sprite.y + sprite.body.height * 0.45`).
- **Desacoplada del ancho del PNG** (los sheets son 256×256 con mucho aire transparente). Se dimensiona con el cuerpo físico, no con `displayWidth`:
  - `shadowWidth = actor.body.width * 0.8`
  - `shadowHeight = actor.body.width * 0.2`
  - Con `actor.body.width ≈ 48`, eso da una sombra ~38×10 px.
- La sombra **no se escala por Y** (o escala muy poco), para no romper la ilusión.

**Outline:**
- Opción 1 (preferida, barata): **pre-bakeado en el arte**. El pipeline 3D→sprite genera el outline sutil al renderizar.
- Opción 2 (runtime): `sprite.postFX.addGlow(color, outerStrength, innerStrength)` con outerStrength bajito. Más caro en GPU, usar solo en entidades clave o para resaltar el Player.

**Feedback de daño (sin sheet `hurt`):**
- `setTintFill(0xff0000)` intermitente durante i-frames (600 ms).
- Hitstop 100 ms (pausa de animación/física).
- Knockback de 20 px en el vector opuesto al atacante.
- Al finalizar i-frames, `clearTint()`.

## 9. Post-processing pipeline

Aplicado a la cámara principal (no a la UI). Orden de aplicación, re-tuneado para baseline 256×256:

1. **Bloom**
   - `camera.postFX.addBloom(color, offsetX, offsetY, blurStrength, strength, steps)`.
   - Settings: `color=0xffffff, blurStrength=0.4, strength=0.25, steps=6`.
   - Objetivo: resaltar highlights sin lavar la escena.

2. **Chromatic Aberration** (custom shader)
   - Post-pipeline GLSL que samplea R/G/B con offsets mínimos en los bordes.
   - Offset objetivo: **0.15–0.4 px**. Si se nota a primera vista, está demasiado fuerte.
   - Archivo: `src/shaders/chromaticAberration.js`.

3. **DOF leve**
   - MVP: blur gaussiano pre-composición sobre las capas `far` y `near`.
   - Radio: `far` = **3.5 px**, `near` = **1.2 px**, `ground`/`entities`/`fx` = 0.
   - Shader DOF real con depth buffer → fuera de MVP (Phaser no lo expone).

**Budget de performance:** objetivo 60 fps en laptop modesto (Intel UHD). Si la suma de FX tira por debajo, orden de desactivación: DOF → CA → Bloom → parallax off.

## 10. Convención de nombres y carpetas

Layout plano en `assets/` (sin subcarpetas `sprites/player/` ni `enemies/`):

```
/assets
  player_idle.png           (spritesheet diffuse, 1536×1536, grid 6×6)
  player_idle_n.png         (normal map)
  player_walk.png
  player_walk_n.png
  player_attack.png
  player_attack_n.png
  player_death.png          (sin normal map)

  bg_far.png                (layer 0: cielo + skyline lejano)
  bg_near.png               (layer 1: edificios y detalles cercanos)
  ground.png                (layer 2: suelo texturizado en perspectiva)

  hit_spark.png             (FX: partículas de golpe)
  dust.png                  (FX: polvo de caminata)

  hud_heart.png             (UI: icono HP)
  arrow_next.png            (UI: flecha de próxima zona)

  /sfx
    hit.wav  swing.wav  player_hurt.wav  enemy_death.wav
```

Normas:
- `snake_case`, sufijo `_n` para normal maps.
- Spritesheets del Player: **grid 6×6 de frames 256×256** (sheet total 1536×1536 PNG RGBA, 35 frames útiles, celda 36 vacía).

## 11. Tabla maestra de assets

Runner y Tank **no tienen assets propios**: reusan los sheets del Player vía `setTint` + `setScale`.
- **Runner**: `setTint(0xe04b3a)` + `setScale(0.9)` sobre el scale-por-Y base.
- **Tank**: `setTint(0x4fa84f)` + `setScale(1.15)`. Durante el windup de ataque (450 ms), `setTint(0xfff14b)` como tell visual.

### 11.1 Player (base de las tres entidades)
| Asset | Sheet dim | Frame dim | Frames | Grid | Loop | Normal map | Placeholder Fase A |
|-------|-----------|-----------|--------|------|------|-----------|---------------------|
| `player_idle` | 1536×1536 | 256×256 | 35 | 6×6 (cell 36 vacía) | sí | Sí | Rect azul |
| `player_walk` | 1536×1536 | 256×256 | 35 | 6×6 (cell 36 vacía) | sí | Sí | Rect azul |
| `player_attack` | 1536×1536 | 256×256 | 35 | 6×6 (cell 36 vacía) | no | Sí | Rect azul + flash |
| `player_death` | 1536×1536 | 256×256 | 35 | 6×6 (cell 36 vacía) | no | No | Rect cayendo |

### 11.2 Fondo / escenario
| Asset | Dim | Tileable | Parallax | Normal map |
|-------|-----|----------|----------|------------|
| `bg_far` | 1280×460 (cielo + skyline, cubre `y = 0..460`) | X | ×0.2 | No |
| `bg_near` | 1280×300 (edificios cercanos, alpha arriba, cubre `y ≈ 140..440`) | X | ×0.5 | Opcional |
| `ground` | 1280×280 (piso caminable + ground strip, cubre `y = 440..720`) | X | ×1.0 | Opcional |

### 11.3 FX
| Asset | Dim | Frames | Uso |
|-------|-----|--------|-----|
| `hit_spark` | 96×96 | 4 | Partícula al conectar golpe |
| `dust` | 64×64 | 3 | Polvo bajo los pies al caminar |

### 11.4 UI
| Asset | Dim | Frames | Uso |
|-------|-----|--------|-----|
| `hud_heart` | 28×28 | 1 | Icono HP (junto a la barra HP 180×24, ver spec 07 §3) |
| `arrow_next` | 64×64 | 1 | Indicador de próxima zona (opacity tween en spec 04) |

### 11.5 Shadows (generadas en código)
No son assets. Se crean con `scene.add.ellipse(x, y, w, h, 0x000000, 0.4)` y se mueven con la entidad (dimensiones en §8).

## 12. Placeholders — implementación (Fase A)

Módulo `src/utils/placeholders.js` con helper:
```js
makePlaceholderTexture(scene, key, width, height, color)
```
Genera un `CanvasTexture` de tamaño exacto y color sólido, registrado bajo `key`. Todo el código del juego carga por key (`this.add.sprite(x, y, 'player_idle')`), independiente de si es placeholder o PNG final.

**En Fase A no se activa:** Light2D, post-FX, parallax, perspectiva. Todo plano.

## 13. Pipeline IA (Fase B)

Los sheets vienen de un pipeline **3D → sprite 2D**: se modela/rigea un personaje 3D, se renderiza con pixelación forzada (shader de downsample + quantización) y se exporta a frames. El resultado es pixel art HD "crujiente" con consistencia volumétrica — estilo Dead Cells / Blasphemous.

Prompt base para sheets de personaje (cuando se usa IA generativa en vez de pipeline 3D):
```
HD chunky pixel art character sprite sheet, Dead Cells / Blasphemous style,
rendered as 3D-to-sprite (pixelated downsample from a 3D model).
Entity: <entity description>.
Layout: 6x6 grid, 35 frames (cell 36 empty), each frame 256x256 px,
total sheet 1536x1536 px, PNG RGBA with transparent background.
State: <idle | walk | attack | death>.
Free cohesive palette, exported RGBA with alpha (no indexed palette).
Readable silhouette, subtle baked outline, no anti-aliasing on edges,
chunky pixels as artistic choice.
```

Para normal maps:
```
Generate a normal map for the attached sprite sheet.
Preserve the exact same dimensions (1536x1536) and 6x6 frame layout.
Use the standard RGB-to-XYZ normal convention.
Only for: player_idle, player_walk, player_attack.
```

Validación por asset:
1. Abrir en editor, confirmar grid 6×6 y que la celda 36 esté vacía.
2. Importar al juego, verificar framerate de la animación.
3. Probar iluminación en 2 ángulos extremos (luz izquierda vs derecha).
4. Verificar que el reskin con `TINT_RUNNER` y `TINT_TANK` preserve legibilidad.

Orden: player_idle → player_walk → player_attack → player_death → ground → bg_far → bg_near → fx → UI.

## 14. Animaciones Phaser

Definidas una vez en `GameScene.create()`. Las mismas animaciones se usan para Player, Runner y Tank (reskin por tint).

| Key | Sheet | Frames | fps | Duración | Loop |
|-----|-------|--------|-----|----------|------|
| `player-idle` | `player_idle` | 0–34 | 12 | 2.92 s | sí |
| `player-walk` | `player_walk` | 0–34 | 24 | 1.46 s | sí |
| `player-attack` | `player_attack` | 0–34 | 60 | 582 ms | no |
| `player-death` | `player_death` | 0–34 | 24 | 1.46 s | no |

**Subranges del attack** (frames dentro de `player-attack`):
- **Windup**: frames 0–9 → 166 ms. No aplica daño.
- **Active**: frames 10–17 → 133 ms. Hitbox activa.
- **Recovery**: frames 18–34 → 283 ms. Locked, sin daño.

**Reuso con timeScale:**
- Player: `sprite.anims.timeScale = 1.4` sobre `player-attack` → attack total ≈ 416 ms (tuneado post-G3 para agilizar el combate). Los delays del hitbox también se escalan 1.4× en runtime.
- Runner: `sprite.anims.timeScale = 1.27` sobre `player-attack` → attack total ≈ 460 ms.
- Tank: `sprite.anims.timeScale = 0.60` sobre `player-attack` → attack total ≈ 970 ms (con tell amarillo durante los primeros 450 ms).

Definición en código:
```js
scene.anims.create({
  key: 'player-attack',
  frames: scene.anims.generateFrameNumbers('player_attack', { start: 0, end: 34 }),
  frameRate: 60,
  repeat: 0,
})
```

## 15. Criterios de aceptación y budget

- [ ] Fase A: gameplay completo con solo rects, 60 fps estables.
- [ ] Fase B: placeholders reemplazados por los 4 sheets del Player + tiles + FX + UI, juego idéntico en lógica, fps ≥ 60.
- [ ] Fase C: 2 capas parallax + suelo perspectiva + luz 2D + bloom + CA + DOF activos, fps ≥ 60 en laptop target.
- [ ] Canvas lógico 1280×720, `Phaser.Scale.FIT`, sin letterbox perceptible en 16:9.
- [ ] Runner y Tank se ven distintos al Player por tint+scale, sin texturas propias.
- [ ] Cada entidad tiene sombra elíptica basada en `body.width`, no en `displayWidth`.
- [ ] Escala-por-Y funciona: personaje en `yMin` es ~15% más chico que en `yMax`.
- [ ] Post-FX respeta el orden Bloom → CA → DOF y se puede desactivar vía flag global (debug).
- [ ] Feedback de daño usa `setTintFill(TINT_HURT)` + hitstop 100 ms + knockback 20 px durante i-frames 600 ms, sin sheet `hurt`.
- [ ] Tank muestra `setTint(TINT_TANK_WINDUP)` durante los 450 ms iniciales del ataque.

**Budget de texturas (Fase B completa):**
- 4 sheets Player diffuse @ 1536×1536 RGBA ≈ 36 MB en memoria GPU descomprimida.
- 3 normal maps @ 1536×1536 RGBA ≈ 27 MB.
- Fondos + FX + UI ≈ 5 MB.
- **Total estimado ≈ 68 MB VRAM.** Aceptable para laptops modernos; monitorear en Intel UHD.

## 16. Fuera de alcance
- DOF "real" basado en depth buffer (Phaser no lo expone).
- Luces dinámicas múltiples (solo 1 direccional + ambiente en MVP).
- Shaders de CRT / scanlines (opcional post-MVP como toggle).
- Reflejos en el suelo (posible con render a textura; fuera de MVP).
- Partículas volumétricas (niebla, humo denso).
- Sheets propios para Runner y Tank (MVP reusa Player con tint+scale).
- Sheet `hurt` dedicado (el feedback de daño se resuelve con tint runtime).
