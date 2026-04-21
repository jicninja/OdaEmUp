# OdaEmUp — Plan Milestone 5: Fase C (HD-2D pass)

## 1. Objetivo
Transformar el look plano de M4 en una estética fake HD-2D tipo Octopath Traveler aplicando sobre el juego ya funcional tres capas visuales: profundidad (parallax 2 layers + suelo trapezoidal + escala-por-Y), luz 2D (Light2D con ambiente + luz direccional cálida + normal maps por entidad con fallback seguro) y post-FX (Bloom + Chromatic Aberration custom + DOF leve por capa). El gameplay NO cambia: toda la intervención es visual, se monta detrás de un toggle de debug (`registry.hdPass`) para comparar on/off y desactivable progresivamente si el framerate cae.

## 2. Alcance

### Incluido
- `src/world/Parallax.js` completo con `setScrollFactor` (far 0.2, near 0.6, ground 1.0, entities 1.0, UI en cámara separada).
- `src/world/Ground.js` con perspectiva trapezoidal (filas con `scaleX` creciente; Mesh queda como alternativa documentada).
- Escala-por-Y en `Player`, `Runner` y `Tank`: `scale = 0.85 + (y - yMin)/(yMax - yMin) * 0.15`.
- Sombra ellipse por entidad (alpha 0.4, no escala con Y) bajo los pies.
- Light2D: `scene.lights.enable()`, ambiente `0x4a4a66`, 1 PointLight direccional `0xffd9a8` desde arriba-izquierda, pipeline `Light2D` en entidades con fallback si falta normal map.
- Generación e integración de normal maps `_n.png` para: `player_idle/walk/attack`, `runner_idle/walk/attack`, `tank_idle/walk/attack` (9 spritesheets; hurt/death quedan sin normal).
- Post-FX en `cameras.main` (no UI): Bloom → Chromatic Aberration (custom pipeline `src/shaders/chromaticAberration.js`) → DOF leve (blur por capa: far 1.5px, near 0.6px).
- Flag global `registry.hdPass` + toggle `F1` y query param `?debug=1` para desactivar todo M5 y volver al look M4.
- Budget 60fps: orden documentado de desactivación DOF → CA → Bloom → parallax off.

### No incluido (fuera de MVP)
- CRT / scanlines shader.
- Múltiples luces dinámicas (solo 1 direccional + ambiente).
- Reflejos en el suelo.
- Partículas volumétricas (humo, niebla densa).
- DOF "real" basado en depth buffer.
- Shader de ondulación de calor u otros efectos atmosféricos.
- Mesh 3D real para el suelo (queda como posible upgrade post-MVP si la opción de filas no convence).
- Normal maps para estados `hurt` / `death` (usan pipeline estándar).
- Outline runtime genérico (el outline ya va pre-bakeado en el arte de M4; glow puntual queda opcional).

## 3. Pre-requisitos
- M1, M2, M3, M4 completados.
- Juego playable con arte pixel + SFX reales (M4) y bitmap font.
- Specs leídos: `specs/04-world-scroll.md` §4 (Parallax), §5 (Ground tilesprite), §6 (Cámaras); `specs/05-graphics.md` §1 (Pilares), §5 (Capas render), §6 (Perspectiva + escala-por-Y), §7 (Iluminación 2D + normal maps), §8 (Sombra + outline), §9 (Post-processing pipeline); `specs/08-project-structure.md` §3 (incluye carpeta `src/shaders/`).
- Renderer WebGL confirmado en `src/config/game.js` (`type: Phaser.WEBGL`, spec 00).
- `cameras.main` y `uiCam` ya separadas desde M2/M4 (spec 04 §6.2).

## 4. Tareas

### Tarea 5.1 — Flag global `hdPass` + toggle de debug F1/URL
- **Spec(s):** 05 §9 (budget performance), 05 §15 (criterio de desactivación).
- **Archivos:**
  - `src/scenes/GameScene.js`
  - `src/config/graphics.js` (constantes HD-2D)
- **Descripción:** Antes de tocar visuales, montar el interruptor maestro para poder comparar M4 vs M5 y desactivar en caso de caída de fps. Todas las features de M5 leerán `scene.registry.get('hdPass')` y se montarán condicionalmente.
- **Sub-pasos:**
  1. Crear `src/config/graphics.js` exportando `HD2D_DEFAULTS` (ambientColor, dirLightColor, bloom settings, caRange, dofRadii, parallaxFactors).
  2. En `GameScene.create()`, leer query param `?debug=1` (si presente → `hdPass=false` por default, útil para comparar M4).
  3. Registrar `scene.registry.set('hdPass', true)` por defecto.
  4. Agregar listener de tecla `F1` que togglea `hdPass` y emite evento `hd-pass-toggled` en el bus (agregar `HD_PASS_TOGGLED` en `utils/eventBus.js`).
  5. Stub de función `applyHdPass(on)` en `GameScene` que por ahora solo `console.log('hdPass', on)`.
