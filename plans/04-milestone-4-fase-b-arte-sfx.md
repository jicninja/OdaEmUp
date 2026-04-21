# OdaEmUp — Plan Milestone 4: Fase B (Arte + SFX)

## 1. Objetivo
Reemplazar todos los placeholders visuales (rectángulos de colores) y los bleeps sintéticos/no-ops de audio por assets definitivos: spritesheets pixel art generados por IA (paleta y dimensiones de spec 05 §4/§11), tiles de escenario (bg_far, bg_near, ground), FX y UI, más los SFX WAV reales canalizados por `AudioManager`. El gameplay permanece idéntico; el cambio ocurre casi íntegramente en el asset manifest, `PreloadScene`, las animaciones de las entidades y el wiring real de audio. Al cierre, el juego se ve y suena como un beat'em up SNES pero todavía sin HD-2D (parallax avanzado, Light2D, post-FX, perspectiva y escala-por-Y se difieren a M5).

## 2. Alcance

### Incluido
- Pipeline IA documentado (prompt estándar, checklist de validación por asset).
- Asset manifest completo en `src/config/assetManifest.js` como única fuente de carga.
- Producción de sprites de Player, Runner y Tank (idle, walk, attack, hurt, death) respetando dimensiones exactas de spec 05 §11.
- Producción de fondos: `bg_far.png` (480×170 tileable X), `bg_near.png` (480×110 tileable X con alpha), `ground.png` (480×100, gradiente de perspectiva pre-pintado).
- Producción de FX: `hit_spark.png` (24×24, 4 frames) y `dust.png` (16×16, 3 frames).
- Producción de UI: `hud_heart.png` (10×10) y `arrow_next.png` (16×16).
- Producción / curaduría de SFX WAV: `swing`, `hit`, `player_hurt`, `enemy_death`, `wave_start`, `game_over`. Opcionales: `advance_hint`, `bgm_main.ogg`.
- Refactor de `PreloadScene.js` para cargar archivos reales con barra de progreso; borrar uso de `makePlaceholderTexture`.
- Registro de animaciones Phaser (`scene.anims.create` + `generateFrameNumbers`) en Player, Runner y Tank; transición de animación según estado.
- `AudioManager` con playback real, volúmenes + variación de pitch de spec 08 §8.2 y anti-stack de `hit`.
- Migración opcional de HUD a bitmap font real (si no se dispone, queda pendiente documentado).
- Outline "pre-bakeado en el arte" (spec 05 §8 opción 1).

### No incluido (va a M5)
- Normal maps (`*_n.png`) y pipeline `Light2D`.
- Post-FX globales (bloom, chromatic aberration, DOF).
- Parallax avanzado con `scrollFactor` afinado (se mantiene el scroll que ya exista de M3).
- Suelo en perspectiva trapezoidal (mesh / filas con scale X).
- Escala-por-Y de entidades.
- Sombra elíptica bajo cada sprite.
- Outline runtime via `sprite.postFX.addGlow`.
- High score persistente, música dinámica, menú de opciones.

## 3. Pre-requisitos
- M1 (setup + boot), M2 (player + combate) y M3 (oleadas + arenas + HUD) completados y verificados.
- Juego jugable end-to-end con placeholders de rects (60 fps estables).
- Specs leídos completos: **05 §2, §4, §10, §11, §13, §14**, **07 §7 y §8**, **08 §7 y §8**.
- Acceso a una herramienta de IA para generación de pixel art (ej: Midjourney, SDXL + LoRA pixel, Leonardo, Scenario) y a un editor pixel (Aseprite, Libresprite, Piskel) para validación y limpieza.
- Acceso a banco libre de SFX (freesound.org, kenney.nl) o generador tipo `jsfxr` / `sfxr`.
- `assets/` con subcarpetas creadas según spec 05 §10 y 08 §3: `sprites/player`, `sprites/enemies`, `sprites/fx`, `tiles`, `ui`, `sfx`, `audio`.

## 4. Tareas

### Preparación

