# OdaEmUp — Plan Milestone 1: Setup

## 1. Objetivo
Dejar el proyecto listo para desarrollar: Vite + Phaser 3.80+ configurado, estructura de carpetas 1:1 con spec 08 §3, las 5 escenas stub encadenadas (Boot → Preload → Title → Game → GameOver) mostrando placeholders de texto sobre un canvas 480×270 escalado a 1920×1080, y utilidades mínimas (event bus, math, placeholders) creadas con su esqueleto. Sin gameplay, sin assets, sin combate. Al finalizar, `npm run dev` arranca en < 3s y permite recorrer las 5 escenas.

## 2. Alcance

### Incluido
- Inicializar proyecto npm + Vite + Phaser.
- Crear la estructura de carpetas completa de spec 08 §3 (incluso las que quedarán vacías en M1).
- Archivos de config (`game.js`, `waves.js`, `combat.js`, `graphics.js`, `assetManifest.js`).
- 5 escenas stub con `console.log` y transición simple (tecla o timer).
- `utils/eventBus.js` con `EVENTS` congelado.
- `utils/math.js` con `clamp`, `normalize`, `randomBetween`.
- `utils/placeholders.js` con `makePlaceholderTexture` stub (firma + TODO).
- `utils/depth.js` con helper stub (firma + TODO).
- `main.js` que arranca Phaser con las 5 escenas.
- Archivos de tooling: `.gitignore`, `.eslintrc.cjs`, `.prettierrc`, `vite.config.js`, `index.html`, `package.json`.
- Scripts: `dev`, `build`, `preview`, `lint`, `format`.
- README.md mínimo con instrucciones de arranque.

### No incluido (va a otros milestones)
- M2+: Player, Enemy, Runner, Tank, Hitbox, CombatSystem, WaveManager, HUD, PauseOverlay, ArenaController, Parallax, Ground, shaders, AudioManager funcional.
- Carga real de assets (manifest queda vacío).
- Generación de placeholders visuales (rects de colores) — solo el stub de la función.
- Post-FX, luz 2D, parallax, ground perspective.
- Combate, colisiones, inputs de gameplay.
- Tests, CI/CD, pooling.

## 3. Pre-requisitos
- Node.js ≥ 18 LTS instalado (Vite 5 lo exige).
- npm ≥ 9 disponible en PATH.
- Specs `00-overview.md` y `08-project-structure.md` leídos.
- Repositorio ya inicializado como git (si no, `git init` antes de empezar).

## 4. Tareas

### Tarea 1.1 — Inicializar package.json y dependencias
- **Spec(s):** `08-project-structure.md §2`, `§10`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/package.json`, `/Users/ignaciocastro/Odaclick/OdaEmUp/package-lock.json` (generado).
- **Descripción:** Crear `package.json` con los scripts y dependencias exactas de spec 08 §10. Instalar dependencias. Fijar `"type": "module"` para ES modules nativos.
- **Sub-pasos:**
  1. `npm init -y` en la raíz.
  2. Editar `package.json`: agregar `"type": "module"`, `"private": true`, `"name": "odaemup"`, `"version": "0.0.1"`.
  3. Copiar los `scripts`, `dependencies` y `devDependencies` de spec 08 §10.
  4. `npm install`.
- **Done cuando:** existe `node_modules/phaser`, `node_modules/vite`, `node_modules/eslint`, `node_modules/prettier`, y `package-lock.json`.

### Tarea 1.2 — Crear .gitignore
- **Spec(s):** `08-project-structure.md §12`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/.gitignore`.
- **Descripción:** Evitar commitear artefactos de build y cachés.
- **Sub-pasos:**
  1. Agregar: `node_modules/`, `dist/`, `.DS_Store`, `.vite/`, `*.log`.
- **Done cuando:** `git status` no lista `node_modules/` tras `npm install`.

