# OdaEmUp — Plan Milestone 3: Fase A Complete

## 1. Objetivo

Cerrar un **gameplay loop completo con placeholders** (rectángulos de colores, sin arte ni audio real). Al terminar M3, el jugador puede arrancar el juego desde una `TitleScene`, pelear oleadas infinitas de Runners y Tanks con IA completa (ALIGN_Z → CHARGE_X → ATTACK), avanzar entre arenas con transiciones de cámara de 1200ms, pausar con P/Esc, ver HP/WAVE/KILLS en un HUD con cámara de UI separada, morir y caer a `GameOverScene` con opción de Retry sin recargar. La arquitectura de `AudioManager` y del event bus queda lista para que M4 solo sustituya bleeps sintéticos por WAVs reales sin tocar gameplay.

## 2. Alcance

### Incluido
- `entities/Enemy.js` como clase base con state machine IDLE → ALIGN_Z → CHARGE_X → ATTACK → HURT → DEATH, hitbox de ataque por tipo, takeDamage con i-frames/knockback/flash, `depth = y`.
- `entities/Runner.js` y `entities/Tank.js` con los stats de spec 02 §3 y tell amarillo pulsante para Tank.
- `systems/WaveManager.js` con fórmulas (count, ratio, tier scaling), cadencia, cola de spawn, max concurrent = 5.
- `systems/MilestoneTemplates.js` con las 5 plantillas cíclicas (Runner Rush, Double Trouble, Tank Parade, Endless Horde, Mixed Assault).
- `config/waves.js` completo con `WAVE_CONFIG`.
- `world/ArenaController.js` con state machine ARENA_ACTIVE → ARENA_CLEARED → TRANSITIONING → ARENA_ACTIVE, flecha parpadeante, tween de cámara 1200ms.
- `world/Parallax.js` stub con TileSprites y scrollFactor (aunque sean rects/bandas de color).
- `ui/HUD.js` con HP bar, WAVE (pulse), KILLS (flash) en `uiCam` separada.
- `ui/PauseOverlay.js` con pause de physics/timers/tweens.
- `scenes/TitleScene.js`, `scenes/GameOverScene.js`, y extensión de `scenes/GameScene.js`.
- `systems/AudioManager.js` stub funcional con bleeps sintéticos vía Web Audio API (anti-stack de `hit`).
- Cableado del event bus usando `EVENTS.*` en todos lados (regla spec 08 §6).

### No incluido (va a M4+)
- Sprites pixel art reales (todo sigue con `Phaser.GameObjects.Rectangle` y `scene.add.text` con fuente monospace).
- WAVs/OGG reales (solo bleeps sintéticos o silencio).
- Música.
- Bitmap font real (`.xml` + `.png`) — MVP Fase A usa texto del sistema.
- Post-FX: bloom, chromatic aberration, DOF, light 2D, normal maps.
- Parallax con texturas reales ni perspectiva pintada en el suelo.
- Partículas de `hit_spark`, shake pesado más allá del existente.
- High score persistente en localStorage.
- Pool de enemigos (si hay leak real, se evalúa en M4).
- Tutorial / menú opciones / selección de personaje.

## 3. Pre-requisitos

- M1 y M2 completados: Phaser + Vite funcionando, `Player` con movimiento, ataque, hitbox, hitstop, i-frames, knockback; `CombatSystem` operativo; un enemy dummy estático que muere al recibir daño; `ArenaController` con cámara fija en arena 0; HUD con barra de HP; event bus activo.
- `utils/eventBus.js` con `EVENTS` ya exportando al menos `PLAYER_ATTACKED`, `PLAYER_TOOK_DAMAGE`, `HIT_CONNECTED`. Si no existen los de M3 (`ENEMY_SPAWNED`, `ENEMY_KILLED`, `WAVE_STARTED`, `WAVE_CLEARED`, `ARENA_CHANGED`, `PLAYER_DIED`), se agregan en la Tarea 3.1.
- Specs leídos obligatorios: `02-enemies.md`, `04-world-scroll.md`, `06-waves.md`, `07-ui-hud.md`, `08-project-structure.md` §6 (event bus) y §8 (audio).

## 4. Tareas

Las tareas están ordenadas para que en cada punto intermedio el juego siga siendo runnable (`npm run dev` corre sin errores y hay algo jugable).

---

### Tarea 3.1 — Ampliar event bus con eventos de M3

- **Spec(s):** 08 §6, 02 §8, 06 §7, 07 §10.
- **Archivos:** `src/utils/eventBus.js`.
- **Descripción:** Agregar al objeto `EVENTS` las claves faltantes para soportar oleadas, arenas, muerte de enemigos/jugador y vida del ciclo de oleada. Mantener `Object.freeze`.
- **Sub-pasos:**
  1. Agregar `ENEMY_SPAWNED: 'enemy-spawned'`, `ENEMY_HIT: 'enemy-hit'`, `ENEMY_ATTACKED_PLAYER: 'enemy-attacked-player'`, `ENEMY_KILLED: 'enemy-killed'`.
  2. Agregar `WAVE_STARTED: 'wave-started'`, `WAVE_CLEARED: 'wave-cleared'`, `ARENA_CHANGED: 'arena-changed'`.
  3. Confirmar que `PLAYER_DIED: 'player-died'` existe (si no, agregarlo).
  4. Grep por strings literales de eventos (`'enemy-` o `'wave-`) y confirmar que no hay ninguno fuera de `eventBus.js`.
- **Done cuando:** `import { EVENTS } from '.../eventBus.js'` devuelve todas las claves; ESLint no marca strings de evento fuera del bus.
- **Testeo manual:** `npm run dev` sigue arrancando sin errores; `console.log(EVENTS)` en `GameScene.create` muestra todas las claves nuevas.

---

### Tarea 3.2 — Crear `AudioManager.js` stub con bleeps sintéticos

