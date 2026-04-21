# OdaEmUp — Spec 08: Estructura de proyecto, convenciones y audio

## 1. Propósito
Define la organización del código, build setup, convenciones, event bus central y audio. Este spec es el último antes del plan de implementación: fija cómo se escribirá el código, no qué hace.

## 2. Stack y herramientas

| Pieza | Elección | Motivo |
|-------|----------|--------|
| Engine | Phaser 3.80+ | Renderer WebGL, post-FX, Light2D |
| Lenguaje | JavaScript (ES2022 modules) | Pedido explícito del usuario, sin TypeScript |
| Build / dev | Vite | Dev server con HMR, build estático rápido |
| Package manager | npm | Estándar, sin dependencias exóticas |
| Linter / formatter | ESLint + Prettier | Básico, sin plugins custom |
| Assets | Plano en `/assets` | Sin Webpack loaders raros, Vite los sirve directo |

No usamos: TypeScript, Webpack, React, state manager externo, engine 3D paralelo.

## 3. Layout de carpetas

```
/
├── index.html                 (entry point Vite)
├── package.json
├── vite.config.js
├── .eslintrc.cjs
├── .prettierrc
├── .gitignore
├── README.md
├── specs/                     (este directorio — docs SDD)
│   ├── 00-overview.md
│   ├── 01-player.md
│   ├── 02-enemies.md
│   ├── 03-combat.md
│   ├── 04-world-scroll.md
│   ├── 05-graphics.md
│   ├── 06-waves.md
│   ├── 07-ui-hud.md
│   └── 08-project-structure.md
├── plans/                     (se crea en fase siguiente con el plan de implementación)
├── assets/                    (flat — prefix convention: player_*, enemy_*, bg_*, hud_*, fx_*)
│   ├── player_idle.png        (spritesheet 256×256, grid 6×6, 35 frames)
│   ├── player_walk.png        (spritesheet 256×256, grid 6×6, 35 frames)
│   ├── player_attack.png      (spritesheet 256×256, grid 6×6, 35 frames)
│   ├── player_death.png       (spritesheet 256×256, grid 6×6, 35 frames)
│   ├── bg_far.png
│   ├── bg_near.png
│   ├── ground.png
│   ├── hud_heart.png
│   ├── arrow_next.png
│   ├── hit_spark.png          (FX spritesheet)
│   ├── dust.png               (FX spritesheet)
│   ├── sfx/                   (convención audio — mantiene subfolder)
│   └── audio/                 (convención audio — mantiene subfolder)
└── src/
    ├── main.js                (bootstrap Phaser)
    ├── config/
    │   ├── game.js            (Phaser config general: resolución, scale, physics)
    │   ├── waves.js           (constantes de oleadas, spec 06 §8)
    │   ├── combat.js          (constantes de combate: Z-tolerance, hitstop, i-frames)
    │   ├── graphics.js        (paleta, yMin/yMax, scaleByY params)
    │   └── assetManifest.js   (map key → path, centraliza carga)
    ├── scenes/
    │   ├── BootScene.js
    │   ├── PreloadScene.js
    │   ├── TitleScene.js
    │   ├── GameScene.js
    │   └── GameOverScene.js
    ├── entities/
    │   ├── Player.js
    │   ├── Enemy.js           (clase base)
    │   ├── Runner.js
    │   ├── Tank.js
    │   └── Hitbox.js          (helper para hitboxes temporales)
    ├── systems/
    │   ├── AudioManager.js
    │   ├── WaveManager.js
    │   ├── MilestoneTemplates.js
    │   ├── InputManager.js
    │   └── CombatSystem.js    (coordina overlap → daño, hitstop, eventos)
    ├── world/
    │   ├── ArenaController.js
    │   ├── Parallax.js
    │   └── Ground.js
    ├── ui/
    │   ├── HUD.js
    │   └── PauseOverlay.js
    ├── shaders/
    │   └── chromaticAberration.js
    └── utils/
        ├── eventBus.js        (wrapper sobre scene.events con type hints en JSDoc)
        ├── placeholders.js    (generador de texturas sólidas para Fase A)
        ├── math.js            (clamp, normalize, randomBetween)
        └── depth.js           (helper para depth = y)
```

## 4. Convenciones

### 4.1 Nomenclatura
- Archivos de clases: `PascalCase.js` (ej: `Player.js`, `WaveManager.js`).
- Archivos de utilidades / funciones: `camelCase.js` (ej: `eventBus.js`, `placeholders.js`).
- Assets: `snake_case` (ej: `player_walk.png`, `hit_spark.png`).
- Event names en bus: `kebab-case` (ej: `'wave-started'`, `'player-died'`).
- Constantes exportadas: `UPPER_SNAKE_CASE`.
- Variables y funciones: `camelCase`.