- **Done cuando:**
  - [ ] F1 togglea el flag y loguea true/false sin crashear.
  - [ ] `?debug=1` en la URL arranca con `hdPass=false`.
  - [ ] El juego sigue idéntico a M4 (aún no hay visuales M5).
- **Commit sugerido:** `feat(m5): toggle hd-pass flag + F1 debug`.

### Tarea 5.2 — Capas lógicas y setup de `Parallax.js`
- **Spec(s):** 04 §4, 05 §5.
- **Archivos:**
  - `src/world/Parallax.js`
  - `src/scenes/GameScene.js`
- **Descripción:** Crear el esqueleto de capas (far, near, ground, entities, fx, ui) como `Phaser.GameObjects.Layer` o `Container` + `TileSprite` para `bg_far` y `bg_near` con `setScrollFactor(0.2)` y `setScrollFactor(0.6)` respectivamente. Mantener las capas aunque `hdPass=false` (no duelen).
- **Sub-pasos:**
  1. Construir en `Parallax.js` función `createParallax(scene)` que devuelva `{ farLayer, nearLayer }` con TileSprites de ancho `viewportW * 3` posicionados en `(0, 0)` para far y `(0, yMin - nearHeight)` para near.
  2. Aplicar `setScrollFactor(0.2)` a far y `setScrollFactor(0.6)` a near.
  3. En `GameScene.create()`, llamar a `createParallax` ANTES de `Ground` y entidades para respetar el orden de depth.
  4. Asegurar que `uiCam.ignore([farLayer, nearLayer])` (spec 04 §6.2).
  5. Asegurar que `mainCam.ignore(uiLayer)` sigue vigente.
- **Done cuando:**
  - [ ] Al avanzar entre arenas (transición de 1200ms), `bg_far` se desplaza claramente menos que `bg_near`, y `bg_near` menos que el suelo.
  - [ ] UI no se mueve.
  - [ ] No hay flicker ni discontinuidades entre tiles.
- **Test manual:** forzar una transición de arena y observar los tres ritmos distintos.
- **Commit sugerido:** `feat(m5): parallax 2-layer con scrollFactor`.

### Tarea 5.3 — Suelo con perspectiva trapezoidal en `Ground.js`
- **Spec(s):** 04 §5, 05 §6.
- **Archivos:**
  - `src/world/Ground.js`
- **Descripción:** Reemplazar el TileSprite plano por filas horizontales (opción 2 del spec, más simple para Fase C inicial). Cada fila es una instancia de `TileSprite` recortada (altura 8-12px) con `scaleX` creciente desde el horizonte (`yMin=170`) hasta el baseline (`yMax=250`). El ancho de cada fila converge hacia el horizonte: `scaleX_top = 0.75`, `scaleX_bottom = 1.0`, interpolación lineal.
- **Sub-pasos:**
  1. Crear `buildGround(scene)` que genere N filas (sugerido N=10, altura de fila = 8px).
  2. Para cada fila i (0 arriba), calcular `t = i / (N-1)`, `scaleX = 0.75 + t * 0.25`, `y = yMin + i * 8`.
  3. Cada fila es un `TileSprite` con textura `ground` y su `tilePositionX` se sincroniza con `cameras.main.scrollX`.
  4. Exponer `groundLayer` (Container) para que otras capas lo ignoren/referencien.
  5. Documentar en comment al tope del archivo: "opción Mesh alternativa — post-MVP".
  6. Si `hdPass=false`, fallback a TileSprite plano original (una sola fila).
- **Done cuando:**
  - [ ] El suelo tiene perspectiva trapezoidal visible (ancho arriba < ancho abajo, líneas convergen al horizonte).
  - [ ] Scroll horizontal mantiene continuidad (sin saltos).
  - [ ] Con `hdPass=false`, el suelo vuelve al look plano M4.
- **Test manual:** activar/desactivar F1 y comparar.
- **Commit sugerido:** `feat(m5): ground con filas en perspectiva trapezoidal`.

### Tarea 5.4 — Escala-por-Y en entidades (Player, Runner, Tank)
- **Spec(s):** 05 §6 (fórmula exacta).
- **Archivos:**
  - `src/entities/Player.js`
  - `src/entities/Runner.js`
  - `src/entities/Tank.js`
  - `src/config/graphics.js` (constantes `Y_MIN=170`, `Y_MAX=250`, `SCALE_MIN=0.85`, `SCALE_MAX=1.00`)
- **Descripción:** En el `update()` de cada entidad, tras aplicar movimiento, computar `scale = 0.85 + (this.y - yMin)/(yMax - yMin) * 0.15` y aplicar `sprite.setScale(scale)`. Respetar flag `hdPass`: si off, forzar scale 1.0.
- **Sub-pasos:**
  1. Extraer helper `applyScaleByY(entity, yMin, yMax)` en `src/utils/depth.js` (ya existente) o crear si falta.
  2. Llamar el helper en `Player.update`, `Runner.update`, `Tank.update`.
  3. Asegurar que el `depth = y` sigue aplicándose (no romper el orden de render).
  4. La escala-por-Y NO afecta el `body` de arcade physics (mantener hitbox en coordenadas lógicas). Documentar con comentario.