- **Spec(s):** 08 §8.
- **Archivos:** `src/systems/AudioManager.js`.
- **Descripción:** Implementar un `AudioManager` que se inicialice con una `scene`, escuche eventos del bus y dispare bleeps con Web Audio API. Incluir anti-stack de `hit` (si ya sonó este frame, no repite). En esta fase no se cargan archivos; cuando M4 los agregue, solo se cambia el interior de `play()`.
- **Sub-pasos:**
  1. Crear clase `AudioManager` con constructor `(scene)` que guarda referencia y crea un `AudioContext` lazy (on first play, para cumplir con políticas de autoplay de browsers).
  2. Método `play(key, { volume = 0.5, pitchVariation = 0 } = {})` que genera un `OscillatorNode` con frecuencia dependiente del `key` (mapa interno: swing=440, hit=220, player_hurt=180, enemy_death=130, wave_start=660, game_over=80).
  3. Envelope simple (gain ramp up 10ms, down 80ms), pitch variation aleatoria ±%.
  4. Anti-stack: flag `_hitPlayedThisFrame` que se resetea en `scene.events.on('postupdate', ...)`.
  5. Método `bind()` que hace `scene.events.on(EVENTS.PLAYER_ATTACKED, ...)` para swing, `EVENTS.HIT_CONNECTED` para hit (anti-stack), `EVENTS.PLAYER_TOOK_DAMAGE` para player_hurt, `EVENTS.ENEMY_KILLED` para enemy_death, `EVENTS.WAVE_STARTED` para wave_start, `EVENTS.PLAYER_DIED` para game_over.
  6. Método `destroy()` que cierra el `AudioContext` y desuscribe listeners.
- **Done cuando:** Instanciar `new AudioManager(this).bind()` en `GameScene.create` emite bleeps al atacar/ser golpeado sin errores en consola.
- **Testeo manual:** Correr el juego, atacar aire (bleep de swing), pegar al dummy (bleep de hit corto), recibir daño (player_hurt). Verificar que spamear `J` no apila bleeps simultáneos del mismo tipo hit.

---

### Tarea 3.3 — `config/waves.js` con `WAVE_CONFIG`

- **Spec(s):** 06 §8.
- **Archivos:** `src/config/waves.js`.
- **Descripción:** Exportar el objeto `WAVE_CONFIG` literal de spec 06 §8 tal cual. Ningún valor hardcoded en `WaveManager`.
- **Sub-pasos:**
  1. Crear archivo con `export const WAVE_CONFIG = { ... }`.
  2. Incluir `baseCount`, `countGrowth`, `maxCount`, `maxAlive`, `spawnIntervalMs`, `milestoneSpawnIntervalMs`, `hpScalePerTier`, `damageScalePerTier`, `tierWaveSize`, `onboardingWaves`, `tankRatios`.
  3. `Object.freeze(WAVE_CONFIG)` para evitar mutación accidental.
- **Done cuando:** `import { WAVE_CONFIG } from '../config/waves.js'` devuelve el objeto con las 11 claves.
- **Testeo manual:** Logear `WAVE_CONFIG` en consola y verificar estructura.

---

### Tarea 3.4 — `entities/Enemy.js` clase base con state machine

- **Spec(s):** 02 §2, §4, §5, §6, §8.
- **Archivos:** `src/entities/Enemy.js`.
- **Descripción:** Clase base `Enemy` extendiendo `Phaser.GameObjects.Rectangle` (o `Container` si hace falta agregarle hitbox hija). Arcade body dinámico. Implementar state machine con método `update(time, delta)` que despacha según estado. Método `takeDamage(amount, fromX)`. Método `destroy()` que limpia body y sombra.
- **Sub-pasos:**
  1. Constructor `(scene, x, y, { type, hpMax, speedX, speedY, attackRange, damage, windupMs, activeMs, recoveryMs, iframeMs, knockbackPx, xp, color })` — recibe stats ya multiplicados por tier (la fórmula vive en `WaveManager`).
  2. Setear rectángulo color según tipo (Runner `#e84a5f`, Tank `#c89a3a` — acordar paleta con spec 05).
  3. `scene.physics.add.existing(this)` body dinámico.
  4. Estado inicial `IDLE` con timer 200ms → pasa a `ALIGN_Z`.
  5. `ALIGN_Z`: mueve en Y hacia `scene.player.y` a `speedY`. Si `|dy| ≤ 4` → `CHARGE_X`.
  6. `CHARGE_X`: mueve en X hacia `scene.player.x` a `speedX`. Si `|dy| > 12` → vuelve a `ALIGN_Z`. Si `|dx| ≤ attackRange && |dy| ≤ 12` → `ATTACK`.
  7. `ATTACK`: fases windup → active → recovery. Spawnear hitbox durante active (rect invisible con overlap contra player, set de "impactados por ataque" para no duplicar).
  8. `HURT`: durante i-frames no procesa IA, solo recibe knockback aplicado al body.vx.
  9. `DEATH`: detiene body, fade alpha 200ms, `this.destroy()`.
  10. `takeDamage(amount, fromX)`: si está en i-frames, no-op. Si no, `hp -= amount`, knockback (`this.body.velocity.x = sign * knockbackPx * 10` durante 150ms, luego cero), flash blanco cada 60ms durante `iframeMs`, emitir `EVENTS.ENEMY_HIT` con payload. Si `hp ≤ 0` → DEATH (y emite `EVENTS.ENEMY_KILLED` con `{ type, x, y, xp }`).
  11. En `update`: `this.depth = this.y` (spec 02 §8).
  12. Emitir `EVENTS.ENEMY_SPAWNED` en constructor.
  13. Clamp X/Y del enemigo al rango de la arena activa (consultar `scene.arenaController.getClamp()`).
