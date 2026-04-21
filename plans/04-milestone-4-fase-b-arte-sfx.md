# OdaEmUp — Plan Milestone 4: Fase B (Arte + SFX)

## 1. Propósito

Completar el set de assets reales que faltan después de G3: **backgrounds**, **FX**, **UI art**, **SFX**, **normal maps del Player** y **música ambient opcional**. Cablear Runner y Tank como reskin en runtime del Player (`setTint` + `setScale` + `timeScale`) usando las constantes de `src/config/graphics.js`. Opcionalmente, si G3 lo valida, **reemplazar el arte Player provisional** por uno definitivo (criatura mutante → humano brawler, u otra iteración) sin tocar el resto del pipeline.

El arte del Player ya está entregado como **provisional** (4 PNGs de 1536×1536 en `/assets/`, ~664 KB totales): `player_idle`, `player_walk`, `player_attack`, `player_death`. **No hay `player_hurt`** (feedback de daño es `setTintFill(TINT_HURT)` en runtime, spec 05 §8). Runner y Tank **no tienen sheets propios** en MVP: reusan los del Player (spec 02 §1, spec 05 §11).

Al cierre (gate G4), el juego se ve y suena como un beat'em up HD pixel-art pero todavía sin HD-2D (parallax avanzado, `Light2D`, post-FX, perspectiva y escala-por-Y se difieren a M5).

## 2. Alcance

### Incluido
- Generación de **normal maps** para 3 sheets del Player (`_idle`, `_walk`, `_attack`). `player_death` queda sin normal map (spec 05 §7).
- Producción de **backgrounds**: `bg_far`, `bg_near`, `ground` (dimensiones en §4 T4.2).
- Producción de **FX**: `hit_spark`, `dust`.
- Producción de **UI art**: `hud_heart`, `arrow_next`.
- Producción / curaduría de **6 SFX WAV**: `swing`, `hit`, `player_hurt`, `enemy_death`, `wave_start`, `game_over`.
- **Música ambient opcional**: `bgm_main.ogg`, ≤ 1 MB, loop 1–2 min.
- **Wiring de Runner/Tank** como reskin runtime del Player (`setTint` + `setScale` + `timeScale`) usando `src/config/graphics.js`.
- Actualización del `ASSET_MANIFEST` (`src/config/assets.js`) para reflejar los assets reales, eliminando stubs / TODOs.
- **Opcional (depende de G3)**: reemplazar arte Player provisional por Player definitivo.

### No incluido (va a M5)
- Pipeline `Light2D` activado (los normals se producen pero se consumen en M5).
- Post-FX globales (bloom, chromatic aberration, DOF).
- Parallax avanzado con `scrollFactor` afinado (se mantiene scroll de M3).
- Suelo en perspectiva trapezoidal, escala-por-Y, sombra elíptica.
- High score persistente, música dinámica, menú de opciones.

## 3. Pre-requisitos

- M1, M2 y M3 cerrados. Gate G3 pasado: el juego es jugable end-to-end con placeholders + arte Player provisional.
- **Decisión de G3 registrada**: ¿se mantiene el arte Player provisional (criatura mutante) o se reemplaza por Player humano? Afecta el estilo de los backgrounds (§4 T4.2 y §6 prompt IA).
- Specs leídos: **05 §3, §4, §7, §8, §11, §13, §14**, **08 §3, §7, §8**, **02 §1, §4**.
- Acceso a herramienta de normal maps (CrazyBump, Sprite Illuminator, plugin de Aseprite, o pipeline 3D→normal).
- Banco libre de SFX (freesound.org, kenney.nl) o generador (jsfxr, sfxr, ChipTone).
- Herramienta de audio (Audacity) para normalizar y convertir formato.

## 4. Tareas

### T4.1 — Normal maps del Player (3 sheets)

- **Spec(s):** 05 §7.
- **Archivos producidos** (en `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/`):
  - `player_idle_n.png` (1536×1536, RGB, sin alpha)
  - `player_walk_n.png` (1536×1536, RGB)
  - `player_attack_n.png` (1536×1536, RGB)
