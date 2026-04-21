# OdaEmUp — Plan Milestone 5: Fase C (HD-2D pass)

## 1. Objetivo
Transformar el look plano de M4 en una estética fake HD-2D tipo Octopath Traveler aplicando sobre el juego ya funcional tres capas visuales: profundidad (escala-por-Y + sombra por hitbox), luz 2D (Light2D con ambiente + luz follow Player + normal maps por entidad con fallback seguro) y post-FX (Bloom + Chromatic Aberration + DOF leve).

**Pivot de escala (crítico):** todo el cálculo HD-2D se recalibra al nuevo baseline visual:
- **Canvas 1280×720** (antes 480×270).
- **Player 256×256 por frame** (antes 32×48).
- Los parámetros originales (bloom, CA, DOF, sombra) a esa nueva escala producen overblow. Los nuevos valores están consolidados en T5.0 y son fuente de verdad para todo M5. Specs 05 y 08 ya fueron reescritos con estos valores.

El gameplay NO cambia: toda la intervención es visual, se monta detrás de un toggle de debug para comparar on/off y desactivable progresivamente si el framerate cae.

## 2. Alcance

### Incluido
- Recalibración HD-2D al baseline HD (canvas 1280×720, Player 256px).
- Bloom post-FX con valores recalibrados (`blurStrength 0.4, strength 0.25, steps 6`).
- Chromatic Aberration con offset 0.15 px en escena normal y bump a 0.4 px durante hitstop.
- DOF simulado por distancia Y al walkable center: far 3.5 px, near 1.2 px.
- Light2D: pipeline activado + 1 luz ambient + 1 luz follow Player (point). Luces puntuales opcionales para spark de golpe (150 ms).
- Normal maps para el Player (3 sheets: idle/walk/attack). Hurt y death usan pipeline estándar (fallback limpio).
- Sombra elíptica por-actor, definida desde el **hitbox lógico** (no desde el displayWidth): `shadowWidth = actor.body.width * 0.8`, `shadowHeight = actor.body.width * 0.2`. Con `body.width ≈ 48 px` da sombra ~38×10.
- Escala-por-Y: `scale = 0.85 → 1.0` mapeando linealmente `y ∈ [440, 700]`. La sombra escala con la figura (la fórmula es adimensional y se preserva).
- Toggle "HD-2D off" para fallback de performance (opcional en menú de pausa, obligatorio como flag de debug).

### No incluido (fuera de MVP)
- CRT / scanlines shader.
- Múltiples luces dinámicas complejas (solo 1 ambient + 1 follow + puntuales cortas de FX).
- Reflejos en el suelo.
- Partículas volumétricas (humo, niebla densa).
- DOF "real" basado en depth buffer.
- Normal maps para estados `hurt` / `death` (fallback a pipeline estándar).
- Normal maps de enemigos en esta fase (se revalida post-MVP).
- Outline runtime genérico (ya va pre-bakeado desde M4).

## 3. Pre-requisitos
- M1, M2, M3, M4 completados.
- G3 pasó: arte del Player definitivo congelado.
- M4 cerró con los 3 normal maps del Player generados (`player_idle_n.png`, `player_walk_n.png`, `player_attack_n.png`, 1536² RGB).
- Juego playable con arte pixel + SFX reales (M4) y bitmap font.
- Canvas 1280×720 confirmado en `src/config/game.js`.
- Renderer WebGL confirmado (`type: Phaser.WEBGL`).
- `cameras.main` y `uiCam` ya separadas desde M2/M4 (spec 04 §6.2).
- Specs leídos: `specs/05-graphics.md` y `specs/08-project-structure.md` (ambos reescritos con los valores de esta recalibración; son fuente de verdad).

## 4. Tareas

### Tarea 5.0 — Recalibrar parámetros HD-2D al baseline HD
- **Spec(s):** 05 (reescrito), 08 (reescrito).
- **Archivos:**
  - `src/config/graphics.js` (o donde vivan los post-FX)