- **Done cuando:**
  - [ ] Caminar arriba del viewport muestra al personaje ~15% más chico que abajo.
  - [ ] Las hitboxes siguen conectando igual que en M4 (no romper combate).
  - [ ] Con `hdPass=false`, todo a scale 1.0.
- **Test manual:** caminar con el jugador de yMax a yMin y observar reducción; pelear un runner y ver que el golpe conecta.
- **Commit sugerido:** `feat(m5): escala-por-Y en entidades`.

### Tarea 5.5 — Sombra ellipse bajo cada entidad
- **Spec(s):** 05 §8 (sombra).
- **Archivos:**
  - `src/entities/Player.js`
  - `src/entities/Enemy.js` (clase base)
- **Descripción:** Cada entidad crea en su constructor una `scene.add.ellipse(x, y, w, h, 0x000000, 0.4)`, la agrega al `groundLayer` (render por debajo de entities), y la sigue en `update()` anclada a los pies. La sombra NO aplica escala-por-Y (o escala muy sutil, ×0.95 a ×1.0).
- **Sub-pasos:**
  1. En constructor: `this.shadow = scene.add.ellipse(this.x, this.y + this.displayHeight * 0.45, this.displayWidth * 0.8, this.displayWidth * 0.25, 0x000000, 0.4)`.
  2. Insertar `shadow` en `groundLayer` (o `setDepth(this.y - 1)` si se usa depth global).
  3. En `update()`: actualizar `shadow.x = this.x`, `shadow.y = this.y + this.displayHeight * 0.45`.
  4. En `destroy()`: `this.shadow.destroy()`.
  5. Si `hdPass=false`, setear `shadow.visible = false`.
- **Done cuando:**
  - [ ] Cada entidad (player, runners, tanks) tiene una sombra elíptica bajo los pies.
  - [ ] La sombra se mueve con la entidad sin "saltar".
  - [ ] Al morir un enemigo, su sombra se destruye también.
- **Test manual:** spawn de oleada, observar sombras. Matar enemigo, confirmar que no queda sombra huérfana.
- **Commit sugerido:** `feat(m5): sombra ellipse bajo cada entidad`.

### Tarea 5.6 — Light2D: ambiente + luz direccional
- **Spec(s):** 05 §7.
- **Archivos:**
  - `src/scenes/GameScene.js`
  - `src/config/graphics.js`
- **Descripción:** Encender el sistema de luces 2D de Phaser, configurar color ambiente neutro frío y añadir una luz tipo "sol" (PointLight con radio muy grande) desde arriba-izquierda con color cálido `0xffd9a8`. Aún SIN pipeline en sprites (eso en 5.7) — este paso solo levanta la infra.
- **Sub-pasos:**
  1. En `GameScene.create()` bajo `if (hdPass)`:
     - `this.lights.enable()`
     - `this.lights.setAmbientColor(0x4a4a66)`
     - `this.dirLight = this.lights.addLight(-200, -200, 2000, 0xffd9a8, 1.0)` (x/y fuera de pantalla arriba-izquierda, radio enorme para simular direccional).
  2. Guardar referencia en `this.dirLight` para poder apagarla/encenderla con F1.
  3. Listener de `hd-pass-toggled`: encender/apagar `this.lights.active = on`.
- **Done cuando:**
  - [ ] `this.lights` está activo con el ambiente seteado.
  - [ ] El juego sigue viéndose igual (aún no hay sprites con pipeline Light2D).
  - [ ] Sin errores en consola.
- **Test manual:** Inspeccionar `scene.lights` en consola; confirmar light count = 1 y active = true.
- **Commit sugerido:** `feat(m5): setup Light2D ambiente + direccional`.

### Tarea 5.7 — Generación de normal maps (player)
- **Spec(s):** 05 §7, 05 §13 (prompt IA).
- **Archivos (assets nuevos):**
  - `assets/sprites/player/player_idle_n.png`
  - `assets/sprites/player/player_walk_n.png`
  - `assets/sprites/player/player_attack_n.png`
- **Descripción:** Generar normal maps por IA para los 3 estados principales del player usando el prompt del spec §13. Preservar mismas dimensiones y layout de frames que el diffuse.
- **Sub-pasos:**
  1. Por cada spritesheet diffuse, correr prompt: "Generate a normal map for this pixel art sprite. Preserve the same dimensions and frame layout. Use standard RGB-to-XYZ normal convention."
  2. Verificar en editor de píxeles: resolución idéntica, frames alineados, colores dominantes en tono violeta/azul claro (normales "hacia la cámara").
  3. Guardar con sufijo `_n.png` en la carpeta del player.
  4. Agregar entradas al `src/config/assetManifest.js` bajo sección `normalMaps`: `{ key: 'player_idle_n', path: 'sprites/player/player_idle_n.png', frame: { w: 32, h: 48 } }` (3 entradas).