### Tarea 1.3 — Configurar Vite (vite.config.js + index.html)
- **Spec(s):** `08-project-structure.md §3`, `§11`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/vite.config.js`, `/Users/ignaciocastro/Odaclick/OdaEmUp/index.html`.
- **Descripción:** `vite.config.js` mínimo (root raíz, `publicDir` = `assets`, `server.port` = 5173). `index.html` con `<div id="game">` (o body vacío, Phaser inyecta canvas) y `<script type="module" src="/src/main.js">`.
- **Sub-pasos:**
  1. Crear `vite.config.js` exportando config con `publicDir: 'assets'`, `server: { port: 5173, open: true }`.
  2. Crear `index.html` con doctype, viewport meta, `<body style="margin:0; background:#000;">`, script module a `/src/main.js`.
- **Done cuando:** `npm run dev` sirve `index.html` sin 404s (aún sin Phaser montado).

### Tarea 1.4 — Configurar ESLint y Prettier
- **Spec(s):** `08-project-structure.md §2`, `§4`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/.eslintrc.cjs`, `/Users/ignaciocastro/Odaclick/OdaEmUp/.prettierrc`, `/Users/ignaciocastro/Odaclick/OdaEmUp/.eslintignore`.
- **Descripción:** ESLint con `eslint:recommended`, `env: { browser: true, es2022: true }`, `parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }`. Prettier con `singleQuote: true`, `semi: false`, `printWidth: 100`, `trailingComma: 'all'`.
- **Sub-pasos:**
  1. Crear `.eslintrc.cjs` con la config base.
  2. Crear `.eslintignore` con `dist/`, `node_modules/`.
  3. Crear `.prettierrc` con las reglas.
- **Done cuando:** `npm run lint` y `npm run format` corren sin error (pueden reportar "no files yet" pero no fallan de config).

### Tarea 1.5 — Crear estructura de carpetas de spec 08 §3
- **Spec(s):** `08-project-structure.md §3`.
- **Archivos:** todas las carpetas bajo `/Users/ignaciocastro/Odaclick/OdaEmUp/`:
  - `src/`, `src/config/`, `src/scenes/`, `src/entities/`, `src/systems/`, `src/world/`, `src/ui/`, `src/shaders/`, `src/utils/`
  - `assets/sprites/player/`, `assets/sprites/enemies/`, `assets/sprites/fx/`, `assets/tiles/`, `assets/ui/`, `assets/sfx/`, `assets/audio/`
  - `plans/` ya existe.
- **Descripción:** Crear toda la jerarquía. Colocar `.gitkeep` en cada carpeta que quede vacía en M1 para que git la trackee.
- **Sub-pasos:**
  1. `mkdir -p` cada ruta.
  2. Tocar `.gitkeep` en carpetas de `assets/*`, `src/entities/`, `src/systems/`, `src/world/`, `src/ui/`, `src/shaders/`.
- **Done cuando:** `tree -L 3` (o `find . -type d`) muestra la estructura 1:1 con spec 08 §3.

### Tarea 1.6 — Config: game.js
- **Spec(s):** `08-project-structure.md §5.3`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/game.js`.
- **Descripción:** Exportar `GAME_CONFIG` literal con los campos de spec 08 §5.3 (type WEBGL, 480×270, pixelArt, backgroundColor, scale FIT + zoom 4 + autoCenter, physics arcade sin gravedad, roundPixels). Importar `Phaser` para las constantes.
- **Sub-pasos:**
  1. `import Phaser from 'phaser'` arriba.
  2. `export const GAME_CONFIG = { ... }` copiando textualmente spec 08 §5.3.
- **Done cuando:** `import { GAME_CONFIG } from './config/game.js'` en `main.js` funciona sin errores de runtime.

### Tarea 1.7 — Config: placeholders de constantes
- **Spec(s):** `08-project-structure.md §3`.
- **Archivos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/waves.js`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/combat.js`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/graphics.js`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/config/assetManifest.js`
- **Descripción:** Archivos stub con `export const` vacíos o con 1–2 placeholders anotados `// TODO: definir en Mx (ref spec 0X)`. No leer detalles de specs 03/04/05/06 ahora; solo dejar los archivos listos.
- **Sub-pasos:**
  1. `waves.js`: `export const WAVE_CONFIG = {}` + TODO spec 06 §8.
  2. `combat.js`: `export const COMBAT_CONFIG = {}` + TODO spec 03.
  3. `graphics.js`: `export const GRAPHICS_CONFIG = {}` + TODO spec 05.
  4. `assetManifest.js`: `export const ASSET_MANIFEST = { spritesheets: [], images: [], audio: [], fonts: [] }` (estructura exacta de spec 08 §7, arrays vacíos).