- **`player_death` NO lleva normal map**: se reproduce rápido (35 frames @ 24 fps = 1.46 s) y no se beneficia de iluminación dinámica (spec 05 §7).
- **Descripción:** Generar un normal map RGB-to-XYZ para cada uno de los 3 sheets animables del Player que tienen tiempo en pantalla. M5 los consumirá al activar `Light2D`.
- **Método sugerido** (cualquiera sirve, priorizar el más rápido):
  - **CrazyBump**: cargar el diffuse, tune intensity, exportar RGB.
  - **Sprite Illuminator**: generar por frame o por sheet entero.
  - **Plugin Aseprite `NormalMap`**.
  - Si el pipeline 3D→sprite sigue disponible, **re-renderizar con normal pass** (mejor calidad que generación desde 2D).
- **Sub-pasos:**
  1. Por cada sheet, elegir el método y ajustar intensity hasta que las formas volumétricas principales (cabeza, torso, extremidades) se lean sin saturar los detalles pequeños.
  2. Exportar PNG RGB (no RGBA; el normal map no necesita alpha). Mismo tamaño 1536×1536, mismo layout 6×6.
  3. Copiar a `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/` con sufijo `_n`.
  4. Si un sheet pesa > 1 MB, considerar re-exportar como JPG de alta calidad (spec 05 §16 tolera esta optimización para normals) o reducir resolución a 1024² si el lighting no pierde fidelidad (ver §7 Riesgos).
- **Done cuando:** Los 3 PNGs `_n.png` existen en `/assets/` con el mismo grid 6×6 que el diffuse y dimensiones idénticas. Preload los carga sin error. (M4 no activa `Light2D`, así que la validación visual final ocurre en M5.)
- **Estimación: ~3 h.**

### T4.2 — Backgrounds parallax

- **Spec(s):** 05 §5, §11.2.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/bg_far.png` (1280×460, tileable X)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/bg_near.png` (1280×300, tileable X, alpha arriba)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/ground.png` (1280×280, tileable X)
- **Descripción:** Tres fondos planos (sin parallax activo en M4) que en M5 recibirán `scrollFactor` y DOF. Estilo **pixel art HD chunky** matching la estética del Player (provisional o definitivo según decisión G3). Paleta libre coherente a ojo (spec 05 §4 ya no exige paleta indexada).
- **Sub-pasos:**
  1. Usar el prompt IA base del §6 de este plan, adaptando `<entity description>` a cada layer.
  2. `bg_far`: cielo + skyline lejano (o biología mutante lejana si se mantiene el Player criatura). 1280×460.
  3. `bg_near`: edificios cercanos / estructuras con alpha en la parte superior para dejar pasar `bg_far`. 1280×300.
  4. `ground`: textura de suelo con perspectiva **pintada dentro del PNG** (no mesh en M4). 1280×280.
  5. Validar tileabilidad horizontal: duplicar el PNG lado a lado en un editor y confirmar que no haya seam vertical.
  6. Confirmar que al apilar los 3 (far arriba, near en medio con alpha, ground abajo) la composición se ve coherente.
- **Done cuando:** Los 3 PNGs existen, tilean sin seam, y al cargarlos reemplazan los rects de fondo de M3.
- **Estimación: ~3 h.**

### T4.3 — FX spritesheets

- **Spec(s):** 05 §11.3.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/hit_spark.png` (spritesheet 96×96 por frame, 4 frames → total 384×96)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/dust.png` (spritesheet 64×64 por frame, 3 frames → total 192×64)
- **Descripción:** Efectos one-shot que `CombatSystem` y entidades ya disparan por key desde M3. En M4 se reemplazan los placeholders por sprites reales.
- **Sub-pasos:**
  1. `hit_spark`: 4 frames radiales 96×96 — blanco/amarillo → naranja → disipación. Tamaño legible sobre sprites Player de 256×256.
  2. `dust`: 3 frames 64×64 — nube gris clara que se dispersa hacia arriba.
  3. Exportar como spritesheet horizontal (1 fila, N frames side by side), alpha transparente.
- **Done cuando:** Ambos PNGs existen; al conectar un golpe se ve `hit_spark` en el punto de impacto; al caminar deja rastro intermitente de `dust`.
- **Estimación: ~1.5 h.**

### T4.4 — UI art

- **Spec(s):** 05 §11.4, 07 §2.2.
- **Archivos producidos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/hud_heart.png` (28×28, 1 frame)
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/arrow_next.png` (64×64, 1 frame — la animación es un opacity tween en spec 04)
- **Descripción:** Ícono de corazón para HUD (barra de HP) y flecha amarilla del prompt "avanzar a próxima arena" de M3.
- **Sub-pasos:**
  1. `hud_heart`: pixel-art HD del corazón, color rojo/rosa (sugerido `#ff4b6e`), 28×28.
  2. `arrow_next`: flecha amarilla apuntando a la derecha, 64×64, 1 frame. La "animación" es un tween de opacidad 0.3 ↔ 1.0 (definido en spec 04 §7).
  3. Exportar con alpha.