- **Descripción:** Antes de tocar cualquier efecto, consolidar en un único lugar los valores HD-2D recalibrados. **Justificación:** los valores originales del spec 05 fueron calibrados para canvas 480×270 con sprites de 32 px. A 1280×720 con sprites de 256 px, los mismos números producen overblow (bloom lechoso, CA chillona, DOF irreconocible, sombras del tamaño del sprite). Esta tarea deja los deltas centralizados para que T5.1–T5.6 solo los consuman.
- **Sub-pasos:**
  1. Crear/actualizar `src/config/graphics.js` con el siguiente `HD2D_DEFAULTS`:
     - `BLOOM = { blurStrength: 0.4, strength: 0.25, steps: 6, color: 0xffffff }` (antes: `blurStrength:1, strength:0.4, steps:4`).
     - `CA = { offsetNormal: 0.15, offsetHitstop: 0.4, hitstopDurationMs: 100 }` (px; antes: "leve" sin calibrar).
     - `DOF = { farBlurPx: 3.5, nearBlurPx: 1.2 }` (escalado ~2.3× respecto a M4).
     - `SHADOW = { widthFactor: 0.8, heightFactor: 0.2, alpha: 0.4, color: 0x000000 }` — la sombra se deriva de `actor.body.width`, NO de `displayWidth`.
     - `SCALE_BY_Y = { yMin: 440, yMax: 700, scaleMin: 0.85, scaleMax: 1.0 }` (fórmula adimensional, no cambia respecto a M4 conceptualmente, solo los Y bounds).
  2. Comentario en el header del archivo documentando la justificación de la recalibración y que cualquier edición a estos valores debe reflejarse en spec 05.
  3. Exportar un único `HD2D_DEFAULTS` consumido por todas las tareas siguientes.
  4. Test visual inicial: correr el juego con un stub de bloom (strength 0.25) y validar a ojo que NO lava la escena. Si lava, ajustar aún más abajo y documentar.
- **Done cuando:**
  - [ ] `HD2D_DEFAULTS` exportado con los 5 bloques (BLOOM, CA, DOF, SHADOW, SCALE_BY_Y).
  - [ ] Comentario en cabecera explica el pivot (480→1280, 32→256).
  - [ ] Al menos un smoke test visual con bloom aplicado confirma que la escena no se lava.
- **Estimación:** **~1.5 h** (incluye validación visual).
- **Commit sugerido:** `chore(m5): recalibrar parámetros HD-2D al baseline 1280x720`.

### Tarea 5.1 — Bloom vía post-FX pipeline
- **Spec(s):** 05 §9 (post-FX), 05 reescrito (valores recalibrados).
- **Archivos:**
  - `src/scenes/GameScene.js`
- **Descripción:** Aplicar Bloom sobre `cameras.main` consumiendo `HD2D_DEFAULTS.BLOOM`. Puede ser `postFX.addBloom` (built-in de Phaser 3.60+) o combinación `BlurFX + BrightnessContrast` si el plan original lo especifica. Usar los valores recalibrados — **no** los del spec viejo.
- **Sub-pasos:**
  1. En `GameScene.create()`, tras setup de cámaras: `this.bloom = this.cameras.main.postFX.addBloom(BLOOM.color, 1, 1, BLOOM.blurStrength, BLOOM.strength, BLOOM.steps)`.
  2. Confirmar que `uiCam.postFX` queda vacío (UI sin bloom).
  3. Wire-up al flag `hdPass`: al apagar, `this.cameras.main.postFX.remove(this.bloom)`; al encender, re-agregar con los mismos valores.
  4. Iterar visualmente: highlights de ataque y hit spark deben glowear sin lavar la escena base.
- **Done cuando:**
  - [ ] Bloom aplicado solo a `cameras.main`.
  - [ ] Highlights destacan; la escena NO se ve lechosa.
  - [ ] UI se mantiene nítida.
  - [ ] Toggle `hdPass` enciende/apaga limpio.
- **Estimación:** **~2 h**.
- **Commit sugerido:** `feat(m5): bloom recalibrado en camara principal`.

### Tarea 5.2 — Chromatic Aberration
- **Spec(s):** 05 §9 (paso 2), 05 reescrito (offsets).
- **Archivos:**
  - `src/shaders/chromaticAberration.js` (nuevo, si custom)
  - `src/config/game.js` (registrar pipeline si custom)
  - `src/scenes/GameScene.js`