#### Tarea 4.1 — Documentar pipeline IA y crear plantilla de prompts
- **Spec(s):** 05 §4, §11, §13.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/plans/04-milestone-4-fase-b-arte-sfx.md` (anexo al final) y `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/README_PIPELINE.md` (nuevo, corto).
- **Descripción:** Fijar el prompt base de generación de sprites, la paleta exacta a pegar, el layout de frames (una sola fila horizontal) y la checklist de validación por asset. Evita que cada asset se genere con un criterio distinto.
- **Sub-pasos:**
  1. Redactar el prompt base reutilizable (ver anexo §10 de este plan).
  2. Listar en el README la paleta literal de spec 05 §4 para copiar-pegar.
  3. Documentar el orden de producción: player → ground → bg_far → bg_near → runner → tank → fx → UI → audio.
  4. Documentar la checklist de validación (frames alineados, transparencia, dimensiones exactas, outline 1px oscuro, sin anti-aliasing, sin colores fuera de paleta).
- **Done cuando:** `assets/README_PIPELINE.md` existe, contiene prompt base + paleta + orden + checklist, y sirve como referencia única para las tareas 4.3–4.8.

#### Tarea 4.2 — Poblar `assetManifest.js` con todos los entries (aún sin archivos en disco)
- **Spec(s):** 05 §10, §11; 08 §7.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/assetManifest.js`.
- **Descripción:** Dejar el manifest como única fuente de verdad antes de producir assets. Cada entry declara `key`, `path` (relativo a `/assets/`), y `frame: { w, h }` donde corresponda. Comentar con `// TODO M4.x` las filas cuyos archivos aún no existen.
- **Sub-pasos:**
  1. Agregar bloque `spritesheets` con las 15 entradas de player/runner/tank (5 estados × 3 entidades) usando las dimensiones de spec 05 §11.
  2. Agregar `spritesheets` para `hit_spark` (24×24, 4f) y `dust` (16×16, 3f).
  3. Agregar `images` para `bg_far`, `bg_near`, `ground`, `hud_heart`, `arrow_next`.
  4. Agregar `audio` para `swing`, `hit`, `player_hurt`, `enemy_death`, `wave_start`, `game_over` (+ opcionales `advance_hint`, `bgm_main`).
  5. Dejar `fonts: []` o preparado para bitmap font (`{ key: 'font_main', pngPath: 'ui/font.png', xmlPath: 'ui/font.xml' }`).
  6. Verificar que el manifest se importe sin romper nada (build no debe fallar; Preload aún apunta a placeholders en este paso).
- **Done cuando:** `npm run dev` sigue levantando el juego (aún con placeholders), el manifest compila, y un `console.log(ASSET_MANIFEST)` en Preload muestra todas las entradas listadas.

### Producción de arte (orden: player → ground → bg_far → bg_near → runner → tank → fx → UI)

#### Tarea 4.3 — Generar y validar spritesheets del Player
- **Spec(s):** 01 (estados y frames), 05 §4, §11.1, §13.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sprites/player/player_idle.png` (32×48, 2f)
  - `player_walk.png` (32×48, 4f)
  - `player_attack.png` (48×48, 3f)
  - `player_hurt.png` (32×48, 2f)
  - `player_death.png` (32×48, 4f)
- **Descripción:** Producir el spritesheet del protagonista con paleta fría azul (`#1a3a66 / #2e6fb5 / #4bb0e8 / #9fe1f5`) + piel de paleta §4, outline pre-bakeado 1px oscuro. Primero se hace Player para que el juego siga jugable lo antes posible con sprite real.
- **Sub-pasos:**
  1. Usar el prompt base de la tarea 4.1, completando `<entity>` = "young male brawler in blue jacket, ready stance", por estado.
  2. Generar cada spritesheet en una sola fila horizontal, transparencia, sin anti-aliasing.
  3. Abrir en Aseprite; recortar a dimensiones exactas; alinear centro de masa entre frames (pies alineados en la misma Y).
  4. Pasar paleta por "Sprite → Color Mode → Indexed" con la paleta de spec 05 §4 cargada; confirmar 0 colores fuera.
  5. Exportar PNG con transparencia alpha.
  6. Copiar a `/assets/sprites/player/`.
- **Done cuando:** Los 5 PNGs existen, abren en Aseprite con frames alineados, paleta validada (max 40 colores totales), y al cargarlos en el juego vía hot swap de Preload se ve el Player como sprite real en idle.

#### Tarea 4.4 — Generar y validar `ground.png`
- **Spec(s):** 05 §5 (layer 2), §11.4.
- **Archivos producidos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/tiles/ground.png` (480×100, tileable X).
- **Descripción:** Tile de suelo urbano con gradiente de perspectiva **pintado dentro de la textura** (no mesh). Marcas/baldosas siguiendo la perspectiva para reforzar el falso 3D cuando llegue M5.
- **Sub-pasos:**
  1. Prompt: "SNES 16-bit pixel art street asphalt ground tile, top-down perspective to camera, subtle painted perspective lines, tileable horizontally, 480x100, transparent background not needed, palette: <§4 neutros>".
  2. Validar tileabilidad: duplicar el PNG lado a lado en Aseprite → no debe haber seam vertical.
  3. Confirmar que los primeros/últimos 16 px en Y respetan la zona caminable (yMin=170 → yMax=250 en canvas 480×270; este tile se colocará en y=170).
  4. Copiar a `/assets/tiles/`.
- **Done cuando:** El ground aparece en escena reemplazando el rect gris, se tilea sin costura al scrollear y no hay colores fuera de paleta.

#### Tarea 4.5 — Generar y validar `bg_far.png` y `bg_near.png`
- **Spec(s):** 05 §5 (layers 0 y 1), §11.4.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/tiles/bg_far.png` (480×170, cielo arriba + skyline abajo, tileable X)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/tiles/bg_near.png` (480×110, edificios cercanos con alpha arriba, tileable X)
- **Descripción:** Los dos fondos que en M5 tendrán parallax. En M4 se colocan estáticos (o con el scroll suave que ya exista en M3). Sin DOF todavía: pixelado nítido.
- **Sub-pasos:**
  1. `bg_far`: prompt "SNES pixel art city skyline at dusk, low contrast, sky gradient from `#2f2f44` to `#ffd9a8` top to horizon, distant buildings silhouettes, 480x170, tileable horizontally, no foreground".
  2. `bg_near`: prompt "SNES pixel art mid-distance city buildings with windows and neon signs, transparent upper area (alpha), 480x110, tileable horizontally, matches palette of bg_far".
  3. Validar que al apilar `bg_far` (y=0) + `bg_near` (y≈60) + `ground` (y=170) la composición se ve coherente.
  4. Validar tileabilidad (sin seam).