- **Done cuando:** Se puede instanciar `new Enemy(scene, 200, 200, {...stats runner})` y el enemigo persigue al player hasta rango de ataque, telegrafea, ataca, muere tras 2 golpes del player.
- **Testeo manual:** Crear un Enemy manual en `GameScene.create` con stats de Runner. Verificar: camina en Y primero, luego en X, ataca cuando está cerca, muere en 2 golpes, no duplica daño en un mismo ataque. Moverse con `W/S` durante CHARGE_X; confirmar que vuelve a ALIGN_Z.

---

### Tarea 3.5 — `entities/Runner.js` y `entities/Tank.js`

- **Spec(s):** 02 §3, §7.
- **Archivos:** `src/entities/Runner.js`, `src/entities/Tank.js`.
- **Descripción:** Dos subclases que pasan al `super` los stats correspondientes. Tank sobrescribe el comportamiento visual del windup para el tint amarillo pulsante.
- **Sub-pasos:**
  1. `Runner` extiende `Enemy` y fija `{ type:'runner', hpMax:20, speedX:95, speedY:80, attackRange:20, damage:8, windupMs:180, activeMs:80, recoveryMs:200, iframeMs:200, knockbackPx:16, xp:1, color:0xe84a5f }`.
  2. `Tank` fija `{ type:'tank', hpMax:60, speedX:40, speedY:35, attackRange:28, damage:18, windupMs:450, activeMs:120, recoveryMs:400, iframeMs:150, knockbackPx:6, xp:3, color:0xc89a3a }`.
  3. `Tank` sobrescribe `onAttackWindupStart()` y `onAttackWindupEnd()` (hooks que agrega `Enemy` base): durante windup, tween `fillColor` alternando entre amarillo `0xfff14b` y el color base, duración ciclo 120ms, yoyo infinito.
  4. Constructor acepta un parámetro `scaleModifiers = { hpMul, dmgMul }` y multiplica `hpMax` y `damage` antes de pasar al super.
- **Done cuando:** `new Runner(scene, x, y)` y `new Tank(scene, x, y)` funcionan y se comportan según sus stats.
- **Testeo manual:** Instanciar un Runner y un Tank uno al lado del otro en `GameScene.create`. Verificar: Runner muere en 2 golpes, Tank en 4. Durante windup del Tank se ve el pulse amarillo claramente.

---

### Tarea 3.6 — `systems/MilestoneTemplates.js`

- **Spec(s):** 06 §4.
- **Archivos:** `src/systems/MilestoneTemplates.js`.
- **Descripción:** Funciones puras que dado un número de oleada `N` (múltiplo de 5) devuelven una descripción de composición: `{ name, runners, tanks, spawnIntervalMs, doubleTroubleStart }`. El `WaveManager` las consume.
- **Sub-pasos:**
  1. Exportar función `getMilestone(N)` que calcula `milestoneIndex = (N / 5 - 1) % 5` y devuelve el template correspondiente.
  2. Implementar las 5 funciones internas: `runnerRush(count)`, `doubleTrouble(count)`, `tankParade(count)`, `endlessHorde(count)`, `mixedAssault(count)`.
  3. Cada una devuelve `{ name, runners, tanks, spawnIntervalMs, doubleTroubleStart?: boolean }` aplicando las reglas del cuadro (override de count, ratio, cadencia).
  4. `runnerRush`: runners = `Math.min(Math.ceil(count*1.5), 20)`, tanks = 0, interval default.
  5. `doubleTrouble`: tanks base 2 + ratio estándar sobre `count-2`, `doubleTroubleStart = true`, interval default.
  6. `tankParade`: `tanks = round(count*0.7)`, runners = count - tanks, interval default.
  7. `endlessHorde`: `total = min(ceil(count*1.5), 20)`, tanks = `round(total*0.5)`, runners = total - tanks, interval default.
  8. `mixedAssault`: ratio estándar (parametrizar con función auxiliar), interval `milestoneSpawnIntervalMs`.
  9. Exportar también `isMilestone(N)` → `N % 5 === 0 && N > 0`.
- **Done cuando:** `getMilestone(5).name === 'Runner Rush'`, `getMilestone(10).doubleTroubleStart === true`, `getMilestone(15).tanks > getMilestone(15).runners`, `getMilestone(25).spawnIntervalMs === 750`.
- **Testeo manual:** En una consola temporal, invocar `getMilestone(5..25)` y loguear resultados; cotejar con el cuadro del spec.

---

### Tarea 3.7 — `systems/WaveManager.js`

- **Spec(s):** 06 §3, §5, §6, §7.
- **Archivos:** `src/systems/WaveManager.js`.
- **Descripción:** Clase que gestiona oleadas. Arma la cola, spawnea con cadencia respetando `maxAlive`, escucha `ENEMY_KILLED`, emite `WAVE_STARTED` y `WAVE_CLEARED`.
- **Sub-pasos:**
  1. Constructor `(scene, { arenaController, enemiesGroup })`.
  2. `startWave(N)`:
     - Calcula `count` con la fórmula §3.1.
     - Calcula `tier`, `hpMul`, `dmgMul`.
     - Si `isMilestone(N)`, consume `getMilestone(N)`; si no, calcula `tankRatio` del rango (§3.2) y arma composición.
     - Arma array `[r, r, t, r, ...]` de tipos; si hay `doubleTroubleStart`, inyecta 2 Tanks al inicio y baraja el resto (Fisher-Yates).
     - Guarda `this.queue`, `this.count`, `this.spawned=0`, `this.killsThisWave=0`, `this.spawnIntervalMs` (override si milestone).
     - Emite `EVENTS.WAVE_STARTED` con `{ waveNumber: N, enemyCount: count, isMilestone, milestoneName }`.
     - Arranca el timer de spawn (o spawnea los 2 Tanks simultáneos si aplica).
  3. `_spawnNext()`: si no hay `maxAlive` vivos, shift de la cola, elige lado random, crea enemigo con `scaleModifiers`, lo suma al grupo, incrementa `spawned`. Si ya hay `maxAlive` vivos, reprograma en 500ms.
  4. Listener de `EVENTS.ENEMY_KILLED`: incrementa `killsThisWave`, si `spawned === count && aliveCount === 0`, emite `EVENTS.WAVE_CLEARED` con `{ waveNumber, killsThisWave }` y detiene el timer.
  5. Listener de `EVENTS.ARENA_CHANGED`: llama `startWave(newArenaIndex + 1)`.
  6. Método `destroy()` que limpia timers y listeners.