- **Done cuando:**
  - [ ] 3 archivos `_n.png` existen con dimensiones idénticas a sus diffuses.
  - [ ] Entradas agregadas al manifest.
- **Test manual:** abrir cada normal map en visor; confirmar que se ve el clásico tono morado/lila.
- **Commit sugerido:** `chore(m5): normal maps del player (idle/walk/attack)`.

### Tarea 5.8 — Generación de normal maps (enemies: runner + tank)
- **Spec(s):** 05 §7, 05 §13.
- **Archivos (assets nuevos):**
  - `assets/sprites/enemies/runner_idle_n.png`
  - `assets/sprites/enemies/runner_walk_n.png`
  - `assets/sprites/enemies/runner_attack_n.png`
  - `assets/sprites/enemies/tank_idle_n.png`
  - `assets/sprites/enemies/tank_walk_n.png`
  - `assets/sprites/enemies/tank_attack_n.png`
- **Descripción:** Igual que 5.7 pero para los 2 tipos de enemigos (6 archivos). Mantener convención y prompt.
- **Sub-pasos:**
  1. Para cada uno de los 6 diffuses, correr prompt idéntico al de 5.7.
  2. Validar dimensiones (runner 32×48, tank 40×56).
  3. Agregar 6 entradas al `assetManifest.js`.
- **Done cuando:**
  - [ ] 6 archivos `_n.png` generados y en su ruta.
  - [ ] Manifest actualizado.
- **Commit sugerido:** `chore(m5): normal maps de runner y tank`.

### Tarea 5.9 — Carga de normal maps en `PreloadScene` y pipeline Light2D con fallback
- **Spec(s):** 05 §7 (fallback), 08 §7.
- **Archivos:**
  - `src/scenes/PreloadScene.js`
  - `src/entities/Player.js`
  - `src/entities/Enemy.js` (base) / `Runner.js` / `Tank.js`
  - `src/utils/depth.js` (o nuevo `src/utils/lighting.js`)
- **Descripción:** Asociar cada diffuse con su normal map usando `this.textures.addSpriteSheet` + `setNormalMap` de Phaser (o `this.load.spritesheet(key, diffusePath, { normalMap: normalPath })` si la versión lo soporta). En cada entidad, aplicar `sprite.setPipeline('Light2D')` si el normal map está registrado; si no, fallback a pipeline estándar sin crashear.
- **Sub-pasos:**
  1. En `PreloadScene.preload()`, iterar `ASSET_MANIFEST.normalMaps` y cargar vía `this.load.spritesheet(key_n, path, frame)`.
  2. En `PreloadScene.create()`, asociar: `this.textures.get('player_idle').setDataEnabled(); this.textures.get('player_idle').dataSource.push(this.textures.get('player_idle_n'))` (o la API que aplique en Phaser 3.80+).
  3. Escribir helper `applyLightPipeline(sprite, diffuseKey)` en `utils/lighting.js`:
     ```
     if (scene.textures.exists(diffuseKey + '_n')) sprite.setPipeline('Light2D')
     // else: pipeline estándar, no crashea
     ```
  4. Invocar el helper desde el constructor de cada entidad.
  5. Respetar `hdPass`: si off, resetear pipeline (`sprite.resetPipeline()`).
- **Done cuando:**
  - [ ] Entidades con normal map muestran tinte cálido/frío según dónde estén respecto a la luz direccional.
  - [ ] Entidades sin normal map (si probamos borrar uno) NO crashean, solo quedan sin iluminación dinámica.
  - [ ] Con `hdPass=false` pipeline vuelve a estándar.
- **Test manual:** caminar en círculo y observar cómo el costado izquierdo se ve más cálido que el derecho. Quitar `player_idle_n` temporalmente y confirmar fallback limpio.
- **Commit sugerido:** `feat(m5): pipeline Light2D en entidades con fallback`.

### Tarea 5.10 — Bloom en `cameras.main`
- **Spec(s):** 05 §9 (paso 1).
- **Archivos:**
  - `src/scenes/GameScene.js`
- **Descripción:** Primer post-FX: Bloom de Phaser 3.60+ sobre `cameras.main`. NO sobre `uiCam`. Settings iniciales del spec: `color=0xffffff, offsetX=1, offsetY=1, blurStrength=1, strength=0.4, steps=4`. Iterar visualmente con Chrome preview hasta que los highlights destaquen sin lavar la escena.
- **Sub-pasos:**
  1. En `GameScene.create()` dentro del `if (hdPass)`, llamar `this.bloom = this.cameras.main.postFX.addBloom(0xffffff, 1, 1, 1, 0.4, 4)`.
  2. Confirmar que `uiCam` no tiene post-FX.
  3. Listener de `hd-pass-toggled`: al apagar, `this.cameras.main.postFX.remove(this.bloom)`; al encender, volver a agregar.
  4. Documentar valores finales en `config/graphics.js` (`BLOOM_CONFIG`).