- **Done cuando:** Los fondos reemplazan los rects de cielo/edificios, se ven alineados con el ground y no rompen la paleta.

#### Tarea 4.6 — Generar y validar spritesheets del Runner
- **Spec(s):** 02 (Runner), 05 §11.2, §13.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sprites/enemies/runner_idle.png` (32×48, 2f)
  - `runner_walk.png` (32×48, 4f)
  - `runner_attack.png` (40×48, 3f)
  - `runner_hurt.png` (32×48, 2f)
  - `runner_death.png` (32×48, 4f)
- **Descripción:** Enemigo rápido, silueta delgada, paleta cálida roja (`#5a1a1a / #a32727 / #e04b3a / #f3a54c`).
- **Sub-pasos:**
  1. Prompt por estado: `<entity>` = "lean street thug in red hoodie, aggressive stance, lightweight".
  2. Mantener alineación de pies con Player (misma baseline Y en el frame).
  3. Validar paleta, frames y dimensiones.
  4. Copiar a `/assets/sprites/enemies/`.
- **Done cuando:** Runner aparece in-game con sprite real en los 5 estados, animación de walk loopea sin salto, attack hace el frame de extensión claro.

#### Tarea 4.7 — Generar y validar spritesheets del Tank
- **Spec(s):** 02 (Tank), 05 §11.3, §13.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sprites/enemies/tank_idle.png` (40×56, 2f)
  - `tank_walk.png` (40×56, 4f)
  - `tank_attack.png` (56×56, 4f)
  - `tank_hurt.png` (40×56, 2f)
  - `tank_death.png` (40×56, 4f)
- **Descripción:** Enemigo lento y pesado, silueta ancha, paleta verde (`#1a3a1a / #2e6b35 / #4fa84f / #9ee27a`). Attack ocupa 56×56 para caber la telegrafiación del golpe pesado.
- **Sub-pasos:**
  1. Prompt por estado: `<entity>` = "heavy bruiser in green military jacket, bulky stance, slow menacing".
  2. Recordar: attack es 4 frames (no 3 como los otros), respetar el dim 56×56.
  3. Validar baseline Y (el Tank es más alto, los pies deben seguir apoyados en la línea de suelo).
  4. Validar paleta y dimensiones.
- **Done cuando:** Tank in-game con los 5 estados; attack de 4 frames reproduce el wind-up y el swing sin cortes.

#### Tarea 4.8 — Generar y validar FX y UI (`hit_spark`, `dust`, `hud_heart`, `arrow_next`)
- **Spec(s):** 05 §11.5; 07 §2.2 (corazón HUD); plan M3 (arrow_next si corresponde).
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sprites/fx/hit_spark.png` (24×24, 4f)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sprites/fx/dust.png` (16×16, 3f)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/ui/hud_heart.png` (10×10, 1f)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/ui/arrow_next.png` (16×16, 1f)
- **Descripción:** Efectos cortos y UI icónica. Los FX se juegan como spritesheet one-shot en la capa `fx`. Sus paletas son blancas/amarillas/grises brillantes para contrastar sobre fondos.
- **Sub-pasos:**
  1. `hit_spark`: 4 frames radiales, blanco → amarillo → naranja → disipación.
  2. `dust`: 3 frames, nube gris clara que se dispersa.
  3. `hud_heart`: icono pixel art del corazón de HUD, color `#ff4b6e`.
  4. `arrow_next`: flecha amarilla (`#fff14b`) 16×16 apuntando a la derecha para el prompt "avanzar a próxima arena".
  5. Validar paleta y dimensiones.
- **Done cuando:** Los 4 archivos existen en disco y cargan en el juego; el corazón aparece en HUD, la flecha en el prompt de arena, hit_spark se reproduce al conectar un golpe y dust al caminar.

### Producción de SFX

#### Tarea 4.9 — Curar / generar y normalizar SFX WAV
- **Spec(s):** 08 §8.2, §8.5.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/swing.wav`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/hit.wav`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/player_hurt.wav`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/enemy_death.wav`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/wave_start.wav`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/game_over.wav`
  - Opcional: `advance_hint.wav`, `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/audio/bgm_main.ogg`.