- **Done cuando:** El corazón aparece en HUD de la GameScene y la flecha anima en el prompt de transición de arena.
- **Estimación: ~1 h.**

### T4.5 — SFX (6 tracks)

- **Spec(s):** 08 §8.2, §8.5.
- **Archivos producidos** (en `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/`):
  - `swing.wav` — trigger `PLAYER_ATTACKED`
  - `hit.wav` — trigger `HIT_CONNECTED` (anti-stack)
  - `player_hurt.wav` — trigger `PLAYER_TOOK_DAMAGE`
  - `enemy_death.wav` — trigger `ENEMY_KILLED`
  - `wave_start.wav` — trigger `WAVE_STARTED`
  - `game_over.wav` — trigger `PLAYER_DIED`
- **Descripción:** Reemplazar los bleeps sintéticos del `AudioManager` stub por WAVs curados de freesound.org / kenney.nl o generados con sfxr / jsfxr / ChipTone. Formato obligatorio: **WAV 16-bit mono 22kHz** (spec 08 §8.5).
- **Sub-pasos:**
  1. Seleccionar / generar cada SFX priorizando brevedad (<500 ms salvo `game_over` que puede ser ~1.5 s).
  2. Normalizar a -3 dBFS peak en Audacity (evitar clipping al apilar en AoE).
  3. Convertir a 22kHz mono 16-bit WAV (Audacity → Export → WAV 16-bit PCM, project rate 22050, canal mono).
  4. Nombrar con keys exactas de spec 08 §8.2.
  5. Copiar a `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/sfx/`.
- **Done cuando:** Los 6 WAVs existen, abren sin distorsión, formato correcto (`file <nombre>.wav` confirma 22kHz mono 16-bit), y las keys coinciden con `ASSET_MANIFEST`.
- **Estimación: ~1.5 h.**

### T4.6 — Música ambient (opcional)

- **Spec(s):** 08 §8.4.
- **Archivos producidos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/audio/bgm_main.ogg` (OGG 44.1kHz estéreo, loop perfecto, 1–2 min, **≤ 1 MB**).
- **Descripción:** Loop ambient industrial / post-apocalíptico (o lo que matchee la narrativa de spec 01 rewrite) que corre en `GameScene.create`, se pausa con pausa, y se detiene en `PLAYER_DIED`.
- **Sub-pasos:**
  1. Componer o curar un loop 1–2 min.
  2. Validar que `start == end` sin click (crossfade en Audacity si hace falta).
  3. Exportar a OGG 44.1kHz estéreo, bitrate moderado para quedar ≤ 1 MB.
  4. Copiar a `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/audio/`.
- **Done cuando:** El loop corre en `GameScene`, volumen base 0.3, no clickea en el punto de loop, y pesa ≤ 1 MB.
- **Estimación: ~1 h.**

### T4.7 — Wiring de Runner y Tank como reskin runtime

- **Spec(s):** 02 §1, §4, §7; 05 §4, §11.
- **Archivos tocados:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Enemy.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Runner.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Tank.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/graphics.js`.
- **Descripción:** Aplicar las constantes de `graphics.js` (`TINT_RUNNER`, `TINT_TANK`, `TINT_TANK_WINDUP`) y los scales / timeScale de spec 02 §4 sobre las texturas del Player, sin cargar sheets nuevos.
- **Sub-pasos:**
  1. En `Enemy.js` (base) o en cada subclase: después de crear el sprite con key `player_idle` / `player_walk` / `player_attack` / `player_death`, aplicar:
     - Runner: `sprite.setTint(TINT_RUNNER)`, `sprite.setScale(0.9 * scaleByY)`, en attack `anims.timeScale = 1.27`.
     - Tank: `sprite.setTint(TINT_TANK)`, `sprite.setScale(1.15 * scaleByY)`, en attack `anims.timeScale = 0.60` + tween `TINT_TANK ↔ TINT_TANK_WINDUP` durante los primeros 450 ms.
  2. En hurt: blink alternado entre `TINT_HURT` y el tint base del tipo (spec 02 §4, no se pierde el tint de reskin).
  3. En death: reproducir `player-death` con `setTint` del tipo aplicado encima (spec 02 §4).
  4. Test manual: spawnar un Runner y un Tank en GameScene y confirmar visualmente que se distinguen del Player (color distinto + tamaño distinto + velocidad distinta de attack).