- **Done cuando:**
  - [ ] Highlights (flash de ataque, partículas hit_spark) destacan notoriamente.
  - [ ] La escena general NO se ve lavada/lechosa.
  - [ ] UI se mantiene nítida sin bloom.
  - [ ] Toggle F1 muestra diferencia clara.
- **Test manual:** atacar enemigos; el flash blanco debe "glowear".
- **Commit sugerido:** `feat(m5): bloom en camara principal`.

### Tarea 5.11 — Chromatic Aberration custom pipeline
- **Spec(s):** 05 §9 (paso 2).
- **Archivos:**
  - `src/shaders/chromaticAberration.js` (nuevo)
  - `src/config/game.js` (registrar pipeline)
  - `src/scenes/GameScene.js`
- **Descripción:** Escribir un `PostFXPipeline` GLSL que samplee R, G, B con offsets mínimos (0.5-1.5 px) proporcionales a la distancia al centro del viewport (efecto más marcado en bordes). Registrar el pipeline en `Phaser.Game` config y aplicarlo a `cameras.main`.
- **Sub-pasos:**
  1. Crear `src/shaders/chromaticAberration.js` exportando clase que extiende `Phaser.Renderer.WebGL.Pipelines.PostFXPipeline`.
  2. Fragment shader (resumen):
     - `vec2 dir = uv - 0.5;`
     - `float amount = length(dir) * u_intensity;`
     - `r = texture(tex, uv - dir * amount).r;`
     - `g = texture(tex, uv).g;`
     - `b = texture(tex, uv + dir * amount).b;`
     - `gl_FragColor = vec4(r, g, b, 1.0);`
  3. `u_intensity` uniform, valor default 0.002 (≈1px a 480 ancho).
  4. En `src/config/game.js`, agregar `pipeline: { ChromaticAberration: ChromaticAberrationPipeline }` bajo `GAME_CONFIG`.
  5. En `GameScene.create()`: `this.cameras.main.setPostPipeline('ChromaticAberration')`.
  6. Listener `hd-pass-toggled`: `cameras.main.resetPostPipeline()` al apagar, reaplicar al encender.
  7. Validar en WebGL 1 (algunos frags necesitan `precision mediump float;`).
- **Done cuando:**
  - [ ] Bordes del viewport tienen separación RGB sutil (no llamativa).
  - [ ] Centro de la pantalla permanece limpio.
  - [ ] No hay errores de compilación de shader en consola.
  - [ ] UI no tiene CA (está en otra cámara).
  - [ ] Toggle F1 elimina el efecto.
- **Test manual:** mover la vista hacia bordes, observar halo RGB leve. Si se nota a primera vista, bajar `u_intensity` a 0.0012.
- **Commit sugerido:** `feat(m5): chromatic aberration custom pipeline`.

### Tarea 5.12 — DOF leve por capa (blur en far/near)
- **Spec(s):** 05 §9 (paso 3), 05 §5 (tabla capas).
- **Archivos:**
  - `src/world/Parallax.js`
  - `src/scenes/GameScene.js`
- **Descripción:** Aplicar blur gaussiano por capa (no global): `bg_far` radio 1.5px, `bg_near` radio 0.6px, resto 0. Usar `postFX.addBlur` de Phaser sobre cada TileSprite/Layer. Entidades y suelo permanecen nítidos.
- **Sub-pasos:**
  1. En `createParallax(scene)`, tras crear cada TileSprite:
     - `farLayer.postFX.addBlur(0, 1.5, 1.5, 1, 0xffffff, 4)` (revisar firma exacta de Phaser 3.80).
     - `nearLayer.postFX.addBlur(0, 0.6, 0.6, 1, 0xffffff, 2)`.
  2. Respetar `hdPass`: si off, `farLayer.postFX.clear()` y `nearLayer.postFX.clear()`.
  3. Validar que `ground`, `entities` y `fx` NO tengan blur.
- **Done cuando:**
  - [ ] Fondos lejanos se ven levemente suavizados/desenfocados.
  - [ ] Entidades y suelo se ven crujientes (pixel art limpio).
  - [ ] UI no tiene blur.
  - [ ] Toggle F1 vuelve todo a nítido.
- **Test manual:** comparar frame M4 vs M5: el skyline debería verse como si estuviera "a distancia", las entidades debería verse exactamente igual de nítidas.
- **Commit sugerido:** `feat(m5): DOF leve por capa (blur far/near)`.

### Tarea 5.13 — Integración del toggle con todo el stack M5
- **Spec(s):** 05 §9, 05 §15.
- **Archivos:**
  - `src/scenes/GameScene.js`