- **Descripción:** CA shader custom o built-in. Offset **0.15 px** en escena normal. Bump a **0.4 px** durante hitstop/impacto por 100 ms y luego volver al baseline con un tween rápido.
- **Sub-pasos:**
  1. Implementar pipeline `ChromaticAberration` extendiendo `Phaser.Renderer.WebGL.Pipelines.PostFXPipeline` (o usar built-in si existe en la versión de Phaser fijada).
  2. Fragment shader base (sample R, G, B con offsets horizontales proporcional a `u_intensity`):
     - r = `texture(uv - vec2(u_intensity, 0)).r`
     - g = `texture(uv).g`
     - b = `texture(uv + vec2(u_intensity, 0)).b`
  3. Exponer `u_intensity` configurable. Calcular a partir del offset en píxeles: `u_intensity = offsetPx / canvasWidth` (para 0.15 px a 1280 → `≈0.000117`).
  4. En `GameScene.create()`: `this.cameras.main.setPostPipeline('ChromaticAberration')` y setear intensidad a `CA.offsetNormal`.
  5. Bus listener `'hitstop-start'` → tween `u_intensity` → `CA.offsetHitstop` en ~20 ms, hold `CA.hitstopDurationMs`, tween de vuelta a `CA.offsetNormal`.
  6. Respetar `hdPass` off: `cameras.main.resetPostPipeline()`.
- **Done cuando:**
  - [ ] CA visible en bordes (no llamativa) en escena normal.
  - [ ] Durante hit (y solo durante 100 ms) la CA se intensifica notablemente.
  - [ ] Sin errores de compilación en consola.
  - [ ] UI (en `uiCam`) no recibe CA.
- **Estimación:** **~2 h**.
- **Commit sugerido:** `feat(m5): chromatic aberration con bump en hitstop`.

### Tarea 5.3 — DOF (depth of field) simulado
- **Spec(s):** 05 §9 (paso 3), 05 reescrito (radios).
- **Archivos:**
  - `src/scenes/GameScene.js`
  - `src/world/Ground.js` o wherever walkable se defina
- **Descripción:** DOF simulado por blur condicional según distancia Y al walkable center. La franja Y media (sharp band) queda nítida; los extremos `yMin=440` y `yMax=700` quedan levemente blurred. Far (cerca de `yMin`) **3.5 px**, near (cerca de `yMax`) **1.2 px**.
- **Sub-pasos:**
  1. Calcular `walkableCenter = (yMin + yMax) / 2 = 570`.
  2. Dividir el walkable en 3 bandas: band near (y cerca de 700), band mid (sharp, centrado en 570), band far (y cerca de 440).
  3. Aplicar `postFX.addBlur` condicionalmente por layer o por actor según la banda. Opción simpler (preferida): 2 layers con blur fijo — `farLayer` con blur 3.5, `nearLayer` con blur 1.2, `midLayer` sin blur. Entidades se asignan al layer según su Y en cada frame (o se agrupan por Y al spawn).
  4. Respetar `hdPass` off: `layer.postFX.clear()` en far y near.
  5. Validar que `ground` (excepto extremos) y entidades en la sharp band queden nítidas.
- **Done cuando:**
  - [ ] Entidades en la franja Y media se ven nítidas.
  - [ ] Entidades cerca de `yMin` tienen blur ~3.5 px, cerca de `yMax` blur ~1.2 px.
  - [ ] UI sin blur.
  - [ ] Toggle `hdPass` off revierte todo a nítido.
- **Estimación:** **~2 h**.
- **Commit sugerido:** `feat(m5): DOF simulado por distancia al walkable center`.

### Tarea 5.4 — Light2D + normal maps del Player
- **Spec(s):** 05 §7.
- **Archivos:**
  - `src/scenes/PreloadScene.js`
  - `src/scenes/GameScene.js`
  - `src/entities/Player.js`
  - `src/utils/lighting.js` (nuevo, helper)
  - `src/config/assetManifest.js`