- **Done cuando:** Llamar `waveManager.startWave(1)` spawnea 2 runners con cadencia de 1500ms. Matarlos dispara `WAVE_CLEARED`. `startWave(5)` spawnea 6 runners (Runner Rush).
- **Testeo manual:** Desde `GameScene.create`, instanciar el manager y llamar `startWave(1)`. Matar los 2 runners, ver que dispara `wave-cleared`. Llamar `startWave(5)` manualmente: deben aparecer 6 runners. `startWave(10)`: los primeros 2 enemigos son Tanks que aparecen al unísono desde lados opuestos.

---

### Tarea 3.8 — Extender `ArenaController.js` con state machine y flecha

- **Spec(s):** 04 §2.3, §3, §8.
- **Archivos:** `src/world/ArenaController.js`.
- **Descripción:** Ampliar el controller existente (M2 lo tenía con cámara fija en arena 0) agregando el FSM `ARENA_ACTIVE → ARENA_CLEARED → TRANSITIONING → ARENA_ACTIVE`, flecha parpadeante, tween de cámara 1200ms, clamps dinámicos, emisión de `ARENA_CHANGED`.
- **Sub-pasos:**
  1. Agregar propiedad `this.state` y `this.arenaIndex`.
  2. Método `getClamp()` que devuelve `{ xMin, xMax }` según estado: en `ARENA_CLEARED` extiende `xMax += 60`; en `TRANSITIONING` sigue a la cámara.
  3. Listener de `EVENTS.WAVE_CLEARED`: cambia estado a `ARENA_CLEARED`, llama `_showArrow()`.
  4. `_showArrow()`: crea un `Rectangle` triangular-ish (o triangle graphics) de 16×16 amarillo `#fff14b` en `(arenaRight - 8, (yMin+yMax)/2)` con tween bounce ±4px infinito, depth alto.
  5. `update(time, delta)`: si estado `ARENA_CLEARED` y `scene.player.x > arenaRight - 24 - 24 + 30` (traducido: `xMax + 30`), llamar `_startTransition()`.
  6. `_startTransition()`: estado `TRANSITIONING`, destruye flecha, disabled input de player (setear flag `scene.player.locked = true`), tween de `cameras.main.scrollX` +480 en 1200ms con `Sine.InOut`. En `onUpdate`, alinear `player.x` con la cámara (auto-scroll). `onComplete` → `_finishTransition()`.
  7. `_finishTransition()`: incrementa `arenaIndex`, posiciona player en nuevo `xMin`, desbloquea input, emite `EVENTS.ARENA_CHANGED` con `{ newArenaIndex: this.arenaIndex }`, estado `ARENA_ACTIVE`.
  8. Clamp del player cada frame en `update` respetando `getClamp()`.
- **Done cuando:** Al matar los runners de la oleada 1, aparece la flecha; caminar hacia la derecha dispara tween de cámara 1200ms; al finalizar, player está a la izquierda de la nueva arena y se emite `arena-changed`, que gatilla `startWave(2)`.
- **Testeo manual:** Matar oleada 1 → flecha visible y parpadeando. Mantener `D` → cámara hace pan suave 1200ms → aparece oleada 2 (3 enemigos según fórmula). Durante transición, intentar atacar con `J`: no pasa nada. Intentar pausar con `P`: sí pausa.

---

### Tarea 3.9 — `world/Parallax.js` stub con TileSprites

- **Spec(s):** 04 §4, §5.
- **Archivos:** `src/world/Parallax.js`.
- **Descripción:** Stub que crea 2 TileSprites horizontales (banda de color) con scrollFactor 0.2 y 0.6 respectivamente, además de ground con scrollFactor 1. En Fase A pueden ser rects simples generados con `makePlaceholderTexture`; lo importante es que al mover la cámara durante la transición, se vea que se desplazan a distintas velocidades.
- **Sub-pasos:**
  1. Clase `Parallax` con constructor `(scene)` que crea 3 TileSprites: `bg_far` (ancho 3×480, altura 170, color oscuro `#1a1a33`), `bg_near` (ancho 3×480, altura 100 en y=80, color medio `#2a2a55`), `ground` (ancho 3×480, altura 100 en y=170, color `#3a3a2a`).
  2. `bg_far.setScrollFactor(0.2)`, `bg_near.setScrollFactor(0.6)`, ground default scrollFactor=1.
  3. Si no hay textura placeholder previa, generarla con un `Graphics` temporal → `generateTexture('bg_far_tex', ...)`.
  4. Exportar todos los layers como propiedades públicas para que `uiCam.ignore(...)` los use.
- **Done cuando:** Al moverse la cámara en una transición, las 3 bandas se desplazan con el factor correcto (verificable mirando que la cercana se mueve más rápido que la lejana).
- **Testeo manual:** Durante transición entre arenas, observar que la banda `bg_far` se desplaza poco, `bg_near` más, y el ground 1:1 con la cámara.

---

### Tarea 3.10 — Extender `ui/HUD.js` con WAVE y KILLS