- **Done cuando:** Runner y Tank se ven claramente distintos del Player sin cargar sheets propios, el tell amarillo del Tank funciona, y grep en `/assets/` no muestra ningún `runner_*.png` ni `tank_*.png`.
- **Estimación: ~1 h.**

### T4.8 — (Opcional, post-G3) Reemplazo de arte Player provisional por Player definitivo

- **Spec(s):** 05 §11.1, §13.
- **Aplica solo si G3 decidió reemplazar** la criatura mutante provisional por un Player definitivo (humano brawler u otra iteración).
- **Archivos producidos** (sobrescriben los provisionales en `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/`):
  - `player_idle.png`, `player_walk.png`, `player_attack.png`, `player_death.png`
  - Mismo formato: 1536×1536 PNG RGBA, grid 6×6, celdas 256×256, 35 frames (0–34), celda 36 vacía.
- **Descripción:** Re-generar los 4 sheets con el estilo definitivo. Si se hace, **T4.1 (normal maps) se debe repetir** sobre los nuevos diffuses. **T4.2 (backgrounds) debe matchear** el estilo nuevo.
- **Sub-pasos:**
  1. Usar el prompt IA del §6 con `<entity description>` del Player definitivo.
  2. Validar grid 6×6 y celda 36 vacía por cada sheet.
  3. Copiar a `/assets/` sobrescribiendo los provisionales.
  4. Re-disparar T4.1 sobre los nuevos sheets.
  5. Si T4.2 ya estaba hecho, evaluar si la coherencia visual se sostiene; si no, re-disparar T4.2.
- **Done cuando:** Los 4 sheets finales cargan en el juego, las animaciones corren igual (mismo frame count), el reskin Runner/Tank se sigue leyendo, y los normal maps nuevos están en disco.
- **Estimación: 8–12 h si aplica.** **No entra en el budget base de M4.**

## 5. Estimación de horas

| Bloque | Tareas | Tiempo estimado |
|--------|--------|-----------------|
| Normal maps Player | T4.1 | ~3 h |
| Backgrounds (3 PNGs) | T4.2 | ~3 h |
| FX | T4.3 | ~1.5 h |
| UI art | T4.4 | ~1 h |
| SFX (6 WAVs) | T4.5 | ~1.5 h |
| Música (opcional) | T4.6 | ~1 h |
| Wiring Runner/Tank reskin | T4.7 | ~1 h |
| **Total base (T4.1–T4.7)** | | **~10–14 h** |
| Reemplazo Player (si G3) | T4.8 | +8–12 h (no incluido en base) |

**Justificación del aumento (antes 6–8 h, ahora 10–14 h):** los normal maps de sheets grandes (1536²) llevan más tiempo por iteración visual aunque sean solo 3 (en vez de 9). La producción de backgrounds también sube porque son 1280 px de ancho (no 480) y deben matchear la estética HD chunky del Player. El wiring de Runner/Tank se agrega como tarea propia (antes estaba diluido).

## 6. Prompt IA estándar — arte HD chunky pixel-art

Estilo objetivo: **HD chunky pixel-art, Dead Cells / Blasphemous**, pipeline 3D→sprite cuando sea posible. El provisional del Player establece la línea base (criatura orgánica, pixels grandes, texturas HD, paleta libre coherente, alpha suave).

**Prompt base (sheets de personaje, si se ejecuta T4.8 o cualquier personaje nuevo):**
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

**Prompt para backgrounds (T4.2):**
```
HD chunky pixel art background, Dead Cells / Blasphemous style,
matching the protagonist aesthetic: <describir el Player provisional o definitivo,
ej: "organic mutant creature, warm fleshy tones" o "post-apocalyptic human brawler">.
Setting: industrial / post-apocalyptic cityscape (or the narrative of spec 01 rewrite).
Layer: <bg_far | bg_near | ground>.
Dimensions: <1280x460 | 1280x300 | 1280x280>, tileable horizontally.
Free cohesive palette with richer tones, soft alpha edges where applicable,
no anti-aliasing, chunky pixels. No foreground characters.
```

**Prompt para normal maps (T4.1):**
```
Generate a normal map for the attached sprite sheet.
Preserve exact dimensions (1536x1536) and 6x6 frame layout.
Use standard RGB-to-XYZ normal convention (R=X, G=Y, B=Z).
No anti-aliasing. RGB output (no alpha needed).
Tune intensity so main volumetric forms read clearly without
saturating small details.
```