- **Descripción:** Cerrar el lazo: el listener `hd-pass-toggled` creado en 5.1 ahora debe encender/apagar las 7 features (parallax factors, ground rows, scale-by-Y, sombras, Light2D, Bloom, CA, DOF). Todo cableado en un único `applyHdPass(on)`.
- **Sub-pasos:**
  1. Refactorizar `applyHdPass(on)` para orquestar todas las features en orden:
     - parallax factors (off → `farLayer.scrollFactorX = 1`, `nearLayer.scrollFactorX = 1`).
     - ground (off → rebuild como fila plana; o simple `groundFlat.visible = !on`, `groundRows.visible = on`).
     - escala-por-Y (flag leído desde entidades).
     - sombras (visible on/off).
     - Light2D (`this.lights.active = on`).
     - Bloom (add/remove).
     - CA (set/reset post pipeline).
     - DOF (clear postFX de layers).
  2. Asegurar orden: apagar de adelante hacia atrás (DOF → CA → Bloom → Light2D → sombras → scale-by-Y → ground → parallax). Encender en orden inverso.
  3. Toast visual no obligatorio; con log en consola alcanza.
- **Done cuando:**
  - [ ] F1 alterna limpio entre look M4 plano y look M5 HD-2D.
  - [ ] Ningún toggle deja artefactos visuales (sombras huérfanas, pipeline mezclado).
  - [ ] `?debug=1` arranca en look M4.
- **Test manual:** presionar F1 diez veces rápido; observar que no se duplican bloom ni pipelines.
- **Commit sugerido:** `feat(m5): integración completa de toggle hd-pass`.

### Tarea 5.14 — Validación de performance + budget 60fps
- **Spec(s):** 05 §9 (budget), 05 §15.
- **Archivos:**
  - `src/scenes/GameScene.js` (contador FPS debug)
  - `plans/05-milestone-5-fase-c-hd2d.md` (actualizar notas si hace falta bajar features)
- **Descripción:** Benchmark en laptop modesto con GPU integrada (Intel UHD) con una oleada grande (8+ enemigos) + parallax + ground rows + Light2D + bloom + CA + DOF. Validar ≥60 fps sostenidos. Si cae, aplicar el orden documentado de desactivación: DOF → CA → Bloom → parallax off.
- **Sub-pasos:**
  1. Activar `scene.game.loop.actualFps` logger cada segundo (bajo un flag `?fps=1`).
  2. Simular oleada 8-10 (fórmula `baseEnemies + floor(N * 0.5)` con N=16).
  3. Medir fps en 3 escenarios: solo M4 / M5 completo / M5 sin DOF.
  4. Documentar los 3 números en una tabla en este mismo plan (sección 6 — Riesgos actualizar si aplica).
  5. Si <60fps con M5 completo, bajar `steps` de Bloom de 4→2 e `u_intensity` de CA 0.002→0.0015 antes de desactivar.
- **Done cuando:**
  - [ ] Tabla de fps documentada (aunque sea en un comentario del spec o en este plan).
  - [ ] M5 completo ≥ 60 fps en oleada 16 en laptop target, O se documenta qué feature se bajó para lograrlo.
- **Test manual:** abrir devtools → Performance, grabar 10s, verificar que no haya frames > 16.6ms.
- **Commit sugerido:** `chore(m5): validación de performance y ajustes finales`.

## 5. Criterios de aceptación del milestone
- [ ] Al caminar / transicionar, se ve claramente que `bg_far` se desplaza menos que `bg_near`, y éste menos que el suelo.
- [ ] El suelo tiene perspectiva trapezoidal visible (líneas convergen al horizonte).
- [ ] Las entidades son ~15% más chicas cuando están arriba del viewport comparado a cuando están abajo.
- [ ] Cada entidad proyecta una sombra ellipse bajo sus pies y no deja sombras huérfanas al morir.
- [ ] La iluminación 2D tiñe las entidades con el color de la luz direccional (visible al moverse: el lado iluminado se ve más cálido).
- [ ] Bloom está activo y los highlights (ataques, hit sparks) destacan sin lavar la escena.
- [ ] Chromatic Aberration es sutil (si se nota a primera vista, bajar intensidad).
- [ ] DOF leve visible en `bg_far` y `bg_near`; entidades y suelo nítidos.
- [ ] UI se ve nítida sin post-FX ni blur.
- [ ] Toggle F1 (o `?debug=1`) desactiva todo M5 y el juego vuelve al look plano de M4 sin artefactos.
- [ ] FPS ≥ 60 en laptop modesto (Intel UHD) con oleada 16 / 8+ enemigos activos.
- [ ] Si falta un normal map en un sprite, usa pipeline estándar y no crashea.
- [ ] Los 9 normal maps (`player_idle/walk/attack`, `runner_*`, `tank_*`) están generados, cargados y asociados.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Shader CA custom con bugs en WebGL 1 / distintas GPUs | Precisión `precision mediump float;` explícita. Fallback: detectar error de compilación en consola y desactivar CA dejando Bloom + DOF. |
| DOF "real" vs blur por capa: la ilusión puede romperse al mover muy rápido | Tenemos `ground` nítido siempre, el blur vive sólo en capas con `scrollFactor < 1`. Si rompe, bajar radio far a 1.0 o aceptar blur ligero también en ground (post-MVP). |
| Generar 9 normal maps duplica el trabajo de arte | Hurt/death NO llevan normal (fallback limpio). Si el tiempo aprieta, sólo 3 (player) + 2 (idle de cada enemigo) = 5 normales y el resto fallback. |
| Post-FX apilados (Bloom + CA + DOF por capa) pueden tirar fps a <60 | Budget documentado: orden de apagado DOF → CA → Bloom → parallax off. Medición en 5.14 antes de cerrar. |
| Pipeline `Light2D` sin normal map asignado puede dejar el sprite negro en algunas versiones de Phaser | Helper `applyLightPipeline` chequea `textures.exists(key_n)` antes de setear pipeline. Si no existe, queda pipeline default. |
| Ground con N filas de TileSprite: si N es alto, fillrate sube | Empezar con N=10; bajar a N=6 si cae fps (visualmente casi igual). |
| Escala-por-Y puede introducir flickers por subpíxel | `roundPixels: true` ya está en `GAME_CONFIG` (spec 08 §5.3); si sigue, redondear `setScale(Math.round(scale * 100) / 100)`. |
| Bloom puede encandilar UI si se pinta en `cameras.main` | La UI vive en `uiCam` separada (spec 04 §6.2), no recibe post-FX. Validar explícitamente que `uiCam.postFX` está vacío. |
| Toggle F1 rápido puede duplicar pipelines | `applyHdPass(on)` debe ser idempotente: siempre limpia antes de volver a aplicar. |