- **Spec(s):** 07 §2.2, §2.3, §2.4, §10.
- **Archivos:** `src/ui/HUD.js`.
- **Descripción:** Ampliar el HUD (que en M2 solo tenía HP) agregando texto `WAVE N` (pulse) y `KILLS K` (flash). Todo en `uiLayer` con `uiCam` separada.
- **Sub-pasos:**
  1. Constructor `(scene, { uiCam })` asocia la cámara de UI.
  2. Crear `this.waveText = scene.add.text(targetX, 8, 'WAVE 1', { fontFamily:'monospace', fontSize:'10px', color:'#ffffff' }).setOrigin(1,0)`.
  3. Crear `this.killsText = scene.add.text(targetX, 22, 'KILLS 0', {...color:'#b8b8c8'}).setOrigin(1,0)`.
  4. `targetX = 480 - 8` (margen derecho).
  5. Listener `EVENTS.WAVE_STARTED`: actualiza texto y tween escala 1→1.3→1 en 300ms.
  6. Listener `EVENTS.ENEMY_KILLED`: `this.kills++`, actualiza texto, tween color blanco 100ms y vuelta a gris.
  7. Registrar los textos y contenedores en `uiLayer` y asegurarse de que `mainCam.ignore([...uiLayer...])` y `uiCam.ignore([...worldLayers...])` (responsabilidad compartida con `GameScene`).
  8. Método `reset()` que pone kills=0 y wave=1 (para Retry).
- **Done cuando:** Al iniciar oleada 1 se ve `WAVE 1` con pulse; matar enemigo incrementa `KILLS` con flash. Nunca se mueve con la cámara.
- **Testeo manual:** Jugar varias oleadas: ver que los números suben, pulsan/flashean, y permanecen en la esquina superior derecha aun durante transiciones.

---

### Tarea 3.11 — `ui/PauseOverlay.js`

- **Spec(s):** 07 §4.
- **Archivos:** `src/ui/PauseOverlay.js`.
- **Descripción:** Overlay que se muestra al pausar con P/Esc. Congela physics, timers y tweens. Fade 200ms.
- **Sub-pasos:**
  1. Constructor `(scene)` crea un `Rectangle` full viewport alpha 0 color `#000000`, un texto "PAUSED" grande centrado, un texto "PRESS P TO RESUME" abajo parpadeante, todos en `uiLayer` (que `uiCam` sí renderiza y `mainCam` ignora). Arranca invisible.
  2. Método `show()`: tween alpha 0→0.6 en 200ms, `scene.physics.pause()`, `scene.time.paused = true`, pausar todos los tweens activos del mundo (`scene.tweens.pauseAll()` excepto el del propio overlay — técnica: usar un `this._pauseTween` en una timeline aparte, o pausar antes de crear este tween).
  3. Método `hide()`: reanudar physics/time/tweens, tween alpha 0.6→0 en 200ms.
  4. Input: registrar en `scene.input.keyboard` las teclas `P` y `ESC`. Toggle `show/hide`.
  5. Subtítulo parpadeante: tween alpha 1→0.3→1 cada 800ms yoyo infinite.
- **Done cuando:** Presionar P durante gameplay congela player, enemigos, timers de spawn; overlay cubre pantalla; segundo P reanuda exactamente desde donde quedó.
- **Testeo manual:** En medio de una oleada con spawns activos, pulsar P. Todo se congela. Esperar 5s. Pulsar P. El spawn continúa sin saltar tiempo "comido" durante la pausa.

---

### Tarea 3.12 — `scenes/TitleScene.js`

- **Spec(s):** 07 §3, §6.
- **Archivos:** `src/scenes/TitleScene.js`.
- **Descripción:** Escena de título con fondo placeholder scrolleando hacia la izquierda, título "ODAEMUP", subtítulo, prompt "PRESS START" parpadeante, versión en esquina.
- **Sub-pasos:**
  1. Crear escena con `create()`.
  2. Fondo: un `TileSprite` full viewport con el mismo placeholder de `bg_near` moviéndose vía `tilePositionX += 0.3 * delta/16` en `update`.
  3. Título: `scene.add.text(240, 100, 'ODAEMUP', { fontFamily:'monospace', fontSize:'32px', color:'#fff14b', stroke:'#000000', strokeThickness:3 }).setOrigin(0.5)`.
  4. Subtítulo: `'BEAT \'EM UP · ENDLESS'` color `#b8b8c8` bajo el título.
  5. Prompt: `'PRESS START'` en `y=220`, tween alpha 1→0.3→1 yoyo 800ms.
  6. Versión: `'v0.1.0-mvp'` color `#4a4a66` en esquina inf der.
  7. `scene.input.keyboard.once('keydown', ...)` y `scene.input.once('pointerdown', ...)` → fade out 400ms → `scene.scene.start('GameScene')`.
  8. Agregar `TitleScene` al array de escenas en `main.js` y setear como escena inicial (o después de `PreloadScene`).
- **Done cuando:** Al correr `npm run dev` arranca TitleScene; presionar cualquier tecla lleva a GameScene con fade.
- **Testeo manual:** Ver título, ver prompt parpadeando, apretar una tecla, ver fade a negro 400ms y aparecer GameScene con fade-in 400ms.

---

### Tarea 3.13 — `scenes/GameOverScene.js`

- **Spec(s):** 07 §5, §6.
- **Archivos:** `src/scenes/GameOverScene.js`.
- **Descripción:** Escena de fin de partida. Recibe `data` con `{ wave, kills }`. Muestra texto y responde a R/Enter (retry) y T (title).
- **Sub-pasos:**
  1. `init(data)` guarda `this.wave = data.wave`, `this.kills = data.kills`.
  2. `create()`:
     - Fondo negro full.
     - Título `'GAME OVER'` grande color `#ff4b6e` en `(240, 80)`.
     - `Reached WAVE <N>` color `#ffffff` debajo.
     - `<K> kills` color `#b8b8c8` debajo.
     - Prompts `'[R] Retry'` y `'[T] Title'` color `#fff14b` alineados horizontalmente abajo.
  3. Input: `R` o `Enter` → fade out 300ms → `scene.scene.start('GameScene')`. `T` → fade out 300ms → `scene.scene.start('TitleScene')`.
  4. Agregar `GameOverScene` al array de escenas en `main.js`.