- **Descripción:** Reemplazar los bleeps sintéticos del `AudioManager` stub por SFX curados de freesound.org / kenney.nl o generados con jsfxr. Formato obligatorio: WAV 16-bit mono 22kHz (spec 08 §8.5). BGM opcional: OGG 44.1kHz estéreo con loop perfecto.
- **Sub-pasos:**
  1. Seleccionar/generar cada SFX priorizando brevedad (<500 ms salvo `game_over` que puede ser ~1.5s).
  2. Normalizar a -3 dBFS peak en Audacity.
  3. Convertir a 22kHz mono 16-bit WAV (Audacity → Export → WAV 16-bit PCM, project rate 22050, canal mono).
  4. Nombrar con keys exactas de spec 08 §8.2.
  5. (Opcional) Preparar `bgm_main.ogg` con loop perfecto (crossfade en Audacity y validar que start == end sin click).
  6. Copiar a `/assets/sfx/` (y `/assets/audio/` para BGM).
- **Done cuando:** Todos los WAV existen, abren sin distorsión, tienen formato correcto (validable con `file <nombre>.wav` o reproductor), y sus keys coinciden con el manifest.

### Integración de arte en código

#### Tarea 4.10 — Refactor de `PreloadScene.js` para cargar desde manifest + barra de progreso
- **Spec(s):** 05 §12 (eliminar placeholders), 07 §6 (transiciones), 08 §5.2, §7, §13.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/PreloadScene.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/placeholders.js` (deprecar / vaciar).
- **Descripción:** Reemplazar las llamadas a `makePlaceholderTexture(...)` por un loop que recorra `ASSET_MANIFEST` y llame a `this.load.spritesheet / image / audio` según tipo. Mostrar barra de progreso mientras carga.
- **Sub-pasos:**
  1. Importar `ASSET_MANIFEST` desde `src/config/assetManifest.js`.
  2. Recorrer `spritesheets` → `this.load.spritesheet(key, 'assets/' + path, { frameWidth: frame.w, frameHeight: frame.h })`.
  3. Recorrer `images` → `this.load.image(key, 'assets/' + path)`.
  4. Recorrer `audio` → `this.load.audio(key, 'assets/' + path)`.
  5. Crear un `Graphics` con rect de progreso (80% ancho, centrado), suscribirse a `this.load.on('progress', (v) => ...)` y `'complete'`.
  6. Borrar imports y llamadas a `placeholders.js`. Dejar el archivo de placeholders con un `export` vacío y un comentario `// Deprecated M4: assets reales` o eliminarlo del árbol si ningún otro sistema lo consume (verificar con grep primero).
  7. Transición a `TitleScene` con fade-in al completar.
- **Done cuando:** Al correr `npm run dev`, Preload muestra una barra de progreso, carga todos los assets, y no hay una sola llamada a `makePlaceholderTexture` en el proyecto.

#### Tarea 4.11 — Registrar animaciones Phaser y wire-up en `Player.js`
- **Spec(s):** 01 (estados), 05 §14, §11.1.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js`.
- **Descripción:** Definir una vez las animaciones `player-idle`, `player-walk`, `player-attack`, `player-hurt`, `player-death` en `create` (idempotente con `scene.anims.exists(key)`) y transicionar la animación en cada cambio de estado.
- **Sub-pasos:**
  1. Helper `registerPlayerAnims(scene)`: para cada clave, si no existe, `scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(sheetKey, { start: 0, end: N-1 }), frameRate: <según spec>, repeat: -1 para idle/walk / 0 para attack/hurt/death })`.
  2. Reemplazar el rect coloreado por `scene.add.sprite(x, y, 'player_idle')`.
  3. En `setState(next)` mapear `next → anim key` y llamar `this.sprite.play(key, true)`.
  4. Respetar origin: `sprite.setOrigin(0.5, 1)` para que la Y sea la de los pies (coherente con spec 05 §6 yMin/yMax y con lo que espera el arcade body de M2).
  5. Ajustar body size al rect "funcional" del sprite (no al frame entero), para no romper hitboxes de M2.
  6. Verificar que al morir se reproduce `player-death` y luego se congela en el último frame (usar `on('animationcomplete')`).
- **Done cuando:** El Player se ve animado en los 5 estados y todo el combate de M2 sigue funcionando igual (daño, hitbox, i-frames).

#### Tarea 4.12 — Registrar animaciones Phaser y wire-up en `Runner.js` y `Tank.js`
- **Spec(s):** 02 (enemigos), 05 §14, §11.2, §11.3.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Runner.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Tank.js`, opcional `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Enemy.js` (base).
- **Descripción:** Análogo al Player pero con las dimensiones y cantidades de frames específicas (Runner attack 3f, Tank attack 4f). Si `Enemy.js` es base, mover el helper de registro ahí para no duplicar.
- **Sub-pasos:**
  1. En `Enemy.js` base, agregar `registerAnimsFor(scene, prefix, framesMap)` que recibe un mapa `{ idle: 2, walk: 4, attack: N, hurt: 2, death: 4 }`.
  2. En `Runner.create`: invocar con prefix `runner` y `attack: 3`.
  3. En `Tank.create`: invocar con prefix `tank` y `attack: 4`.
  4. Reemplazar rects por `scene.add.sprite(x, y, '<prefix>_idle')`, `setOrigin(0.5, 1)`, ajustar body size.
  5. Wire-up de `setState` → `anims.play` para ambos.
  6. Confirmar que el Tank, al ser más alto (56 px), no descuadra la zona caminable.