**Nota sobre coherencia visual:** si se mantiene el Player provisional (criatura mutante), los backgrounds deben tirar a **biopunk / orgánico / post-apocalíptico**. Si G3 reemplaza al Player por humano urbano, ajustar el prompt de backgrounds hacia **cityscape / industrial**. La decisión de G3 precede a T4.2.

## 7. Criterios de aceptación (Gate G4)

- [ ] Todos los assets listados en §4 están en `/Users/ignaciocastro/Odaclick/OdaEmUp/assets/` **flat** (ver spec 08 §3; convención `snake_case`, SFX bajo `/sfx/`, música bajo `/audio/`).
- [ ] `ASSET_MANIFEST` en `src/config/assets.js` (alias `assetManifest.js` según spec 08) lista todos los assets reales: 4 diffuses del Player, 3 normals (`_idle_n`, `_walk_n`, `_attack_n`), 3 backgrounds, 2 FX, 2 UI, 6 SFX, + opcional `bgm_main.ogg`. **Sin stubs ni `// TODO M4`.**
- [ ] **Runner y Tank se distinguen visualmente del Player** en juego: color distinto (tint), tamaño distinto (scale 0.9 vs 1.15), velocidad de attack distinta (timeScale 1.27 vs 0.60). Validación de T4.7.
- [ ] El **Tank muestra el tell amarillo** (`TINT_TANK_WINDUP`) durante los 450 ms iniciales del ataque.
- [ ] **SFX suena en los 6 eventos**: `swing` al atacar, `hit` al conectar (sin apilar en AoE), `player_hurt` al recibir daño, `enemy_death` al matar, `wave_start` al empezar oleada, `game_over` al morir.
- [ ] (Si T4.6) `bgm_main.ogg` corre en loop en GameScene, se pausa con pausa, se detiene en game over, pesa ≤ 1 MB.
- [ ] Feedback de daño: `setTintFill(TINT_HURT)` intermitente + hitstop 100 ms + knockback 20 px durante i-frames 600 ms (spec 05 §8). **No hay sheet `player_hurt`.**
- [ ] No hay sheets `runner_*.png` ni `tank_*.png` en `/assets/` (reskin runtime verificado).
- [ ] 60 fps estables durante 1 min de gameplay continuo con todos los assets cargados.
- [ ] **Bundle**: `npm run build` produce `dist/` con **JS/CSS < 1.5 MB** y **`dist/assets/` < 10 MB** (nuevo budget post-M4 por tamaño de sheets 1536² + normals; ver ORCHESTRATOR §11).
- [ ] `grep scene.sound.play` solo matchea `AudioManager.js`.
- [ ] `grep makePlaceholderTexture` no aparece usado en el código gameplay.

## 8. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| **Arte Player provisional (criatura mutante) no matchea backgrounds** → inconsistencia visual general | G3 decide **antes de empezar T4.2** si el Player se reemplaza (T4.8) o se mantiene. T4.2 se inicia solo después de esa decisión. Si se mantiene provisional, prompts de background tiran a biopunk / orgánico; si se reemplaza, tiran a cityscape / industrial. |
| **Normal maps de sheets 1536² son grandes** (cada uno ~2.5 MB como PNG RGB, ~7.5 MB los 3) → infla el bundle | Opciones (por orden de preferencia): 1) **comprimir con `oxipng -o4`**; 2) **re-exportar como JPG de alta calidad** (normal map tolera compresión lossy moderada); 3) **reducir a 1024×1024** si el lighting de M5 no pierde fidelidad perceptible. |
| Estilo de backgrounds no matchea el HD chunky del Player | Prompt base fijo (§6) + iterar el primero (`bg_far`) hasta que matchee, luego replicar tono en los otros 2. Validación side-by-side con el Player en escena antes de aceptar. |
| Tileabilidad rota en `bg_far/bg_near/ground` | Test obligatorio: duplicar horizontalmente en editor. Si hay costura, filtro offset + retoque manual. |
| SFX normalizados mal → clipping al apilar en AoE | Normalizar a **-3 dBFS peak** (no 0). Anti-stack de `hit` ya reduce riesgo (`AudioManager` spec 08 §8.1). Probar AoE con 3+ enemigos. |
| `bgm_main.ogg` rompe presupuesto > 1 MB | Bajar bitrate OGG (Vorbis q3 o q4) y/o acortar loop a 60 s. Si sigue sin entrar, diferir a M5 (es opcional). |
| Reskin runtime Runner/Tank se ve débil en playtest (no se distinguen bien del Player) | Subir separación de hue entre `TINT_RUNNER` y `TINT_TANK`. Subir el delta de scale (0.85 vs 1.20). Último recurso: generar sheets propios (fuera de alcance M4; spec 02 §7 ya lo contempla como "si en playtest no funciona"). |
| Ejecutar T4.8 (reemplazo de Player) dispara re-trabajo sobre T4.1 y T4.2 | T4.8 se decide **antes** de empezar T4.1 y T4.2. Si se decide reemplazar, el orden de ejecución es T4.8 → T4.1 → T4.2 → resto. |