- **Done cuando:** Recibe `data` y muestra correctamente la wave alcanzada y kills; teclas funcionan.
- **Testeo manual:** Desde consola emular `scene.scene.start('GameOverScene', { wave: 7, kills: 23 })` o morir en game — texto correcto; apretar `R` reinicia sin recargar; `T` va al título.

---

### Tarea 3.14 — Integrar todo en `GameScene.js`

- **Spec(s):** 04, 06, 07, 08 §5.
- **Archivos:** `src/scenes/GameScene.js`.
- **Descripción:** Orquestar el wiring: crear `Parallax`, `ArenaController`, `HUD`, `WaveManager`, `PauseOverlay`, `AudioManager`, grupo de enemigos, cámaras. Escuchar `PLAYER_DIED` y disparar fade a `GameOverScene`. Arrancar oleada 1.
- **Sub-pasos:**
  1. En `create()`:
     - Crear layers: `worldLayer` (group), `uiLayer` (group).
     - Crear `this.parallax = new Parallax(this)`; agregar sus TileSprites a `worldLayer`.
     - Crear player (ya existe de M2).
     - Crear `this.enemies = this.physics.add.group({ runChildUpdate: true })`.
     - Crear `this.arenaController = new ArenaController(this)`.
     - Crear `this.waveManager = new WaveManager(this, { arenaController: this.arenaController, enemiesGroup: this.enemies })`.
     - Crear `this.audio = new AudioManager(this); this.audio.bind();`.
     - Crear `this.uiCam = this.cameras.add(0, 0, 480, 270)`.
     - `this.cameras.main.ignore(uiLayer)`, `this.uiCam.ignore([worldLayer, this.enemies, player])`.
     - Crear `this.hud = new HUD(this, { uiCam: this.uiCam }); this.hud.reset();`.
     - Crear `this.pause = new PauseOverlay(this)`.
     - Configurar `CombatSystem` para overlap `player.hitbox ↔ this.enemies` (llama `enemy.takeDamage`).
     - Listener `EVENTS.PLAYER_DIED` → `cameras.main.shake(300, 0.005)` + `cameras.main.fade(600, 0,0,0)` y al terminar `scene.start('GameOverScene', { wave: this.waveManager.currentWave, kills: this.hud.kills })`.
     - Arrancar oleada 1: `this.waveManager.startWave(1)`.
  2. En `update(time, delta)`:
     - `this.arenaController.update(time, delta)`.
     - El grupo de enemigos ya tiene `runChildUpdate` activado → cada enemy corre su `update`.
  3. `shutdown()`/`destroy()`: destruir managers (limpian listeners y timers).
- **Done cuando:** Todo el loop funciona extremo a extremo: Title → GameScene → oleada 1 → matar 2 runners → flecha → transición → oleada 2 → ... → morir → GameOver → R → GameScene en oleada 1 con HP full y kills=0.
- **Testeo manual:** Recorrido completo:
  1. Arrancar `npm run dev`, ver TitleScene.
  2. Apretar tecla → GameScene con 2 runners.
  3. Matar 2 runners → flecha aparece, HUD muestra `KILLS 2`.
  4. Avanzar → transición 1200ms → oleada 2 con 3 enemigos.
  5. Jugar hasta oleada 5 → Runner Rush (6 runners).
  6. Jugar hasta oleada 10 → Double Trouble (2 Tanks simultáneos opuestos).
  7. Morir → fade + shake → GameOver con wave y kills correctos.
  8. Apretar R → reinicia en oleada 1, HP full, kills 0, sin recargar página.
  9. En cualquier momento apretar P → todo se congela.

---

### Tarea 3.15 — Test de humo anti-leak (10 oleadas consecutivas)

- **Spec(s):** 02 §10 (último criterio), 06 §10 (último criterio), 08 §9.
- **Archivos:** no crea archivos; es un checklist de verificación.
- **Descripción:** Validar que no haya leaks obvios tras 10 oleadas. Abrir DevTools → Memory → snapshot antes de oleada 1, jugar hasta oleada 10, forzar GC, snapshot 2. Diferencia aceptable (< 5 MB de growth neto atribuible a Phaser objects que no se liberaron).
- **Sub-pasos:**
  1. Abrir Chrome DevTools → Performance Monitor durante 10 oleadas.
  2. Tomar snapshot antes y después.
  3. Filtrar por `Enemy`, `Hitbox`, `Tween`, `Rectangle` — debería no crecer linealmente.
  4. Si crece, revisar que `enemy.destroy()` limpie body + tweens + listeners; que `WaveManager` no retenga referencias a enemigos muertos; que `ArenaController` limpie la flecha al iniciar transición; que listeners del bus se desuscriban en `shutdown()` de la escena.
- **Done cuando:** 10 oleadas completas sin crash, sin crecimiento sostenido en el count de `Enemy` detached, FPS estable.
- **Testeo manual:** Según §sub-pasos. Documentar en un comment del PR si se detectó algo borderline.

---

### Tarea 3.16 — Polish: fade-ins, tiempos de transición Title↔Game↔GameOver

- **Spec(s):** 07 §6.
- **Archivos:** `src/scenes/TitleScene.js`, `src/scenes/GameScene.js`, `src/scenes/GameOverScene.js`.
- **Descripción:** Ajustar los fades exactos del cuadro del spec: Title→Game 400ms, Game→GameOver 600ms con shake, GameOver→Game 300ms, GameOver→Title 300ms.
- **Sub-pasos:**
  1. En cada transición, usar `cameras.main.fadeOut(ms, r, g, b)` + `this.cameras.main.once('camerafadeoutcomplete', ...)` + `scene.start(...)`; y en la escena destino `cameras.main.fadeIn(ms, r, g, b)` en `create`.
  2. Validar timings contra cronómetro.
- **Done cuando:** Todas las transiciones se sienten consistentes y siguen la tabla del spec 07 §6.
- **Testeo manual:** Navegar Title → Game → morir → GameOver → R → Game; contar mentalmente los tiempos. Retry debe sentirse más "snappy" que la ida al GameOver.