- **Done cuando:** los 4 archivos existen y `import`arlos desde consola node no explota.

### Tarea 1.8 — Utilidad: eventBus.js
- **Spec(s):** `08-project-structure.md §6`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/eventBus.js`.
- **Descripción:** Exportar `EVENTS` como `Object.freeze({...})` con todas las claves de spec 08 §6. Sin singleton — es solo el diccionario de nombres.
- **Sub-pasos:**
  1. Copiar el bloque `EVENTS` de spec 08 §6 tal cual.
- **Done cuando:** `import { EVENTS } from './utils/eventBus.js'; console.log(EVENTS.PLAYER_DIED)` imprime `'player-died'`.

### Tarea 1.9 — Utilidad: math.js
- **Spec(s):** `08-project-structure.md §3`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/math.js`.
- **Descripción:** Tres funciones puras: `clamp(value, min, max)`, `normalize(value, min, max)` (mapea a 0..1), `randomBetween(min, max)` (float inclusive/exclusive). Export nombrado.
- **Sub-pasos:**
  1. Implementar las 3 funciones sin dependencias.
- **Done cuando:** `clamp(5, 0, 3) === 3`, `normalize(5, 0, 10) === 0.5`, `randomBetween(0, 1)` devuelve número en rango.

### Tarea 1.10 — Utilidad: placeholders.js y depth.js (stubs)
- **Spec(s):** `08-project-structure.md §3`, `§7`.
- **Archivos:**
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/placeholders.js`
  - `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/depth.js`
- **Descripción:** Stubs con firma y `// TODO` referenciando specs. No implementar lógica real.
- **Sub-pasos:**
  1. `placeholders.js`: `export function makePlaceholderTexture(scene, key, width, height, color) { /* TODO: spec 05 §12 */ }`.
  2. `depth.js`: `export function depthFromY(y) { return y /* TODO: spec 04 */ }`.
- **Done cuando:** archivos existen, ambos son importables.

### Tarea 1.11 — Escena: BootScene
- **Spec(s):** `08-project-structure.md §5.2`, `00-overview.md §11`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/BootScene.js`.
- **Descripción:** Clase que extiende `Phaser.Scene` con `key: 'BootScene'`. En `create()` hace `console.log('[Boot] ready')` y llama `this.scene.start('PreloadScene')`.
- **Sub-pasos:**
  1. `export default class BootScene extends Phaser.Scene { constructor() { super('BootScene') } create() { ... } }`.
- **Done cuando:** al ejecutar el juego, consola imprime `[Boot] ready` y transiciona a Preload.

### Tarea 1.12 — Escena: PreloadScene
- **Spec(s):** `08-project-structure.md §5.2`, `§7`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/PreloadScene.js`.
- **Descripción:** Clase stub. En `preload()` itera `ASSET_MANIFEST` (arrays vacíos → no hace nada). En `create()` muestra un texto centrado `"Preload OK — press any key"` y al primer `keydown` llama `this.scene.start('TitleScene')`.
- **Sub-pasos:**
  1. Importar `ASSET_MANIFEST`.
  2. En `preload()`, recorrer las 4 listas con `forEach` vacío (dejar la plumbing para M2, pero que no crashee).
  3. `this.add.text(240, 135, 'Preload OK — press any key', {...}).setOrigin(0.5)`.
  4. `this.input.keyboard.once('keydown', () => this.scene.start('TitleScene'))`.