- **Descripción:** Activar pipeline `Light2D` de Phaser 3. Cargar los 3 normal maps del Player (ya generados en M4) y asociarlos a los sprites correspondientes. Configurar 1 luz ambient (tinte de escena) + 1 luz **follow Player** (tipo point). Opcionalmente, spark de golpe dispara una luz puntual corta (150 ms).
- **Sub-pasos:**
  1. En `PreloadScene.preload()`: cargar `player_idle_n.png`, `player_walk_n.png`, `player_attack_n.png` como spritesheets con mismo frame layout que los diffuses.
  2. En `PreloadScene.create()`, asociar cada normal a su diffuse vía `textures.get(key).dataSource.push(textures.get(key+'_n').getSourceImage())` (API Phaser 3.80+).
  3. En `GameScene.create()`:
     - `this.lights.enable()`.
     - `this.lights.setAmbientColor(0x4a4a66)` (1 ambient, tinta la escena).
     - `this.playerLight = this.lights.addLight(0, 0, 400, 0xffd9a8, 1.0)` (follow Player).
  4. En `Player.update()`: `this.scene.playerLight.setPosition(this.x, this.y)`.
  5. En `Player` constructor: helper `applyLightPipeline(sprite, 'player_idle')` → si `textures.exists('player_idle_n')` setear pipeline `Light2D`; si no, fallback limpio.
  6. Hurt y death: **no** setear pipeline Light2D (usan fallback estándar intencionalmente, evitando flashes raros al morir).
  7. Opcional: bus listener `'hit-spark'` → `lights.addLight(x, y, 80, 0xffffff, 2.0)` y autodestruir a los 150 ms.
  8. `hdPass` off: `this.lights.active = false` y `sprite.resetPipeline()` en todos los estados.
- **Done cuando:**
  - [ ] `this.lights` activo con ambient + 1 follow Player.
  - [ ] Player se ve tintado por la luz cálida; al moverse, un lado se ilumina diferente del otro.
  - [ ] Hurt/death se pintan con pipeline estándar sin crashear.
  - [ ] Spark de golpe (si implementado) emite luz puntual de 150 ms.
  - [ ] Toggle `hdPass` off → pipeline estándar, sin luces.
- **Estimación:** **~3 h**.
- **Commit sugerido:** `feat(m5): Light2D + normal maps del Player con fallback`.

### Tarea 5.5 — Sombra elíptica por-actor (basada en hitbox)
- **Spec(s):** 05 §8 (sombra), 05 reescrito (desacople del hitbox).
- **Archivos:**
  - `src/entities/Player.js`
  - `src/entities/Enemy.js` (base)
- **Descripción:** Sombra elíptica **desacoplada del ancho visual del sprite** — definida como función del hitbox lógico. Con `actor.body.width ≈ 48 px`: sombra ~38×10 (antes el cálculo basado en `displayWidth` daba 204×64, inviable al pasar de sprites 32 px a 256 px).
- **Sub-pasos:**
  1. En constructor del actor, tras setear body: `const w = this.body.width * SHADOW.widthFactor; const h = this.body.width * SHADOW.heightFactor; this.shadow = scene.add.ellipse(this.x, this.body.bottom, w, h, SHADOW.color, SHADOW.alpha)`.
  2. Posición por frame: `this.shadow.x = this.x; this.shadow.y = this.body.bottom` (bajo los pies del hitbox, no del sprite).
  3. La sombra **escala con la escala-por-Y** del actor: `this.shadow.scaleX = this.scaleX; this.shadow.scaleY = this.scaleY`. Así la sombra encoge/crece coherente con la figura al variar Y.
  4. Depth: setear `shadow.setDepth(this.y - 1)` para que quede bajo el actor pero sobre el suelo.
  5. En `destroy()`: `this.shadow.destroy()` (no dejar sombras huérfanas al morir un enemigo).
  6. `hdPass` off: `shadow.visible = false`.
- **Done cuando:**
  - [ ] Cada actor tiene sombra ~38×10 a escala base (no del tamaño del sprite 256 px).
  - [ ] La sombra se posiciona bajo el hitbox, no bajo la imagen completa.
  - [ ] La sombra escala junto con la escala-por-Y y NO colapsa a 0 (scale mínimo 0.85 → sombra ~32×8 mínimo).
  - [ ] Al morir un enemigo su sombra se destruye.
- **Estimación:** **~1 h**.
- **Commit sugerido:** `feat(m5): sombra elíptica derivada del hitbox logico`.

### Tarea 5.6 — Escala-por-Y
- **Spec(s):** 05 §6 (fórmula).
- **Archivos:**
  - `src/utils/depth.js`
  - `src/entities/Player.js`
  - `src/entities/Runner.js`
  - `src/entities/Tank.js`