## 7. Estimación

| Bloque | Tareas | Tiempo estimado |
|--------|--------|-----------------|
| Toggle + config | 5.1 | 45 min |
| Profundidad (parallax + ground + scale-Y + sombra) | 5.2, 5.3, 5.4, 5.5 | 4 h |
| Normal maps (generación IA) | 5.7, 5.8 | 2 h |
| Light2D (setup + pipeline + fallback) | 5.6, 5.9 | 2 h |
| Post-FX (Bloom + CA + DOF) | 5.10, 5.11, 5.12 | 3.5 h |
| Integración toggle completo | 5.13 | 1 h |
| Validación performance | 5.14 | 1 h |
| **Total** | **14 tareas** | **~14-15 h** (~2 días de trabajo enfocado) |

## 8. Hand-off post-MVP
Al cerrar M5, el MVP visual está completo. Puntos que quedan buenos como están y puntos a iterar en un eventual post-MVP:

**Queda sólido:**
- Arquitectura de capas con `scrollFactor` y cámara UI separada.
- Toggle `hdPass` como interruptor maestro (se puede extender con niveles: `low` / `mid` / `high`).
- Pipeline `Light2D` con fallback seguro.
- Shader CA aislado y configurable por uniform.

**Candidatos a mejorar post-MVP:**
- **Parallax multicapa:** agregar `bg_mid` (×0.4) entre far y near para más profundidad.
- **Variantes de `bg_near`** por arena (spec 04 §5.3) para que no se sienta repetitivo.
- **Múltiples luces dinámicas:** antorchas, flash de ataques como luz real (no solo sprite).
- **Música adaptativa:** stems por intensidad de oleada.
- **CRT shader opcional** (scanlines + barrel) como toggle de accesibilidad/retro.
- **DOF real** basado en depth buffer (requiere render-to-texture custom).
- **Partículas volumétricas:** humo, niebla en capas far.
- **Reflejos en el suelo** con render a textura invertida.
- **Outline runtime** con `addGlow` para highlights de combo o momentos clave (el bakeado cubre lo básico).
- **Normal maps para `hurt` y `death`** si visualmente chirría el cambio de pipeline.
- **Ground con `Phaser.GameObjects.Mesh`** (opción 1 del spec 05 §6) si la opción de filas se siente escalonada a altas resoluciones.

## 9. Ejecución con subagentes (contexto aislado)

M5 es **altamente paralelizable** durante la fase de producción de normal maps, y moderadamente paralelizable en las features visuales (cada una en archivo independiente). Pero la integración del toggle (5.13) acopla todo al final. Se organiza en 5 olas.

### Ola 1 — Toggle maestro (secuencial, 1 subagente)
Bloquea todo porque cada feature posterior lee el flag:
- **5.1** — `registry.hdPass` + toggle F1 + `src/config/graphics.js` con HD2D_DEFAULTS.

### Ola 2 — Profundidad visual (paralelo, 4 subagentes)
Archivos independientes; ninguno bloquea al otro:
- **5.2** — `world/Parallax.js` completo con scrollFactor.
- **5.3** — `world/Ground.js` con filas trapezoidales.
- **5.4** — escala-por-Y en `Player.js` + `Runner.js` + `Tank.js` (un solo subagente para los 3 archivos porque es la misma regla; o 3 subagentes si se asume no hay conflicto de convención).
- **5.5** — sombra ellipse en `Enemy.js` base + `Player.js` (un subagente, mismo patrón para los 2 archivos).

### Ola 3 — Generación de normal maps (paralelo, 2–3 flujos IA)
Independientes del código (solo producen PNGs en disco):
- **5.7** — normals del Player (3 PNGs).
- **5.8** — normals de Runner + Tank (6 PNGs).