- **Done cuando:** Runner y Tank se ven animados, IA de M3 sigue igual (chase, attack, knockback), no hay jank visual ni desalineación de hitbox.

#### Tarea 4.13 — Wire-up de FX (hit_spark, dust) en `CombatSystem` y `Player`/`Enemy`
- **Spec(s):** 05 §11.5, combate de spec 03.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/systems/CombatSystem.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Enemy.js` (o Runner/Tank).
- **Descripción:** Registrar animaciones `hit-spark` (4f, frameRate 24, repeat 0) y `dust` (3f, frameRate 18, repeat 0). Spawnar un sprite one-shot en la posición del impacto que se autodestruya al terminar la animación.
- **Sub-pasos:**
  1. Registrar ambas animaciones en `PreloadScene` o en `GameScene.create` (con check de `anims.exists`).
  2. En `CombatSystem`, al emitir `HIT_CONNECTED`, spawnar `scene.add.sprite(x, y, 'hit_spark').play('hit-spark').on('animationcomplete', s => s.destroy())`.
  3. En `Player` al caminar y en `Enemy` al recibir knockback, spawnar `dust` en los pies cada X ms (throttle).
  4. Asegurar que ambos sprites viven en depth de la capa `fx` (encima de entidades).
- **Done cuando:** Cada golpe muestra el hit_spark en el punto de impacto; caminar deja rastro de dust intermitente; nada queda huérfano en la escena (no leak de sprites).

### Integración de audio

#### Tarea 4.14 — Reescribir `AudioManager` para reproducir WAVs reales con volumen y pitch
- **Spec(s):** 08 §6 (event bus), §8.1, §8.2, §8.6.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/systems/AudioManager.js`.
- **Descripción:** Cambiar el stub (bleeps / no-ops) por un wrapper sobre `scene.sound.add(key)` con volumen base y variación de pitch por evento según tabla §8.2. Implementar anti-stack de `hit` (si ya está sonando en el mismo frame/tick, no arranca otro). Ninguna otra parte del código llama `scene.sound.play` directamente.
- **Sub-pasos:**
  1. Crear un mapa interno `SFX_CONFIG = { swing: { vol: 0.4, pitchVar: 0.05 }, hit: { vol: 0.7, pitchVar: 0.10, antiStack: true }, player_hurt: { vol: 0.6, pitchVar: 0 }, enemy_death: { vol: 0.5, pitchVar: 0.08 }, wave_start: { vol: 0.4, pitchVar: 0 }, game_over: { vol: 0.6, pitchVar: 0 } }`.
  2. Método `play(key)`: lee config, calcula `rate = 1 + (Math.random()*2-1)*pitchVar`, llama `sound.play({ volume, rate })`.
  3. Anti-stack de `hit`: guardar timestamp del último play; si `now - last < 40ms`, ignorar.
  4. Registrar listeners en bus: `PLAYER_ATTACKED → swing`, `HIT_CONNECTED → hit`, `PLAYER_TOOK_DAMAGE → player_hurt`, `ENEMY_KILLED → enemy_death`, `WAVE_STARTED → wave_start`, `PLAYER_DIED → game_over`.
  5. (Opcional) Si existe `bgm_main`, arrancar en `GameScene.create` con volumen 0.3, loop; pausar al entrar en pausa, stop en `PLAYER_DIED`.
  6. Verificar con grep que no hay ninguna otra llamada a `scene.sound.play` fuera de `AudioManager.js`.
- **Done cuando:** Cada evento dispara el SFX correspondiente, `hit` no apila cuando un AoE golpea a varios enemigos, y grep `scene.sound.play` solo matchea `AudioManager.js`.

### Validación