- **Descripción:** Función `computeActorScale(y)` que mapea linealmente `y ∈ [440, 700]` a `scale ∈ [0.85, 1.0]`. Aplicar en `update()` del Player y cada enemigo. La fórmula es adimensional y no cambia con el pivot; solo los bounds `yMin/yMax` reflejan el canvas 1280×720.
- **Sub-pasos:**
  1. En `src/utils/depth.js` exportar:
     ```
     export function computeActorScale(y, cfg = SCALE_BY_Y) {
       const t = Phaser.Math.Clamp((y - cfg.yMin) / (cfg.yMax - cfg.yMin), 0, 1);
       return cfg.scaleMin + t * (cfg.scaleMax - cfg.scaleMin);
     }
     ```
  2. En `Player.update()`, `Runner.update()`, `Tank.update()`: `this.setScale(computeActorScale(this.y))`.
  3. La escala NO toca el `body` de arcade physics (hitbox se mantiene en coordenadas lógicas, el combate no cambia).
  4. Setear `depth = y` para el orden render correcto.
  5. `hdPass` off: forzar `setScale(1.0)`.
- **Done cuando:**
  - [ ] Al caminar de y=700 a y=440, el actor se achica de 1.0 a 0.85 linealmente.
  - [ ] Los hitboxes siguen conectando igual que en M4 (el combate no se rompe).
  - [ ] `hdPass` off → scale 1.0.
- **Estimación:** **~1 h**.
- **Commit sugerido:** `feat(m5): escala-por-Y en Player + enemigos`.

### Tarea 5.7 — Polish + performance pass
- **Spec(s):** 05 §9 (budget), 05 §15 (criterios de aceptación).
- **Archivos:**
  - `src/scenes/GameScene.js`
  - `src/scenes/PauseScene.js` (si existe y se suma el toggle visible)
  - `plans/05-milestone-5-fase-c-hd2d.md` (documentar tabla de FPS)
- **Descripción:** Cerrar el milestone con un benchmark y un toggle de usuario (opcional) para desactivar HD-2D como fallback de performance.
- **Sub-pasos:**
  1. Medir FPS en 3 escenarios: M4 plano / M5 completo / M5 con HD-2D off.
  2. Target: desktop ≥ 60 fps, mobile low-end ≥ 30 fps, con oleada grande (8+ enemigos).
  3. Documentar los 3 números en una tabla en este mismo plan (sección Riesgos si procede).
  4. Orden de fallback si hay caída: apagar DOF → CA → Bloom → Light2D (ya implementado en el toggle `hdPass` de T5.4).
  5. **Opcional:** agregar toggle visual "HD-2D: ON/OFF" en menú de pausa que mapee a `registry.hdPass`. Si no se incluye visible, el flag queda solo en debug (`F1` o `?debug=1`).
  6. Validar bundle: JS < 1.5 MB, assets totales < 10 MB (incluyendo +2.5 MB de los 3 normal maps 1536² RGB).
- **Done cuando:**
  - [ ] Tabla de FPS documentada en este plan.
  - [ ] Desktop ≥ 60 fps sostenidos en oleada grande con HD-2D ON, o documentado qué se bajó para lograrlo.
  - [ ] Mobile low-end ≥ 30 fps con HD-2D ON, o toggle OFF lo lleva a 30+.
  - [ ] Bundle dentro del budget.
- **Estimación:** **~2 h**.
- **Commit sugerido:** `chore(m5): benchmark FPS + toggle HD-2D off opcional`.

## 5. Dependencias
- **M4 completo**: normal maps del Player (`player_idle_n.png`, `player_walk_n.png`, `player_attack_n.png`) existen en `assets/` y el art base está estable y congelado.
- **G3 pasó**: la decisión del arte final del Player está tomada — no se va a regenerar nada mid-M5.
- Canvas 1280×720 y Player 256 px están ya reflejados en `src/config/game.js` (validado en T5.0).

## 6. Criterios de aceptación del milestone (Gate G5)
- [ ] Look HD-2D on/off togglable vía flag de debug (`hdPass`, F1 o `?debug=1`).
- [ ] FPS target alcanzado: desktop ≥ 60 fps, mobile low-end ≥ 30 fps, con oleada grande y HD-2D ON.
- [ ] No hay artefactos visuales:
  - Sin pixel shimmer al aplicar escala-por-Y.
  - Sin halo de bloom excesivo (la escena NO se lava).
  - Sin CA chillona en escena normal (sólo sutil + bump en hitstop).
  - Sombra alineada bajo los pies del hitbox, no bajo el ancho del sprite.
  - Sombra NO colapsa a 0 al scale mínimo.