---

## 5. Criterios de aceptación del milestone

Checklist completo del gameplay loop Fase A:

- [ ] Title screen → press any key → GameScene funciona.
- [ ] Oleada 1 spawnea 2 Runners, matarlos pasa a arena 2.
- [ ] Oleada 5 es Runner Rush (6 runners, 0 tanks).
- [ ] Oleada 10 es Double Trouble (2 tanks iniciales simultáneos opuestos).
- [ ] Runner IA: alinea Z, carga X, ataca en rango; se re-alinea si el player se desalinea.
- [ ] Tank tell visible (tint amarillo) durante windup de 450ms.
- [ ] Transición entre arenas 1200ms, parallax layers se mueven (aunque sean rects, que cambien de posición según scrollFactor).
- [ ] Flecha de avanzar aparece al limpiar oleada.
- [ ] HP + WAVE + KILLS en pantalla, con pulse y flash respectivos.
- [ ] Pause con P/Esc congela todo.
- [ ] Morir → Game Over → R reinicia sin recargar página.
- [ ] No hay memory leak tras 10 oleadas consecutivas (verificable con DevTools).

Criterios complementarios (derivados de specs):

- [ ] Runner muere en 2 golpes del jugador con stats base; Tank en 4 golpes.
- [ ] Un ataque enemigo no daña dos veces al player (set de "impactados por ataque").
- [ ] Depth sorting correcto: enemigo con `y` menor se dibuja detrás.
- [ ] Durante transición, input de ataque deshabilitado y player se mueve solo con la cámara.
- [ ] UI nunca scrollea con la cámara principal.
- [ ] Ningún string literal de evento fuera de `utils/eventBus.js` (regla spec 08 §6).
- [ ] Ninguna llamada directa a `scene.sound.play` fuera de `AudioManager` (regla spec 08 §8.6).
- [ ] Todos los parámetros de oleadas leídos desde `WAVE_CONFIG`, no hardcoded.

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| State machine del enemigo se queda colgada entre estados (ej: nunca sale de HURT). | Usar timers con `scene.time.delayedCall` y `onComplete` garantizados; agregar log temporal del estado en dev; reset a ALIGN_Z como fallback defensivo al final de HURT/ATTACK. |
| Múltiples listeners se acumulan al reiniciar la escena (scene.start('GameScene')). | En cada sistema implementar `destroy()`/`shutdown()` que desuscribe del bus; hookear `scene.events.once('shutdown', ...)`. Verificar al tercer Retry que no hay eventos duplicados. |
| Memory leak por tweens de la flecha o del tint pulsante que quedan huérfanos al morir el enemigo. | Guardar referencia al tween en la entidad y `tween.stop()` en `destroy()`; lo mismo para la flecha en `_startTransition()`. |
| `scene.tweens.pauseAll()` también pausa los tweens del overlay de pausa y se rompe. | Crear el tween del overlay después de pausar los demás, o usar un `timeline` separado marcado con `ignoreParentPause`. |
| Web Audio API bloqueada hasta user gesture en Chrome. | `AudioContext` se crea lazy en el primer `play()` tras input; TitleScene requiere tecla para avanzar así que para cuando arranca GameScene ya hubo gesture. |
| `runChildUpdate: true` en el grupo de enemigos espera que cada child tenga `preUpdate`, no `update`. | Implementar `preUpdate(time, delta)` en `Enemy` en vez de `update`, o bindear `runChildUpdate` correctamente. Verificar en Phaser docs. |
| La flecha aparece pero el player no puede cruzar porque el clamp no se expandió. | Test explícito post-3.8: loggear `getClamp()` durante `ARENA_CLEARED` y confirmar que `xMax` extendió +60. |
| Double Trouble spawnea los 2 Tanks en mismo Y por azar. | Forzar `yLeft` en tercio superior, `yRight` en tercio inferior (o random con mínimo de separación de 40px). |
| Anti-stack del `hit` bleep no se resetea y nunca más suena. | Resetear flag con `scene.events.on(Phaser.Scenes.Events.POST_UPDATE, ...)` en cada frame. |

## 7. Estimación

- Tareas 3.1–3.3 (setup de contratos): ~1.5 h.
- Tareas 3.4–3.5 (Enemy + subclases): ~3 h (la tarea más pesada por la state machine).
- Tareas 3.6–3.7 (MilestoneTemplates + WaveManager): ~2.5 h.
- Tareas 3.8–3.9 (ArenaController + Parallax): ~2.5 h.
- Tareas 3.10–3.11 (HUD + PauseOverlay): ~2 h.
- Tareas 3.12–3.13 (TitleScene + GameOverScene): ~2 h.
- Tareas 3.14 (integración GameScene): ~1.5 h.
- Tareas 3.15–3.16 (leak test + polish): ~1.5 h.

**Total:** ~16–18 h de trabajo enfocado, distribuibles en 3–4 días.

## 8. Hand-off a M4

Al cerrar M3, M4 hereda:
- Un event bus completo. M4 solo agrega eventos si aparece nueva feature (ej: `ITEM_PICKED_UP`).
- `AudioManager` con una interfaz estable `play(key, opts)`. M4 solo reemplaza el cuerpo por `scene.sound.play(...)` usando archivos reales del manifest.
- `assetManifest.js` listo para ser poblado con PNGs y WAVs; `PreloadScene` ya lo recorre.
- `Enemy` con ganchos `onAttackWindupStart`, `onDeath`, etc. M4 puede swap el `Rectangle` por `Sprite` con animaciones sin tocar la state machine.
- `Parallax` con estructura de TileSprites correcta; M4 solo cambia la textura placeholder por la pintada.
- HUD con `uiCam` ya separada — cuando M4 agregue post-FX (bloom, CA) al `mainCam`, la UI queda intacta.
- `ArenaController` con FSM sólido; M5 (Fase C) puede agregar zoom dramático en arena boss sin refactor.