#### Tarea 4.15 — Playtest integral + checklist de paleta/performance + bundle size
- **Spec(s):** 05 §15 (criterios Fase B), 07 §11, 08 §13.
- **Archivos:** ninguno (validación).
- **Descripción:** Jugar una partida completa (title → wave 1 → muerte) validando que todo el arte y audio funciona, que no quedan placeholders, que la paleta es respetada y que el bundle final está en presupuesto.
- **Sub-pasos:**
  1. `npm run dev` y jugar a título completo: title → game → 3 oleadas → muerte voluntaria → game over → retry → title.
  2. Confirmar: sprites animados en los 5 estados por las 3 entidades, bg_far/bg_near/ground visibles, FX de golpe y polvo funcionando, HUD con corazón real, flecha amarilla en prompt de arena.
  3. Confirmar audio: swing al atacar, hit al conectar (sin apilar en AoE), player_hurt al recibir, enemy_death al matar, wave_start, game_over.
  4. Abrir cada PNG en Aseprite y validar que la paleta cae dentro de las 40 definidas en spec 05 §4 (plugin "Palette Analyze" o comparando manualmente).
  5. Medir FPS con el overlay de Phaser (`game.loop.actualFps`) durante 1 min: ≥ 60 estables.
  6. `npm run build`; inspeccionar `dist/`: bundle JS/CSS < 1.5 MB, `dist/assets/` razonable (< ~5 MB objetivo).
  7. Grep `makePlaceholderTexture` y `Phaser.GameObjects.Rectangle` para confirmar que no hay placeholders de rects gameplay.
- **Done cuando:** Los 9 puntos de §5 "Criterios de aceptación" de este plan pasan en verde.

## 5. Criterios de aceptación del milestone
- [ ] Todos los placeholders visuales reemplazados por sprites reales (grep no encuentra `makePlaceholderTexture` usado; no hay `Rectangle` haciendo de entidad o fondo).
- [ ] Todos los bleeps/silencios reemplazados por SFX WAV reales (6 keys obligatorios, opcionales documentados).
- [ ] El asset manifest (`src/config/assetManifest.js`) está completo y es la ÚNICA fuente de carga en `PreloadScene`.
- [ ] Animaciones Phaser funcionan en los 5 estados (idle, walk, attack, hurt, death) para las 3 entidades (Player, Runner, Tank).
- [ ] La paleta usada en el arte respeta spec 05 §4 (máx 40 colores totales contados en todos los PNGs).
- [ ] Los SFX respetan volúmenes y variación de pitch de spec 08 §8.2.
- [ ] `hit` no apila cuando el jugador conecta AoE con varios enemigos.
- [ ] El juego corre a 60 fps estables con todos los assets cargados en laptop modesto.
- [ ] Bundle de producción: JS/CSS < 1.5 MB; `dist/assets/` < ~5 MB objetivo.
- [ ] Ninguna referencia a placeholders rects de colores en el código gameplay (UI puede conservar rects para fondo de barras HP etc.).
- [ ] `grep scene.sound.play` solo matchea `AudioManager.js`.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Calidad inconsistente entre sprites generados por IA (estilo, proporciones, paleta) | Prompt base rígido (tarea 4.1) + validación en Aseprite con paleta indexada forzada (spec 05 §4) antes de aceptar un asset. Si no pasa, regenerar. |
| Frames desalineados (baseline Y distinta) → personaje "salta" entre estados | Abrir todos los estados del mismo actor en Aseprite en el mismo archivo con onion skin; corregir desplazamiento manualmente antes de exportar. Definir origin `(0.5, 1)` en código. |
| Tileabilidad rota en bg_far/bg_near/ground (seam visible) | Test obligatorio: duplicar horizontalmente en Aseprite; si hay costura, pintarla manualmente. Alternativa: usar filtro "offset" y retocar. |
| Normal maps tentadores pero fuera de alcance M4 | **No generar en M4**. Outline pre-bakeado (spec 05 §8 opción 1) cubre la necesidad visual sin Light2D. Los `_n.png` quedan para M5. |
| Bitmap font puede requerir herramienta externa (BMFont, Hiero, `snowb.org`) que no esté instalada | Fallback explícito: si no se produce font bitmap en M4, HUD conserva `scene.add.text` con `'monospace'` y se documenta como pendiente en §9. No bloquea el milestone. |
| SFX normalizados mal (clipping al apilar) | Normalizar a -3 dBFS peak (no 0), probar AoE con 3+ enemigos para confirmar que no satura. Anti-stack de `hit` reduce riesgo. |
| Bundle de assets supera 5 MB por PNGs sin optimizar | Pasar todos los PNGs por `pngcrush` o `oxipng -o4`; confirmar que siguen abriendo bien y la paleta no se daña. |
| Hitboxes de M2 rompen por cambio de tamaño de display (sprite != rect original) | Conservar body arcade con `setSize()` y `setOffset()` explícitos al instanciar el sprite; no confiar en auto-size desde el frame. |
| Pérdida de jugabilidad intermedia mientras se reemplaza entidad por entidad | Seguir el orden player → ground → bg_far → bg_near → runner → tank → fx → UI → audio. En cada paso, el juego sigue corriendo: las entidades sin arte final mantienen su placeholder hasta que les llegue el turno. |

## 7. Estimación