- **Done cuando:** se ve texto centrado y al apretar tecla va a Title.

### Tarea 1.13 — Escena: TitleScene
- **Spec(s):** `00-overview.md §11`, `07-ui-hud.md` (solo como referencia).
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/TitleScene.js`.
- **Descripción:** Texto `"OdaEmUp"` grande y `"Press ENTER to start"` pequeño debajo. Enter → GameScene.
- **Sub-pasos:**
  1. Dos `this.add.text` centrados (240, 100) y (240, 160).
  2. `this.input.keyboard.once('keydown-ENTER', () => this.scene.start('GameScene'))`.
- **Done cuando:** se ven ambos textos y Enter transiciona.

### Tarea 1.14 — Escena: GameScene
- **Spec(s):** `00-overview.md §11`, `§4`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/GameScene.js`.
- **Descripción:** Stub. `console.log('[Game] stub')`, texto `"GameScene stub — press G for GameOver"`. G → GameOverScene.
- **Sub-pasos:**
  1. Texto centrado informativo.
  2. Listener `keydown-G` → `this.scene.start('GameOverScene')`.
- **Done cuando:** se ve el texto, G lleva a GameOver.

### Tarea 1.15 — Escena: GameOverScene
- **Spec(s):** `00-overview.md §11`, `§4`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/GameOverScene.js`.
- **Descripción:** Stub con `"GAME OVER — press R to retry"`. R → TitleScene.
- **Sub-pasos:**
  1. Texto centrado.
  2. Listener `keydown-R` → `this.scene.start('TitleScene')`.
- **Done cuando:** loop completo navegable Title → Game → GameOver → Title.

### Tarea 1.16 — Bootstrap: main.js
- **Spec(s):** `08-project-structure.md §5.1`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/main.js`.
- **Descripción:** Copiar spec 08 §5.1 literal: importa Phaser, `GAME_CONFIG` y las 5 escenas, instancia `new Phaser.Game({...GAME_CONFIG, scene: [...] })`.
- **Sub-pasos:**
  1. Imports en el orden de spec 08 §4.2.
  2. `new Phaser.Game(...)`.
- **Done cuando:** `npm run dev` arranca, canvas visible, consola muestra `[Boot] ready`.