Puede correr en paralelo con Ola 2 si hay ancho de banda (no hay conflicto: Ola 2 toca código, Ola 3 toca assets).

### Ola 4 — Luz 2D + post-FX (paralelo, 4 subagentes)
Requieren Ola 1 (flag) y normals de Ola 3 para el pipeline Light2D. Resto es independiente:
- **5.6** — setup Light2D (ambient + dirLight) en `GameScene`.
- **5.9** — carga de normals en `PreloadScene` + `applyLightPipeline` helper + wire-up en entidades.
- **5.10** — Bloom en `cameras.main`.
- **5.11** — CA custom pipeline (`src/shaders/chromaticAberration.js` + registro en `config/game.js`).
- **5.12** — DOF por capa (blur en far/near) — toca `Parallax.js`, potencial conflicto con 5.2; secuenciar si 5.2 no cerró primero.

**Cuidado:** 5.9 y 5.6 tocan `GameScene.create()`. Si dos subagentes modifican GameScene en paralelo → conflicto. Serializar: primero 5.6, luego 5.9.

### Ola 5 — Integración y validación (secuencial, 1 subagente por tarea)
- **5.13** — `applyHdPass(on)` que orquesta los 7 toggles (requiere TODO lo anterior cerrado).
- **5.14** — benchmark + tabla de fps + ajuste fino si hace falta.

### Checkpoints importantes
- Después de Ola 2: confirmar que la perspectiva y la sombra se ven sin tocar Light2D/post-FX. Si se ve mal acá, no sigas apilando efectos.
- Después de 5.6+5.9: probar que las entidades se pintan con tinte direccional correcto.
- Después de cada post-FX (5.10, 5.11, 5.12): toggle F1 para comparar antes de encadenar el siguiente. Un post-FX roto en el medio es más fácil de diagnosticar si se probó aislado.

### Brief tipo para Ola 4 (post-FX)
```
Contexto: M5 de OdaEmUp. Ya existe el toggle `scene.registry.get('hdPass')` y la capa visual de profundidad.
Lee: specs/05-graphics.md §9 (paso <bloom/CA/DOF>) y plans/05-milestone-5-fase-c-hd2d.md § Tarea 5.XX.
Archivo a crear/modificar: <path absoluto>.
Done cuando: <criterio>.
Restricciones: tu efecto DEBE respetar el flag hdPass (on=aplicar, off=limpiar), NO debe tocar uiCam (solo cameras.main), NO toques otros efectos.
```

### Riesgos específicos de paralelización en M5
- **Colisiones en `GameScene.create()`**: varias tareas escriben ahí. Forzar serie 5.6 → 5.9 → 5.10 → 5.11 → 5.12 → 5.13 si un solo subagente gestiona los agregados a `create()`.
- **Pipeline registry**: `ChromaticAberration` se registra en `config/game.js` (5.11). Si otro subagente edita ese archivo (no hay otro en M5, pero validar), serializar.
- **Normal maps faltantes al integrar**: el fallback de 5.9 debe tolerar assets no generados. Si Ola 3 todavía no cerró cuando empieza 5.9, el helper debe no crashear (ya está contemplado en el spec).

### Ganancia esperada
Ejecución secuencial: 14–15 h.
Con paralelización: 8–10 h wall-clock. El cuello de botella real no es el código, es iterar visualmente cada efecto hasta que se ve bien (5.10 bloom, 5.11 CA, 5.12 DOF requieren ojo humano para ajustar).

## 10. Pendientes/decisiones abiertas
- **Decisión de implementación del ground:** confirmada opción 2 (filas con scaleX creciente) para Fase C inicial. Si al ver resultado se nota escalonado, escalar a Mesh en la misma tarea 5.3 o marcarlo post-MVP.
- **¿Generar normal maps para `hurt`/`death`?** Por ahora NO (fallback a pipeline estándar). Revalidar si el cambio de pipeline entre estados se nota feo.
- **Valor definitivo de `u_intensity` de CA:** arrancar en 0.002, iterar visualmente en tarea 5.11. Dejar expuesto en `config/graphics.js` para ajuste rápido.
- **Número de filas del ground (N):** arrancar con 10, bajar a 6 si hay caída de fps en tarea 5.14.
- **Color de luz direccional:** spec sugiere `0xffd9a8` (atardecer cálido). Alternativa `0x8ca3c8` (noche azul) queda como variante por escena/arena futura.
- **¿Outline runtime con `addGlow`?** Por defecto NO (va pre-bakeado). Reabrir sólo si el player no se despega del fondo en zonas oscuras tras activar Light2D.
- **Tecla del toggle debug:** F1 por default. Confirmar que no colisiona con atajo nativo del browser en dev (sí lo hace en Firefox — si molesta, mover a F2 o backtick).
- **¿Dejar `?fps=1` para build de producción?** Por ahora solo en dev (gated por `import.meta.env.DEV` de Vite).