### 4.2 ES Modules
- Todo usa `import`/`export` nombrado o default según claridad.
- Sin CommonJS (`require`). Sin globals.
- Orden de imports en cada archivo:
  1. `phaser` y libs externas
  2. `config/*`
  3. `systems/*`, `entities/*`, `world/*`, `ui/*`
  4. `utils/*`
  5. `shaders/*`

### 4.3 Comentarios
- Default: **no escribir comentarios**.
- Solo comentar cuando el *por qué* no sea obvio (ej: un workaround de un bug de Phaser, una constante mágica justificada, una invariante que se puede romper).
- Nada de JSDoc extenso salvo en funciones públicas de utilidades reutilizables.

### 4.4 Tamaño de archivo
- Objetivo: ≤ 250 líneas por archivo. Si crece, dividir.
- Clases con más de 10 métodos suelen estar haciendo demasiado.

## 5. Bootstrap y ciclo de escenas

### 5.1 `main.js`
```js
import Phaser from 'phaser'
import { GAME_CONFIG } from './config/game.js'
import BootScene from './scenes/BootScene.js'
import PreloadScene from './scenes/PreloadScene.js'
import TitleScene from './scenes/TitleScene.js'
import GameScene from './scenes/GameScene.js'
import GameOverScene from './scenes/GameOverScene.js'

new Phaser.Game({
  ...GAME_CONFIG,
  scene: [BootScene, PreloadScene, TitleScene, GameScene, GameOverScene],
})
```

### 5.2 Orden de carga
1. `BootScene` — setup mínimo (escala, input), arranca Preload.
2. `PreloadScene` — carga todos los assets del manifest, muestra barra.
3. `TitleScene` — pantalla título.
4. `GameScene` — gameplay.
5. `GameOverScene` — fin de partida.

### 5.3 `config/game.js`
```js
import Phaser from 'phaser'

export const GAME_CONFIG = {
  type: Phaser.WEBGL,
  width: 1280,
  height: 720,
  backgroundColor: '#1a1a24',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false },
  },
}
```

## 6. Event bus

`src/utils/eventBus.js` no es un singleton externo — envuelve `scene.events` de Phaser para documentar y tipar (vía JSDoc) los eventos permitidos.

```js
// eventBus.js
export const EVENTS = Object.freeze({
  PLAYER_ATTACKED: 'player-attacked',
  PLAYER_TOOK_DAMAGE: 'player-took-damage',
  PLAYER_DIED: 'player-died',
  HIT_CONNECTED: 'hit-connected',
  ENEMY_SPAWNED: 'enemy-spawned',
  ENEMY_KILLED: 'enemy-killed',
  WAVE_STARTED: 'wave-started',
  WAVE_CLEARED: 'wave-cleared',
  ARENA_CHANGED: 'arena-changed',
})
```

**Uso:**
```js
scene.events.emit(EVENTS.PLAYER_DIED)
scene.events.on(EVENTS.HIT_CONNECTED, (payload) => { ... })
```

Regla: **nada de strings literales de eventos** en el código. Solo `EVENTS.*`. Esto permite que el linter / IDE detecten typos.

## 7. Asset manifest

`src/config/assetManifest.js` centraliza la carga. `PreloadScene` lo recorre e invoca `this.load.*` por tipo.

```js
export const ASSET_MANIFEST = {
  spritesheets: [
    // Player — 4 sheets físicos, 256×256 por frame, grid 6×6 (35 frames usables).
    // Runner y Tank reusan estas texturas en runtime vía setTint + setScale.
    { key: 'player_idle',   path: 'player_idle.png',   frameWidth: 256, frameHeight: 256 },
    { key: 'player_walk',   path: 'player_walk.png',   frameWidth: 256, frameHeight: 256 },
    { key: 'player_attack', path: 'player_attack.png', frameWidth: 256, frameHeight: 256 },
    { key: 'player_death',  path: 'player_death.png',  frameWidth: 256, frameHeight: 256 },
    // FX
    { key: 'hit_spark', path: 'hit_spark.png', frameWidth: 32, frameHeight: 32 },
    { key: 'dust',      path: 'dust.png',      frameWidth: 32, frameHeight: 32 },
  ],
  images: [
    { key: 'bg_far',     path: 'bg_far.png' },
    { key: 'bg_near',    path: 'bg_near.png' },
    { key: 'ground',     path: 'ground.png' },
    { key: 'hud_heart',  path: 'hud_heart.png' },
    { key: 'arrow_next', path: 'arrow_next.png' },
  ],
  audio: [
    { key: 'swing',        path: 'sfx/swing.wav' },
    { key: 'hit',          path: 'sfx/hit.wav' },
    { key: 'player_hurt',  path: 'sfx/player_hurt.wav' },
    { key: 'enemy_death',  path: 'sfx/enemy_death.wav' },
    { key: 'wave_start',   path: 'sfx/wave_start.wav' },
    { key: 'game_over',    path: 'sfx/game_over.wav' },
    // opcional:
    // { key: 'bgm_main',  path: 'audio/bgm_main.ogg' },
  ],
  fonts: [], // opcional bitmap font, pendiente
}
```