| Bloque | Tareas | Tiempo estimado |
|--------|--------|-----------------|
| Preparación (manifest + pipeline doc) | 4.1, 4.2 | 1 h |
| Producción arte Player | 4.3 | 1.5–2 h |
| Producción escenario (ground + bg_far + bg_near) | 4.4, 4.5 | 1.5–2 h |
| Producción arte enemigos (Runner + Tank) | 4.6, 4.7 | 2–3 h |
| Producción FX + UI | 4.8 | 1 h |
| Producción SFX | 4.9 | 1–1.5 h |
| Integración arte (Preload + 3 entidades + FX) | 4.10, 4.11, 4.12, 4.13 | 2–3 h |
| Integración audio | 4.14 | 0.75–1 h |
| Validación + playtest + bundle | 4.15 | 1 h |

**Total estimado: 12–15 h de trabajo efectivo** (una sesión intensiva de 2 días, o 3–4 tardes). El cuello de botella es la generación de arte IA y la iteración hasta que la paleta queda limpia.

## 8. Hand-off a M5
Al cerrar M4, el juego queda con arte y audio finales pero **sin HD-2D activado**. M5 recibirá:
- Lista de sprites que todavía **no tienen** normal map `_n.png` (todos los de M4; M5 los genera o aplica tint-por-Y como fallback de spec 05 §7).
- `ground.png` con gradiente de perspectiva pintado, listo para ser deformado por mesh o filas con scale X en M5.
- `bg_far` y `bg_near` listos para `scrollFactor` avanzado (0.2 y 0.6) y blur por capa (radios 1.5 y 0.6).
- `AudioManager` productivo; M5 puede sumar BGM y stingers sin tocar arquitectura.
- `HUD` sin sombra elíptica bajo entidades (M5 agrega ellipse negro alpha 0.4 en capa ground).
- Flag global de debug sugerida: `window.DEBUG_FX = { bloom, ca, dof, light2d, parallax, perspective }`, todos `false` al entrar M5, para cumplir criterio 05 §15 de "se puede desactivar".
- Checklist de assets faltantes opcionales (bitmap font si no se hizo en M4, `advance_hint.wav`, `bgm_main.ogg`).

## 9. Ejecución con subagentes (contexto aislado)

M4 es **parcialmente paralelizable**: la producción de arte IA y SFX (tareas 4.3–4.9) se puede disparar en paralelo porque cada asset es un archivo distinto, pero la integración en código es más secuencial. Se organiza en 5 olas.

Nota importante: las tareas de generación IA requieren un humano o un subagente con acceso a herramienta externa (Midjourney/SDXL). En ese caso, el "subagente" puede ser una persona trabajando con IA de imagen, no necesariamente un Agent tool. La paralelización aplica igual: 3–4 flujos de generación concurrentes.

### Ola 1 — Preparación (secuencial, 1 subagente)
- **4.1** — `assets/README_PIPELINE.md` con prompt base y checklist.
- **4.2** — poblar `src/config/assetManifest.js` con entries.

Ambas son rápidas (docs y config); un único subagente las hace en orden.

### Ola 2 — Producción de arte (paralelo, hasta 6 subagentes/flujos)
Cada asset en su archivo propio; cero dependencias entre sí:
- **4.3** — spritesheets del Player (5 PNGs).
- **4.4** — `ground.png`.
- **4.5** — `bg_far.png` + `bg_near.png`.
- **4.6** — spritesheets del Runner (5 PNGs).
- **4.7** — spritesheets del Tank (5 PNGs).
- **4.8** — FX (`hit_spark`, `dust`) + UI (`hud_heart`, `arrow_next`).

**Orden de prioridad interna** (si hay ancho de banda limitado): 4.3 → 4.4 → 4.5 → 4.6 → 4.7 → 4.8. El Player primero permite validar el prompt base y la paleta antes de generar enemigos.

### Ola 3 — SFX (paralelo con Ola 2, 1 subagente/flujo)
Independiente del arte:
- **4.9** — curar/generar 6 WAVs + opcional `bgm_main.ogg`.

### Ola 4 — Integración de assets en código (paralelo, 2 subagentes)
Requiere que los archivos físicos de Olas 2 y 3 existan en disco:
- **4.10** — refactor de `PreloadScene.js` para cargar desde manifest + progress bar.
- **4.14** — reescribir `AudioManager` para WAVs reales (toca archivo independiente del anterior).

### Ola 5 — Wire-up de sprites y FX (secuencial, 1 subagente)
Entidades y FX dependen de que `PreloadScene` cargue los sheets:
- **4.11** — animaciones en `Player.js`.
- **4.12** — animaciones en `Runner.js` y `Tank.js` (y helper en `Enemy.js` base).
- **4.13** — wire-up de `hit_spark` y `dust` en `CombatSystem` y entidades.

Las 3 pueden ir con un único subagente en orden (comparten tocar `Enemy.js` base y convenciones de registro).

### Ola 6 — Validación (secuencial, 1 subagente)
- **4.15** — playtest integral + checklist de paleta + bundle size.