## 9. Hand-off a M5

Al cerrar M4, M5 recibe:
- **3 normal maps** (`player_idle_n`, `player_walk_n`, `player_attack_n`) listos para activar `Light2D` (spec 05 §7). `player_death` queda sin normal y usa pipeline estándar.
- **Backgrounds planos** (`bg_far`, `bg_near`, `ground`) listos para recibir `scrollFactor` avanzado (×0.2 y ×0.6) y blur DOF por capa (spec 05 §5, §9).
- **`ground.png`** con perspectiva pintada, listo para ser deformado por mesh o filas con scale X en M5.
- **`AudioManager`** productivo; M5 puede sumar stingers sin tocar arquitectura.
- **HUD** sin sombra elíptica bajo entidades (M5 agrega `Ellipse` negro alpha 0.4 en capa `ground`, spec 05 §8).
- Flag global sugerida: `window.DEBUG_FX = { bloom, ca, dof, light2d, parallax, perspective }`, todos `false` al entrar M5 (criterio spec 05 §15 "se puede desactivar").

## 10. Pendientes / decisiones abiertas

- **T4.8 (reemplazo Player)**: decisión G3 explícita antes de iniciar T4.1 y T4.2. Si no se decide, asumir "mantener provisional" y seguir.
- **Normal map de `bg_near`**: spec 05 §11.2 lo marca como "opcional". Decisión M4: **no generar**. Si M5 lo necesita, se produce ahí.
- **`advance_hint.wav`**: opcional MVP, decidir según exista el prompt de transición en M3.
- **Bitmap font**: no entra en M4. HUD usa `scene.add.text` con monospace (pendiente M5 o M4.5).
- **Optimización PNGs**: correr `oxipng -o4` sobre todos los PNGs de `/assets/` al cerrar M4. Confirmar que el bundle queda < 10 MB.

## 11. Ejecución con subagentes (contexto aislado)

M4 es **altamente paralelizable**: casi todas las tareas son producción de archivos independientes.

### Ola 1 — Preparación (secuencial, 1 worker)
- Verificar decisión G3 sobre T4.8.
- Si G3 = reemplazar → disparar T4.8 antes que cualquier otra tarea.
- Actualizar `src/config/assetManifest.js` con las entries finales (ver spec 08 §7).

### Ola 2 — Producción de assets (paralelo, hasta 5 flujos)
- **T4.1** — Normal maps del Player.
- **T4.2** — Backgrounds (bg_far, bg_near, ground).
- **T4.3** — FX (hit_spark, dust).
- **T4.4** — UI art (hud_heart, arrow_next).
- **T4.5** — SFX (6 WAVs).
- **T4.6** — Música (opcional, paralelo también).

Cada uno toca archivos distintos, cero dependencias entre sí.

### Ola 3 — Integración (secuencial, 1 worker)
- **T4.7** — Wiring Runner/Tank reskin. Requiere sheets del Player ya cargados (ya están desde M3 como provisional, o desde T4.8 si se reemplazó).
- Refactor final de `PreloadScene` para que cargue los normals + backgrounds + FX + UI + SFX + música desde el manifest actualizado.

### Ola 4 — Validación (secuencial, 1 worker)
- Playtest integral contra el checklist de §7.
- Bundle size check (`npm run build`, inspeccionar `dist/`).
- Grep de `makePlaceholderTexture` y `scene.sound.play` fuera de `AudioManager`.

### Ganancia esperada
Ejecución secuencial base (T4.1–T4.7): 10–14 h.
Con 3–4 flujos paralelos en Ola 2: **5–7 h wall-clock**. El cuello es la iteración visual de backgrounds hasta que matcheen el estilo del Player.