Durante **Fase A**, el manifest está vacío y `PreloadScene` genera los placeholders con `makePlaceholderTexture` (spec 05 §12) en vez de cargar archivos.

## 8. Audio (fusionado aquí)

### 8.1 AudioManager
`src/systems/AudioManager.js` es un wrapper sobre `scene.sound.play(...)` que:
- Escucha el event bus y dispara SFX correspondientes.
- Aplica volumen base y variación de pitch.
- Previene apilamiento de `hit.wav` (si ya está sonando este frame, no arranca otro).

### 8.2 SFX del MVP (mismo listado que había en spec 08)

| Key | Trigger (evento) | Volumen | Pitch variation |
|-----|------------------|---------|-----------------|
| `swing` | `PLAYER_ATTACKED` | 0.4 | ±5% |
| `hit` | `HIT_CONNECTED` (anti-stack) | 0.7 | ±10% |
| `player_hurt` | `PLAYER_TOOK_DAMAGE` | 0.6 | — |
| `enemy_death` | `ENEMY_KILLED` | 0.5 | ±8% |
| `wave_start` | `WAVE_STARTED` | 0.4 | — |
| `game_over` | `PLAYER_DIED` | 0.6 | — |

### 8.3 Estrategia de fases (audio)
- **Fase A**: sin archivos. `AudioManager.play()` es un no-op o genera bleeps sintéticos con Web Audio API.
- **Fase B**: reemplazar por WAVs reales sin tocar código (solo el manifest y los archivos).

### 8.4 Música (opcional MVP)
- Key `bgm_main`, OGG 44.1kHz estéreo, loop perfecto.
- Arranca en `GameScene.create`, pausa en pausa, stop en game over.
- Volumen base 0.3.
- Si no entra en MVP, dejar `// TODO` y seguir.

### 8.5 Formatos y carpeta
- SFX: WAV 16-bit mono 22kHz.
- Música: OGG 44.1kHz estéreo.
- `/assets/sfx/*.wav`, `/assets/audio/*.ogg`.

### 8.6 Regla de oro
Ningún sistema de gameplay llama `scene.sound.play` directamente. **Solo AudioManager**. Si alguien necesita un SFX nuevo, agrega el evento al bus y el trigger al AudioManager.

## 9. Gestión de memoria

- Enemigos destruyen su sprite, body y sombra en `destroy()`. El `WaveManager` no guarda referencias fuertes luego de `enemy-killed`.
- Hitboxes temporales: se crean y destruyen por ataque; no se poolean en MVP (Phaser maneja bien el GC a este volumen).
- Post-MVP si hay leak: implementar pool de enemigos en `systems/EnemyPool.js`.

## 10. Build scripts (package.json)

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "lint": "eslint src/",
    "format": "prettier --write 'src/**/*.js'"
  },
  "dependencies": {
    "phaser": "^3.80.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "eslint": "^8.0.0",
    "prettier": "^3.0.0"
  }
}
```

## 11. Flujo de desarrollo

1. `npm install`
2. `npm run dev` → abre en `localhost:5173`
3. Editar, HMR recarga automáticamente
4. `npm run lint` antes de commit
5. `npm run build` para producción

## 12. Git / control de versiones

- `.gitignore`: `node_modules/`, `dist/`, `.DS_Store`, `.vite/`.
- Commits en español o inglés, mensajes claros (tipo convencional opcional: `feat:`, `fix:`, `refactor:`).
- Branch principal: `main`. Features en branches si aplica.

## 13. Criterios de aceptación
- [ ] `npm run dev` arranca el juego en < 3s.
- [ ] El orden de escenas sigue §5.
- [ ] El manifest (§7) es la única fuente de assets — nada hardcoded fuera de él.
- [ ] Ningún string literal de evento fuera de `utils/eventBus.js`.
- [ ] Ninguna llamada directa a `scene.sound.play` fuera de `AudioManager`.
- [ ] Ninguna referencia circular entre módulos.
- [ ] Tamaño de bundle de producción < 1.5 MB sin assets (Phaser aporta ~1.2 MB).
- [ ] La estructura de carpetas coincide 1:1 con §3.

## 14. Fuera de alcance (MVP)
- TypeScript.
- Tests unitarios (el juego se valida por playtest).
- CI/CD.
- Pooling de entidades.
- Dynamic imports / code splitting.
- Service worker / PWA.
- Docker dev environment.
- Migración a Phaser 4 (cuando salga).