### Checkpoints importantes
- Después de 4.3 (Player art): integrar temporalmente en `PreloadScene` para ver el Player con sprite real ANTES de generar enemigos. Si la paleta/baseline está mal, corregir el prompt base antes de replicar el error 10 veces.
- Después de 4.10: confirmar barra de progreso y carga limpia.
- Antes de 4.15: grep `makePlaceholderTexture` en todo `src/` — debería dar 0 usos.

### Brief tipo para Ola 2 (generación de arte)
```
Contexto: M4 de OdaEmUp. Necesitamos el spritesheet de <entidad/estado>.
Lee: plans/04-milestone-4-fase-b-arte-sfx.md § Tarea 4.X y § 11 (anexo con prompt base).
Paleta obligatoria (spec 05 §4): <copiar bloque de §11 anexo>.
Dimensiones: <WxH> por frame, <N> frames en fila horizontal.
Entregable: PNG en /Users/ignaciocastro/Odaclick/OdaEmUp/assets/<ruta exacta>.
Checklist antes de aceptar: paleta indexada sin colores fuera, transparencia alpha, baseline Y alineada con otros estados del mismo actor, outline 1px oscuro pre-bakeado.
```

### Ganancia esperada
Ejecución secuencial: 12–15 h.
Con 3–4 flujos de generación IA concurrentes: 6–8 h wall-clock (el cuello es la iteración visual hasta que la paleta queda limpia).

## 10. Pendientes / decisiones abiertas
- **Bitmap font real**: decidir en 4.11/4.12 si se produce en M4 o se difiere. Si se difiere, el HUD conserva `scene.add.text('monospace', 10px)` y queda anotado para M5 o M4.5. Fuente sugerida: Press Start 2P (OFL) pasada por BMFont.
- **Normal maps**: confirmado NO M4. Revisitar en M5 con opción A (generar `_n.png` por IA) vs opción B (tint-por-Y sin normal map).
- **Music (`bgm_main.ogg`)**: opcional en M4. Si entra, `AudioManager` ya contempla el start/stop; si no, dejar `// TODO M5` sin romper nada.
- **Variantes de ground**: M4 entrega un solo `ground.png`. Si M5 necesita variaciones por arena (urban, neon, rooftop), documentar ahí el pipeline multi-tile.
- **`advance_hint.wav`**: decidir si entra en M4 o M5 según exista o no el prompt de transición de arena en el juego actual (viene de M3).
- **Optimización de PNGs**: correr `oxipng -o4` sobre `/assets/sprites/**/*.png` antes del merge; confirmar que no altera paleta indexada.
- **Fallback Light2D**: si en M4 se agrega algún sprite que ya quiera pipeline `Light2D`, activarlo genera warnings por falta de `_n.png`. Decisión M4: **no activar Light2D**, el pipeline default alcanza.

## 11. Anexo — Prompt estándar para generación IA de sprites pixel art

```
SNES 16-bit pixel art, limited palette, <entity description>,
frame size <WxH>, <N> frames side by side (single horizontal row),
transparent background, clean 1px dark outline pre-baked,
no anti-aliasing, clear readable silhouette,
all frames share the same baseline Y (feet aligned), same canvas origin.

Palette (strict, no colors outside this list):
Neutros: #0d0d1a #1e1e2e #2f2f44 #4a4a66 #7a7a94 #b8b8c8 #ecece4
Piel: #3b2418 #6b3d27 #c48c5c #f0c79c
Azul (player): #1a3a66 #2e6fb5 #4bb0e8 #9fe1f5
Rojo (runner): #5a1a1a #a32727 #e04b3a #f3a54c
Verde (tank): #1a3a1a #2e6b35 #4fa84f #9ee27a
UI: #ffffff #fff14b #ff4b6e
Ambiente: #ffd9a8 #8ca3c8
```

**Placeholders a completar por asset:**
- `<entity description>`: ej "young male brawler in blue jacket, idle ready stance"
- `<WxH>`: 32x48 / 40x48 / 48x48 / 40x56 / 56x56 según tabla spec 05 §11
- `<N>`: 2 / 3 / 4 según estado

**Prompt para normal maps (NO se usa en M4, reservado para M5):**
```
Generate a normal map for the attached pixel art sprite.
Preserve the same dimensions and frame layout.
Use the standard RGB-to-XYZ normal convention (R=X, G=Y, B=Z).
No anti-aliasing. Transparent background.
```

**Checklist de validación por asset (aplicar en Aseprite antes de aceptar):**
1. Dimensiones exactas del frame y del spritesheet (W*N x H).
2. Paleta indexada cargada de §4; confirmar 0 colores fuera.
3. Transparencia alpha (no fondo sólido).
4. Baseline Y idéntica entre estados del mismo actor (onion skin).
5. Outline 1px oscuro presente, sin anti-aliasing.
6. Silueta legible a 100% zoom (no al zoom ×4 de display; leíble también al real canvas size 480×270).
7. Exportar PNG; abrir en el juego vía hot reload; verificar en escena.