### Tarea 1.17 — README.md
- **Spec(s):** `08-project-structure.md §11`.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/README.md`.
- **Descripción:** Mínimo: título, 2 líneas de qué es, sección "Cómo correr" con `npm install` + `npm run dev` + URL, sección "Scripts" listando los 5, link a `specs/00-overview.md`.
- **Sub-pasos:**
  1. Escribir el archivo en español.
- **Done cuando:** abierto en un editor, un dev nuevo puede arrancar el proyecto sin preguntar.

### Tarea 1.18 — Verificación end-to-end
- **Spec(s):** `08-project-structure.md §13`.
- **Archivos:** ninguno (tarea de validación).
- **Descripción:** Correr el flujo completo y verificar criterios de aceptación del milestone (sección 5 abajo).
- **Sub-pasos:**
  1. `rm -rf node_modules dist .vite && npm install && npm run dev`.
  2. Navegar manualmente Boot → Preload → Title → Game → GameOver → Title.
  3. Ejecutar `npm run build` y verificar que `dist/` se genera sin warnings bloqueantes.
  4. Ejecutar `npm run lint` y `npm run format` — deben pasar.
- **Done cuando:** todos los criterios de sección 5 tildados.

## 5. Criterios de aceptación del milestone
- [ ] `npm install` termina sin errores.
- [ ] `npm run dev` arranca en < 3s y abre `localhost:5173` con un canvas visible.
- [ ] Canvas lógico 480×270, escalado a 1920×1080 (zoom ×4), sin blur, centrado.
- [ ] La consola imprime `[Boot] ready` al arrancar.
- [ ] Se puede navegar Boot → Preload → Title → Game → GameOver → Title solo con teclado.
- [ ] Cada escena muestra su texto placeholder identificatorio.
- [ ] `npm run build` genera `dist/` sin errores.
- [ ] `npm run lint` pasa sin errores.
- [ ] `npm run format` corre sin conflicto.
- [ ] Estructura de carpetas coincide 1:1 con spec 08 §3.
- [ ] `EVENTS` está congelado y es la única fuente de nombres de eventos (aún no usado, pero existe).
- [ ] `.gitignore` evita trackear `node_modules/`, `dist/`, `.vite/`.
- [ ] README explica cómo arrancar.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|-----------|
| Phaser 3.80 cambia firma de config y rompe `scale.zoom` | Si falla, usar `scale.mode: Phaser.Scale.NONE` + `width/height * 4` manual; documentar en pendientes. |
| Canvas sale borroso en pantallas con DPR > 1 | Verificar `roundPixels: true` y `pixelArt: true` (ya en spec 08 §5.3). Si persiste, setear `resolution` o usar `Phaser.Scale.FIT` sin zoom y CSS `image-rendering: pixelated`. |
| `"type": "module"` choca con algún plugin CommonJS | Mantener solo Phaser + Vite + ESLint + Prettier en M1. No agregar deps extras. |
| ESLint 8 vs 9 breaking (config format) | Spec 08 fija `eslint ^8.0.0`; respetar esa versión para usar `.eslintrc.cjs` clásico. |
| Transición de escena dispara múltiples veces si listener no es `.once` | Usar siempre `input.keyboard.once(...)` en las stubs, no `.on`. |
| Usuario en Windows/Linux con rutas case-sensitive | Respetar `PascalCase.js` y `camelCase.js` exactos desde el inicio (spec 08 §4.1). |

## 7. Estimación
Tareas totales: **18**. Horas aproximadas: **4–6 h** para un dev familiarizado con Vite + Phaser; **6–9 h** si es la primera vez con Phaser 3.80.

## 8. Hand-off a M2
Al cerrar M1, M2 arranca con:
- Proyecto corriendo, HMR activo, canvas 480×270 listo.
- `GameScene` stub es el único archivo que M2 necesita tocar primero para introducir al Player (spec 01).
- `assetManifest.js` vacío pero con la estructura de 4 listas; M2 agrega entradas o usa `makePlaceholderTexture` desde `PreloadScene`.
- `EVENTS` ya definido; cualquier emisión de M2 usa `EVENTS.*`, nunca strings.
- `utils/math.js` disponible para movimiento/IA.
- Carpetas `entities/`, `systems/`, `world/`, `ui/` vacías pero creadas — M2 agrega archivos sin reestructurar.
- `AudioManager.js` no existe aún; M2/M3 deciden cuándo introducirlo (spec 08 §8 ya lo define).

## 9. Ejecución con subagentes (contexto aislado)

Este milestone se presta bien a paralelización: la mayoría de archivos son stubs independientes. Se organiza en 6 olas. Cada ola se lanza como un único mensaje con N tool calls `Agent` en paralelo; la siguiente ola espera a que cierren todas las de la anterior.

### Ola 0 — Boot del proyecto (bloquea todo lo demás)
Secuencial, 1 subagente:
- **1.1** — `npm init` + deps (crea `node_modules/`, `package-lock.json`).

Sin `node_modules` no se puede importar Phaser en ningún archivo. Hasta que cierre esta tarea, no se lanza ninguna otra.

### Ola 1 — Tooling y estructura (paralelo, 4 subagentes)
Sin dependencias entre sí; ninguno toca `package.json`:
- **1.2** — `.gitignore`
- **1.3** — `vite.config.js` + `index.html`
- **1.4** — ESLint + Prettier
- **1.5** — estructura de carpetas con `.gitkeep`

### Ola 2 — Configs y utilidades (paralelo, 5 subagentes)
Requieren la estructura de Ola 1. Cada uno escribe un archivo distinto:
- **1.6** — `src/config/game.js`
- **1.7** — `src/config/{waves,combat,graphics,assetManifest}.js` (un solo subagente crea los 4 stubs)
- **1.8** — `src/utils/eventBus.js`
- **1.9** — `src/utils/math.js`
- **1.10** — `src/utils/{placeholders,depth}.js` stubs

### Ola 3 — Escenas stub (paralelo, 5 subagentes)
Cada escena en su archivo propio, ninguna depende de otra (las transiciones son por `scene.key` string):
- **1.11** — `BootScene.js`
- **1.12** — `PreloadScene.js`
- **1.13** — `TitleScene.js`
- **1.14** — `GameScene.js`
- **1.15** — `GameOverScene.js`

Dependencia previa: `config/game.js` y `utils/eventBus.js` de Ola 2.

### Ola 4 — Bootstrap (secuencial, 1 subagente)
Necesita TODO lo anterior existente para importarlo:
- **1.16** — `src/main.js`

### Ola 5 — Docs (paralelo con Ola 4, 1 subagente)
Independiente de código:
- **1.17** — `README.md` (puede correr en paralelo con 1.16)

### Ola 6 — Verificación E2E (secuencial, 1 subagente)
- **1.18** — correr `npm install`, `npm run dev`, `npm run build`, `npm run lint`, navegar Boot → Preload → Title → Game → GameOver.

### Ahorro estimado
Ejecución secuencial pura: ~18 tareas × 20–30 min = 6–9 h.
Con paralelización en olas: ~1 h total en wall-clock si el hardware soporta 5 subagentes concurrentes (cuellos de botella: Olas 0, 4 y 6 que son secuenciales).

### Brief tipo para cada subagente
```
Contexto: milestone 1 de OdaEmUp (beat'em up en Phaser + Vite).
Lee:
  - /Users/ignaciocastro/Odaclick/OdaEmUp/specs/08-project-structure.md § <secciones>
  - /Users/ignaciocastro/Odaclick/OdaEmUp/plans/01-milestone-1-setup.md § Tarea X.Y
Tarea: copiar el bloque de "Tarea X.Y" y ejecutar sus sub-pasos tal cual.
Archivos a crear/modificar: <lista exacta>.
Done cuando: <criterio del plan>.
Restricciones: NO toques archivos fuera de tu lista; NO modifiques package.json; si hay ambigüedad, respeta el spec al pie de la letra.
```

## 10. Pendientes / decisiones abiertas
- **Carpeta `plans/` en git:** spec 08 §3 la menciona pero no aclara si va trackeada. Asumido: sí, con este archivo y los siguientes milestones.
- **`AudioManager.js` archivo vacío en M1:** spec 08 §8.3 dice que en Fase A puede ser no-op. Decisión tomada: **no** crear el archivo en M1 para no contaminar; se creará en el milestone que introduzca el primer SFX.
- **Favicon / título HTML:** spec 08 no lo especifica. Default en M1: título `<title>OdaEmUp</title>`, sin favicon (evita 404 agregando un favicon transparente opcional).
- **`InputManager.js`:** listado en spec 08 §3 pero su responsabilidad no está detallada ahí (probablemente en spec 01). No se crea en M1; se difiere a M2 cuando entre el Player.
- **ESLint config para Phaser global:** Phaser se importa como módulo; no hace falta marcarlo global. Si algún archivo usa `Phaser.X` sin import, agregar `globals: { Phaser: 'readonly' }` en `.eslintrc.cjs`. Decidir en M2 según necesidad.
- **`resolution` en `GAME_CONFIG`:** spec 08 §5.3 no la incluye. Dejar como está; si hay problemas de DPI en laptops Retina, revisar en M2.