- [ ] Bundle JS < 1.5 MB.
- [ ] Assets totales < 10 MB (los 3 normal maps 1536² RGB pesan ~2.5 MB y entran en el budget).
- [ ] Player con Light2D + normal maps visible (tinte direccional varía al moverse).
- [ ] Hurt y death del Player funcionan con pipeline estándar sin crashear.
- [ ] Toggle HD-2D off revierte todo (bloom, CA, DOF, Light2D, sombras, escala-por-Y) al look M4 sin artefactos.

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Post-FX pipeline (bloom + CA + DOF + Light2D apilados) sobrecarga GPU en mobile low-end | Toggle `hdPass` off documentado como fallback. Orden de degradación: DOF → CA → Bloom → Light2D. Validado en T5.7. |
| Shadow scale conflict con escala-por-Y: la sombra podría colapsar a 0 o desalinearse con los pies | Scale mínimo 0.85 garantiza sombra ~32×8 (nunca 0). Posición anclada a `body.bottom`, no a `displayHeight`. Test explícito en T5.5. |
| Normal maps mal generados → lighting plano o artefactos | Validación visual ya debía hacerse en T4.1 (M4); si aquí se detecta problema, regenerar y documentar. Fallback: sin pipeline Light2D el Player queda con iluminación ambiente solamente. |
| Parámetros HD-2D recalibrados siguen lavando la escena a 1280×720 | T5.0 incluye smoke test visual obligatorio. Si aún lava, bajar `BLOOM.strength` a 0.2 y documentar. |
| Pipeline Light2D sin normal map en hurt/death puede pintar el sprite negro en algunas versiones de Phaser | Fallback explícito: no se setea Light2D en hurt/death; se usa pipeline estándar intencionalmente. |
| Toggle rápido de `hdPass` duplica pipelines o FX | `applyHdPass(on)` idempotente: siempre limpia antes de reaplicar. |
| CA durante hitstop intensifica tanto que marea | Offset máximo `0.4 px` ya validado como "notorio pero no mareante". Duración 100 ms es breve. Si chirría, bajar a 0.3 px. |

## 8. Estimación

| Bloque | Tareas | Tiempo estimado |
|--------|--------|-----------------|
| Recalibración HD-2D | 5.0 | 1.5 h |
| Bloom | 5.1 | 2 h |
| Chromatic Aberration | 5.2 | 2 h |
| DOF | 5.3 | 2 h |
| Light2D + normal maps | 5.4 | 3 h |
| Sombra elíptica | 5.5 | 1 h |
| Escala-por-Y | 5.6 | 1 h |
| Polish + perf pass | 5.7 | 2 h |
| **Total** | **8 tareas** | **~14.5 h (rango 12–15 h)** |

## 9. Pendientes/decisiones abiertas
- **¿Toggle HD-2D visible en menú de pausa (user-facing) o solo debug?** Por ahora solo debug; el visible queda opcional en T5.7. Reabrir si el benchmark muestra que mobile low-end necesita el fallback accesible sin URL params.
- **¿Normal maps para enemigos (Runner, Tank) en un M5.5?** Fuera de alcance de M5. Revalidar post-MVP si el contraste Player-iluminado vs enemigo-plano chirría.
- **Color de luz follow Player:** arrancar en `0xffd9a8` (cálido, como spec). Alternativa `0xffffff` neutra queda como plan B si el tinte cálido choca con el arte.
- **Radio de la luz follow Player:** arrancar en 400 px. Subir/bajar en T5.4 según sensación visual.
- **Bounds yMin/yMax para escala-por-Y:** confirmados en 440/700. Si el walkable se redefine en otro milestone, actualizar `SCALE_BY_Y` en `config/graphics.js` y re-validar T5.6.
- **Offset de CA durante hitstop:** 0.4 px base. Si marea al playtest, bajar a 0.3 en T5.2.
- **Opcional spark-as-light:** implementar en T5.4 si hay tiempo; si no, queda como nota post-MVP (la luz puntual por hit da mucho impacto visual por poco costo).