Queda pendiente para M4:
- Asset pipeline: reemplazo de placeholders por pixel art real, spritesheets + Aseprite animations.
- SFX reales (WAV) y música (OGG).
- Partículas `hit_spark`, `enemy_death` fade con sprite animado.
- Bitmap font para HUD.
- Ajuste final de balance tras playtest (tocar `WAVE_CONFIG`, no código).

## 9. Ejecución con subagentes (contexto aislado)

M3 es el milestone más paralelizable después de M1: muchos sistemas se construyen independientemente y convergen en `GameScene` al final. Se organiza en 6 olas.

### Ola 1 — Contratos y configs (paralelo, 3 subagentes)
Archivos independientes, sin dependencias cruzadas:
- **3.1** — ampliar `utils/eventBus.js` con EVENTS de M3.
- **3.2** — `systems/AudioManager.js` stub con bleeps Web Audio.
- **3.3** — `config/waves.js` con `WAVE_CONFIG`.

### Ola 2 — Entidades enemigo (secuencial, 1 subagente)
Runner y Tank extienden `Enemy`; si se paralelizan 3.4 y 3.5 un subagente sobrescribe el otro o uno queda sin base. Un único subagente encadena 3.4 → 3.5:
- **3.4** — `entities/Enemy.js` base con state machine.
- **3.5** — `entities/Runner.js` y `entities/Tank.js`.

Depende de Ola 1 (usa `EVENTS` nuevos).

### Ola 3 — Sistemas de combate extendido (paralelo, 3 subagentes)
Independientes entre sí; cada uno toca un archivo distinto:
- **3.6** — `systems/MilestoneTemplates.js`.
- **3.8** — extender `world/ArenaController.js` (FSM, flecha, transición).
- **3.9** — `world/Parallax.js` stub con TileSprites.

Depende de Ola 2 (solo indirectamente — ninguno importa Enemy directamente; se puede empezar en cuanto cierra Ola 1 si hay disponibilidad).

### Ola 4 — WaveManager (secuencial, 1 subagente)
Depende de `MilestoneTemplates` (3.6), `Runner/Tank` (3.5), `ArenaController` (3.8):
- **3.7** — `systems/WaveManager.js`.

### Ola 5 — UI y escenas (paralelo, 4 subagentes)
Los 4 son archivos separados, ninguno toca los otros:
- **3.10** — extender `ui/HUD.js` con WAVE + KILLS.
- **3.11** — `ui/PauseOverlay.js`.
- **3.12** — `scenes/TitleScene.js`.
- **3.13** — `scenes/GameOverScene.js`.

### Ola 6 — Integración y validación (secuencial, 1 subagente por tarea)
Cada una depende de la anterior:
- **3.14** — wiring de todo en `GameScene.js` (el más largo; un solo subagente con todo el contexto de M3).
- **3.15** — test de humo anti-leak (10 oleadas).
- **3.16** — polish de fades y timings.

### Checkpoints recomendados
- Después de Ola 2: confirmar que spawneando un Runner manual y un Tank manual en `GameScene.create` se ven las IA correctas (ALIGN_Z → CHARGE_X → ATTACK, tell amarillo del Tank).
- Después de Ola 4: confirmar que `waveManager.startWave(1)` spawnea 2 runners y que matarlos dispara `WAVE_CLEARED`.
- Después de 3.14: correr el loop completo Title → GameScene → oleada 1 → arena 2.

### Brief tipo para Ola 5 (escenas)
```
Contexto: M3 de OdaEmUp. Ya existen Player, Enemy, Runner, Tank, WaveManager, ArenaController, AudioManager.
Lee: specs/07-ui-hud.md §<secciones aplicables> y plans/03-milestone-3-fase-a-complete.md § Tarea 3.XX.
Archivo a crear: <path absoluto único>.
Done cuando: <criterio>.
Restricciones: NO modifiques GameScene.js (lo hace una tarea posterior), NO toques otros archivos.
```

### Ganancia esperada
Ejecución secuencial pura: ~16–18 h.
Con paralelización: ~10–12 h wall-clock (las olas 1, 3 y 5 son las más paralelizables; el cuello de botella es 3.14 que no se puede dividir).

## 10. Pendientes / decisiones abiertas

1. **Colores exactos de Runner y Tank en Fase A.** Propuesta: Runner `#e84a5f`, Tank `#c89a3a`. Confirmar contra paleta global spec 05 §4 antes de empezar Tarea 3.4. Si spec 05 ya define estos rects, usar esos.
2. **Shadow del enemigo en Fase A.** Spec 02 §8 dice "ellipse bajo cada enemigo". En Fase A, ¿lo dibujamos con `scene.add.ellipse` placeholder, o lo diferimos a M4 junto con el player shadow? Recomendación: incluir placeholder simple en Tarea 3.4 para mantener el depth sorting visual consistente.
3. **`preUpdate` vs `update` en `Enemy`.** Decidir en Tarea 3.4: si extendemos `Phaser.GameObjects.Rectangle`, Phaser llama `preUpdate` automáticamente si el objeto está en un grupo con `runChildUpdate`. Confirmar con un test simple antes de implementar toda la state machine.
4. **Double Trouble: ¿los Tanks spawneados simultáneamente cuentan para `maxAlive=5`?** Sí por defecto (no hay excepción en spec 06). Confirmar no se degrada experiencia.
5. **Audio en la TitleScene.** Spec no lo menciona. Dejarla sin audio salvo un bleep al aceptar start (opcional). No bloquea M3.
6. **Escena inicial en `main.js`.** Si M2 arrancaba directamente en `GameScene` para testear, ahora pasa a `TitleScene`. Documentar en CHANGELOG interno.
7. **Teclas `[R]/[T]/[Enter]` en GameOver.** Spec 07 §5.3 dice `Enter` equivale a `R`. Confirmar que no choca con otro input del browser.
