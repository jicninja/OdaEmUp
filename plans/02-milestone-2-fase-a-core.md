# OdaEmUp — Plan Milestone 2: Fase A Core

## 1. Objetivo
Cerrar el gameplay loop sistémico mínimo de OdaEmUp usando solo placeholders de colores (Fase A, spec 05 §2/§12): un rectángulo azul (player) se mueve en 8 direcciones dentro de la franja caminable, ataca generando un hitbox temporal con Z-tolerance, y un rectángulo rojo dummy (Enemy estático) puede ser golpeado hasta morir con AoE, hitstop, knockback, i-frames y eventos del bus funcionando. El HUD muestra la barra de HP con tween. Queda listo para enchufar IA y oleadas en M3.

## 2. Alcance

### Incluido
- `utils/placeholders.js` generador de CanvasTextures sólidas por key/color/dim.
- `utils/depth.js` helper `depth = y`.
- `entities/Player.js` completo: input 4 direcciones, clamp Y, facing, state machine (IDLE/WALK/ATTACK/HURT/DEATH), `attack()` con hitbox temporal (Windup 100 / Active 80 / Recovery 120 ms), `takeDamage()` con i-frames 600ms, knockback 20px y flash, `depth = y`, escala-por-Y opcional (se deja la fórmula pero aplicada cruda porque no hay perspectiva real en Fase A).
- `entities/Hitbox.js`: rectángulo no sólido con `damage`, `ownerRef`, `impactedSet`, `ttl`.
- `entities/Enemy.js` base (dummy estático): HP 20, `takeDamage()`, flash, knockback, muerte y `destroy()`; sin IA ni ataque propio.
- `systems/CombatSystem.js`: overlap `playerHitboxes` vs `enemies`, validación Z-tolerance ≤ 12px, validación de i-frames, AoE (set por hitbox), hitstop 50ms en atacante y target, emisión de `HIT_CONNECTED`, stub de anti-stack para el SFX.
- `systems/InputManager.js`: wrapper delgado sobre `scene.input.keyboard` con `isDown(action)` y `justDown(action)` para las teclas del spec 01 §4 (solo el subset necesario: A/D/W/S + flechas + J/Espacio + una tecla debug).
- `world/ArenaController.js` minimal: estado `ARENA_ACTIVE` fijo, cámara fija, clamp del player a `[xMin, xMax, yMin, yMax]` de la arena 0 (sin transiciones ni flecha de avanzar).
- `ui/HUD.js` minimal: barra de HP siguiendo spec 07 §2.2 (icono corazón rect, barra tween 200ms al bajar, borde, texto `HP/MAX`) + texto fijo `WAVE 1`. Sin contador de KILLS.
- `scenes/GameScene.js` wiring completo: crea ArenaController, Player, 1 Enemy dummy, CombatSystem, HUD. Tecla debug para simular daño al player.

### No incluido (va a M3+)
- IA de Runner y Tank, hitboxes enemigos, ataque enemigo real.
- `WaveManager` y oleadas (spec 06).
- `ARENA_CLEARED` / `TRANSITIONING`, flecha de avanzar, parallax, perspectiva, escala-por-Y como sistema global.
- `GameOverScene` flow completo (M2 emite `PLAYER_DIED` pero no transiciona).
- HUD de `KILLS` y pulse de `WAVE`.
- `PauseOverlay`, `TitleScene` con prompts.
- `AudioManager` real: en M2 queda no-op o un stub; `swing`/`hit`/`player_hurt`/`enemy_death` llegan en M3.
- Post-FX (Bloom, CA, DOF), Light2D, sombras elípticas (spec 05 Fase C = M5).

## 3. Pre-requisitos
- M1 completado: Vite + Phaser bootstrap, 5 escenas stub, event bus `utils/eventBus.js` con `EVENTS` (spec 08 §6), `makePlaceholderTexture` presente, `config/game.js` 480×270 WebGL, configs cargadas, canvas navegable entre escenas.
- Specs leídos: **01** (completo), **03** (completo), **04** §1–§3.1 (solo ARENA_ACTIVE y clamps), **05** §2 Fase A / §11.1 dimensiones / §12 placeholders, **07** §2.2 HP bar, **08** §3 estructura + §6 event bus.

## 4. Tareas

### Tarea 2.1 — `utils/placeholders.js` completo
- **Spec(s):** 05 §12; 05 §11.1 dimensiones player; 05 §11.2/§11.3 dimensiones enemy.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/placeholders.js`
- **Descripción:** Completar el helper `makePlaceholderTexture(scene, key, width, height, color)` ya stub de M1 para que genere y registre un `CanvasTexture` sólido bajo el key dado. Agregar función `makeAllPlayerPlaceholders(scene)` y `makeAllEnemyPlaceholders(scene)` que generen las keys usadas por los estados (ver sub-pasos).
- **Sub-pasos:**
  1. Implementar `makePlaceholderTexture`: `scene.textures.createCanvas(key, w, h)`, pintar rect sólido con el color (fillStyle + fillRect), `refresh()`.
  2. Idempotencia: si `scene.textures.exists(key)`, hacer early return para tolerar reload/HMR.
  3. Exportar `makeAllPlayerPlaceholders(scene)` que genera: `player_idle` (32×48, `#2e6fb5`), `player_walk` (32×48, `#2e6fb5`), `player_attack` (48×48, `#9fe1f5`), `player_hurt` (32×48, `#ff4b6e`), `player_death` (32×48, `#4a4a66`).
  4. Exportar `makeAllEnemyPlaceholders(scene)` que genera `enemy_dummy` (32×48, `#e04b3a`). Alineado con Runner para re-uso futuro.
- **Done cuando:** llamar las funciones en `PreloadScene` no tira error; en `GameScene` `this.add.image(x, y, 'player_idle')` muestra un rect azul del tamaño correcto.
- **Test manual:** temporalmente poner `scene.add.image(100, 100, 'player_attack')` al final de `GameScene.create()`; debe verse rect celeste 48×48.

### Tarea 2.2 — `utils/depth.js`
- **Spec(s):** 01 §10 (depth = y); 05 §5 layer entities.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/utils/depth.js`
- **Descripción:** Exportar helper `updateDepth(sprite)` que hace `sprite.setDepth(sprite.y)`, y constante `DEPTH_HUD = 10000` para que la UI nunca compita con sprites del mundo.
- **Sub-pasos:**
  1. Crear archivo, export named `updateDepth(sprite)`.
  2. Export `DEPTH_HUD = 10000`.
- **Done cuando:** archivo existe, import desde Player no rompe.
- **Test manual:** cubierto por criterio de aceptación §5 (player pasa por detrás del dummy al tener `y` menor).

### Tarea 2.3 — `systems/InputManager.js`
- **Spec(s):** 01 §4 controles.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/systems/InputManager.js`
- **Descripción:** Clase thin que expone un API estable sobre `scene.input.keyboard`. Registra `A/D/W/S/←/→/↑/↓/J/Espacio` + una tecla debug `H` (simula hit al player). Métodos `isDown(action)` y `justDown(action)` con acciones `left|right|up|down|attack|debugHurt`.
- **Sub-pasos:**
  1. En `constructor(scene)` crear `this.keys = scene.input.keyboard.addKeys({...})` con las teclas del spec 01 §4.
  2. Exponer `getMoveVector()` que devuelve `{x, y}` no normalizado (Player decide).
  3. Exponer `isAttackJustDown()` (usa `Phaser.Input.Keyboard.JustDown` sobre J y Space).
  4. Exponer `isDebugHurtJustDown()` para la tecla H.
- **Done cuando:** presionar teclas produce los vectores esperados y `JustDown` dispara una vez por pulsación.
- **Test manual:** agregar `console.log(inputManager.getMoveVector())` en update; presionar D y verificar `{x:1, y:0}`.

### Tarea 2.4 — `entities/Hitbox.js`
- **Spec(s):** 01 §6 hitbox; 03 §2 modelo hitbox, §2.2 grupos, §4.1 set de impactados.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Hitbox.js`
- **Descripción:** Clase que extiende `Phaser.GameObjects.Zone` con arcade body. Campos: `damage`, `ownerRef` (referencia al atacante para Z-tolerance), `impactedSet` (`Set`), `ttl` (ms). Se agrega al grupo `scene.playerHitboxes`. Se auto-destruye al expirar `ttl`.
- **Sub-pasos:**
  1. Constructor `(scene, x, y, w, h, { damage, ownerRef, ttl })`.
  2. `scene.physics.add.existing(this)` con body no sólido (`body.setAllowGravity(false)`, `body.moves = false`).
  3. `this.impactedSet = new Set()` para AoE tracker.
  4. `scene.time.delayedCall(ttl, () => this.destroy())`.
  5. Override `preDestroy()` para remover del grupo si corresponde.
- **Done cuando:** desde Player podés instanciar `new Hitbox(scene, x, y, 24, 32, { damage: 15, ownerRef: this, ttl: 80 })` y vive 80ms exactos.
- **Test manual:** activar `scene.physics.world.createDebugGraphic()` temporal; ver rect verde aparecer/desaparecer con cada ataque.

### Tarea 2.5 — `entities/Player.js` movimiento + state machine
- **Spec(s):** 01 §2 stats, §3 states, §4 controles, §5 movimiento, §10 integración.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js`
- **Descripción:** Clase `Player extends Phaser.GameObjects.Sprite` con body arcade no sólido. Estados IDLE/WALK/ATTACK/HURT/DEATH vía string `this.state`. Update consume `InputManager`, normaliza diagonal, aplica clamp Y (`yMin=170, yMax=250` spec 04 §2.1), actualiza facing con `setFlipX`, actualiza `depth = y`. No implementa aún `attack()` ni `takeDamage()` (tareas 2.6 y 2.7).
- **Sub-pasos:**
  1. Constructor: cargar textura `player_idle`, `scene.add.existing(this)`, `scene.physics.add.existing(this)`; `this.hp = 100; this.maxHp = 100; this.state = 'IDLE'; this.facing = 1; this.frozen = false`.
  2. `update(dt, input)`: si `frozen` o state === DEATH, return early. Leer `input.getMoveVector()`.
  3. Normalizar vector si magnitud > 1. Aplicar `x += vx * 80 * dt; y += vy * 60 * dt`.
  4. Clamp `y` a `[170, 250]`. Clamp `x` se deja al ArenaController.
  5. Si `vx !== 0` actualizar `this.facing = sign(vx)` y `setFlipX(vx < 0)`.
  6. Transición IDLE ↔ WALK según input (si state no es ATTACK/HURT/DEATH).
  7. Al final: `this.setDepth(this.y)`.
- **Done cuando:** player azul se mueve con A/D/W/S, se detiene al soltar, no sale de la franja yMin/yMax, mira a la izquierda al caminar izquierda.
- **Test manual:** caminar las 8 direcciones; ver que diagonal no sea más rápida que cardinal (cronometrar cruzar de yMin a yMax: debería tardar ~1.3s en vertical puro y ~1.3s en diagonal).

### Tarea 2.6 — `entities/Player.js` método `attack()`
- **Spec(s):** 01 §6 ataque, timing y hitbox; 03 §2.1 ciclo de vida; 08 §6 EVENTS.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js` (mismo, extender)
- **Descripción:** Agregar `attack()` que transiciona a ATTACK y usa `scene.time.delayedCall` en cadena: Windup 100ms (sin hitbox) → Active 80ms (crea Hitbox en `playerHitboxes`) → Recovery 120ms → volver a IDLE/WALK. Emite `EVENTS.PLAYER_ATTACKED` al iniciar.
- **Sub-pasos:**
  1. Si `state === 'ATTACK' || 'HURT' || 'DEATH'`, ignorar input de ataque.
  2. `this.state = 'ATTACK'`, `scene.events.emit(EVENTS.PLAYER_ATTACKED, { x, y, facing })`.
  3. `setTexture('player_attack')`.
  4. `delayedCall(100, () => { crearHitbox() })`: `new Hitbox(scene, this.x + this.facing*(16+12), this.y, 24, 32, { damage: 15, ownerRef: this, ttl: 80 })`.
  5. `delayedCall(180, () => { /* hitbox se autodestruye sola */ })`.
  6. `delayedCall(300, () => { this.state === 'HURT' || this.state === 'DEATH' ? null : (setTexture('player_idle'), this.state = 'IDLE') })`.
  7. En `update`, detectar `input.isAttackJustDown()` y llamar `this.attack()`.
- **Done cuando:** presionar J crea un hitbox visible 80ms del lado correcto según facing; no se puede spamear (segundo J durante ATTACK es ignorado).
- **Test manual:** con debug de physics activo, girar a izquierda y atacar → rect hitbox aparece a la izquierda; girar a derecha → aparece a la derecha. Medir con timestamps que Active dure ~80ms.

### Tarea 2.7 — `entities/Player.js` `takeDamage()` + i-frames + flash
- **Spec(s):** 01 §7 recibir daño; 03 §6 i-frames; 03 §8 knockback; 08 §6 EVENTS.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js` (extender)
- **Descripción:** Método `takeDamage(amount, fromX, fromY)`. Si `iframes || state === 'DEATH'` → return. Baja HP, transición HURT, knockback 20px en dir opuesta al atacante (clampeado a yMin/yMax), flash de tint blanco alternando 100ms, i-frames 600ms. Emite `PLAYER_TOOK_DAMAGE`. Si `hp <= 0`, transición DEATH y emite `PLAYER_DIED` tras 300ms.
- **Sub-pasos:**
  1. Campo `this.iframes = false`.
  2. Guardar contra `iframes` y `state === 'DEATH'`.
  3. `this.hp = max(0, this.hp - amount)`; `scene.events.emit(EVENTS.PLAYER_TOOK_DAMAGE, { amount, hp: this.hp })`.
  4. Calcular `dir = normalize({x: this.x - fromX, y: this.y - fromY})`; aplicar `this.x += dir.x * 20; this.y += dir.y * 20; clamp y`.
  5. `this.state = 'HURT'; this.iframes = true; setTexture('player_hurt')`.
  6. Tween de `tint`: alternar `0xffffff ↔ 0xffffff` con alpha flicker o usar `scene.tweens.add({ targets: this, alpha: 0.5, yoyo: true, repeat: 5, duration: 100 })`.
  7. `delayedCall(600, () => { this.iframes = false; this.alpha = 1; if (this.hp > 0) { this.state = 'IDLE'; setTexture('player_idle'); } })`.
  8. Si `hp === 0`: `this.state = 'DEATH'; setTexture('player_death'); delayedCall(300, () => scene.events.emit(EVENTS.PLAYER_DIED, {}))`.
- **Done cuando:** llamar `player.takeDamage(25, x+100, y)` baja HP a 75, lanza al player 20px a la izquierda, parpadea 600ms, y un segundo `takeDamage` dentro de esa ventana no aplica daño.
- **Test manual:** apretar H (debug hurt) en GameScene → player parpadea, HP baja, segundo H inmediato no baja. Esperar >600ms, apretar H de nuevo → baja.

### Tarea 2.8 — `entities/Enemy.js` dummy estático
- **Spec(s):** 02 parcial (solo dummy receptor); 03 §5 flujo daño, §6 i-frames, §8.2 knockback 16px (usamos Runner), §9 hitstop.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Enemy.js`
- **Descripción:** Clase `Enemy extends Phaser.GameObjects.Sprite` con arcade body, HP 20, `state = 'IDLE'`, `takeDamage(amount, fromX, fromY)` que aplica daño, flash, knockback 16px, i-frames 200ms, y muerte cuando HP ≤ 0 (emite `ENEMY_KILLED`, destroy). Sin IA, sin update lógico (solo `setDepth(this.y)`).
- **Sub-pasos:**
  1. Constructor `(scene, x, y, { key = 'enemy_dummy', hp = 20 })`; `add.existing`, `physics.add.existing`.
  2. `this.hp = hp; this.state = 'IDLE'; this.iframes = false; this.frozen = false`.
  3. `takeDamage(amount, fromX, fromY)`: guard con `iframes` y `state === 'DEAD'`. Baja HP. Emite nada (el CombatSystem emite HIT_CONNECTED); knockback 16px clamp yMin/yMax; flash tint blanco 120ms; i-frames 200ms.
  4. Si `hp <= 0`: `this.state = 'DEAD'`; emitir `EVENTS.ENEMY_KILLED` con `{ type: 'dummy', x, y, xp: 0 }`; `scene.time.delayedCall(150, () => this.destroy())`.
  5. `update()`: si `frozen` return; `setDepth(this.y)`.
- **Done cuando:** spawneado en (300, 210), visible como rect rojo; recibe daño al ser golpeado; muere al 2º golpe (15+15 ≥ 20).
- **Test manual:** spawnear 1 enemy, atacarlo 2 veces → desaparece. Verificar knockback visible (salta ~16px al ser golpeado).

### Tarea 2.9 — `systems/CombatSystem.js`
- **Spec(s):** 03 §2.2 grupos, §3 Z-tolerance, §4.1 AoE y set de impactados, §5 flujo canónico, §9 hitstop; 08 §6 EVENTS.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/systems/CombatSystem.js`
- **Descripción:** Clase `CombatSystem` creada por `GameScene.create()`. Crea grupos `scene.playerHitboxes` y `scene.enemies`. Registra overlap `playerHitboxes` vs `enemies` con callback que valida Z-tolerance, i-frames, y set de ya-impactados del hitbox. Aplica daño al enemigo, emite `HIT_CONNECTED`, aplica hitstop 50ms al atacante y al target, hace stub anti-stack del SFX hit (flag booleano por frame).
- **Sub-pasos:**
  1. Constructor `(scene)` crea `scene.playerHitboxes = scene.physics.add.group()` y `scene.enemies = scene.physics.add.group({ runChildUpdate: true })`.
  2. `scene.physics.add.overlap(scene.playerHitboxes, scene.enemies, this._onHit, null, this)`.
  3. `_onHit(hitbox, enemy)`: validar `Math.abs(hitbox.ownerRef.y - enemy.y) <= 12` (spec 03 §3); si no, return.
  4. Validar `!enemy.iframes && enemy.state !== 'DEAD'`.
  5. Validar `!hitbox.impactedSet.has(enemy)`; si ya, return. Agregar al set.
  6. `enemy.takeDamage(hitbox.damage, hitbox.ownerRef.x, hitbox.ownerRef.y)`.
  7. Emit `EVENTS.HIT_CONNECTED` con `{ attacker: hitbox.ownerRef, target: enemy, damage: hitbox.damage, x: enemy.x, y: enemy.y }`.
  8. Hitstop: `hitbox.ownerRef.frozen = true; enemy.frozen = true; scene.time.delayedCall(50, () => { hitbox.ownerRef.frozen = false; enemy.frozen = false; })`. **Nota:** si `ownerRef` ya está frozen por otro target en el mismo frame, no se duplica (spec 03 §9.2).
  9. Anti-stack SFX stub: si `this._hitSfxPlayedThisFrame`, skip SFX log; setear flag true y resetear en `update()` o post-frame.
- **Done cuando:** con 1 enemy alineado Z, el ataque del player lo daña exactamente una vez por ataque (aunque el hitbox dure 80ms). Con 2 enemies alineados XY+Z, ambos reciben daño del mismo ataque. Con enemy desalineado en Z por >12px, no recibe daño.
- **Test manual:**
  - Spawnear dummy en (250, 200), player en (200, 200), atacar → daño aplica.
  - Spawnear dummy en (250, 170), player en (200, 210), atacar → `|170-210|=40 > 12`, no daña.
  - Spawnear 2 dummies en (250, 200) y (260, 200), atacar → ambos pierden HP.
  - Hitstop: al conectar, el player queda inmóvil ~50ms (se nota mejor moviéndose mientras pega).

### Tarea 2.10 — `world/ArenaController.js` minimal
- **Spec(s):** 04 §1–§2.1 dimensiones, §3.1 ARENA_ACTIVE, §6 cámara.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/world/ArenaController.js`
- **Descripción:** Controlador minimal. Constructor `(scene, player)`. Setea cámara fija en arena 0 (`scrollX = 0`). Expone `update()` que clampa el player a `[xMin=24, xMax=456]` de la arena 0. State queda fijo en `ARENA_ACTIVE` (sin transiciones en M2).
- **Sub-pasos:**
  1. Constantes arena: `ARENA_WIDTH = 480`, `X_MIN = 24`, `X_MAX = 456`, `Y_MIN = 170`, `Y_MAX = 250`.
  2. `scene.cameras.main.setScroll(0, 0)`; `setBounds(0, 0, ARENA_WIDTH, 270)` (para evitar drift accidental en M2).
  3. `update()`: `player.x = Phaser.Math.Clamp(player.x, X_MIN, X_MAX)`; Y ya lo clampa Player (defensivo: también acá).
  4. Exponer `this.state = 'ARENA_ACTIVE'` para que HUD/otros sistemas puedan leer (no cambia en M2).
- **Done cuando:** el player no puede salirse por los bordes izquierdo/derecho del canvas; Y respeta 170–250.
- **Test manual:** caminar contra el borde izquierdo → se frena en `x=24`. Contra el derecho → se frena en `x=456`.

### Tarea 2.11 — `ui/HUD.js` barra de HP
- **Spec(s):** 07 §2.2 HP bar; 07 §10 listeners; 08 §6 EVENTS.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/ui/HUD.js`
- **Descripción:** Clase `HUD` creada por `GameScene`. Dibuja en una cámara UI o con `setScrollFactor(0)` (Fase A se puede simplificar con scrollFactor 0 y depth alto). Elementos: icono corazón placeholder (rect 10×10 en (8,8), color `#ff4b6e`), barra de fondo (80×8 en (22,9), `#2f2f44`), barra de fill (80×8 en (22,9), `#ff4b6e`), borde 1px `#ecece4`, texto numérico `hp/max` a la derecha. Listener de `PLAYER_TOOK_DAMAGE` tweenea el ancho del fill en 200ms. Texto fijo `WAVE 1` en esquina sup der.
- **Sub-pasos:**
  1. Constructor `(scene, player)`. Leer `player.hp / player.maxHp`.
  2. Crear rectángulos con `scene.add.rectangle` y texto con `scene.add.text(..., 'monospace 8px', { color: '#ffffff' })`.
  3. Aplicar `setScrollFactor(0)` y `setDepth(DEPTH_HUD)` a todos los elementos.
  4. Listener: `scene.events.on(EVENTS.PLAYER_TOOK_DAMAGE, ({ amount, hp }) => scene.tweens.add({ targets: this.fill, width: 80 * (hp / player.maxHp), duration: 200 }))`.
  5. Actualizar texto numérico junto con el tween (`onUpdate` o `onComplete`).
  6. Texto fijo `WAVE 1` en (432, 8) aprox. Sin pulse (M3).
- **Done cuando:** al iniciar la escena la barra se ve llena con `100/100`; al recibir daño, la barra tweenea a 85/100 en 200ms y el número se actualiza.
- **Test manual:** presionar H (debug hurt simulando 15 de daño) → la barra baja con tween visible, texto dice `85/100`. Repetir hasta 0 → texto `0/100`.

### Tarea 2.12 — `scenes/GameScene.js` wiring + tecla debug
- **Spec(s):** 01, 03, 04 §3.1, 07 §2.2, 08 §5.
- **Archivos:** `/Users/ignaciocastro/Odaclick/OdaEmUp/src/scenes/GameScene.js`
- **Descripción:** Escena que arma todo: llama `makeAllPlayerPlaceholders` y `makeAllEnemyPlaceholders` en `create()` (si no lo hizo ya `PreloadScene` en Fase A, lo hacemos acá para seguridad), instancia `InputManager`, `ArenaController`, `CombatSystem`, `Player` en (100, 210), un `Enemy` dummy en (300, 210) y lo agrega a `scene.enemies`. Crea `HUD`. Implementa tecla debug `H` para `player.takeDamage(15, player.x + 100, player.y)`. En `update(time, delta)` llama a `inputManager`, `player.update(dt, input)`, `arenaController.update()`, pasa a enemies por `runChildUpdate`.
- **Sub-pasos:**
  1. `create()`: generar placeholders; crear `this.inputManager`, `this.arena`, `this.combat`.
  2. Instanciar `this.player = new Player(this, 100, 210)`.
  3. Instanciar `const dummy = new Enemy(this, 300, 210); this.enemies.add(dummy)`.
  4. `this.hud = new HUD(this, this.player)`.
  5. En `update(t, d)`: `const dt = d / 1000`; `this.player.update(dt, this.inputManager)`; `this.arena.update()`; si `this.inputManager.isDebugHurtJustDown()` → `this.player.takeDamage(15, this.player.x + 100, this.player.y)`.
  6. Escuchar `EVENTS.PLAYER_DIED` → `console.log('player died — GameOver flow en M3')` (no hacemos fade aún).
- **Done cuando:** ingresar a GameScene muestra player azul, dummy rojo, HUD con barra, y todo el loop descrito en criterios §5 funciona.
- **Test manual:** cubre todos los criterios de aceptación del milestone § 5 (ver abajo).

## 5. Criterios de aceptación del milestone
- [ ] El player se mueve en 8 direcciones respetando `yMin=170 / yMax=250`; diagonal no es más rápida que cardinal.
- [ ] Soltar tecla detiene inmediatamente el movimiento (sin inercia).
- [ ] Ataque genera hitbox durante exactamente 80ms de Active (Windup 100ms antes, Recovery 120ms después; 300ms totales, no se puede spamear).
- [ ] Hitbox daña al enemigo dummy si hay overlap XY **Y** `|player.y - enemy.y| ≤ 12px`.
- [ ] AoE: colocando 2 dummies alineados en Z, ambos reciben daño con un solo ataque.
- [ ] Hitstop de 50ms visible al conectar: player y enemigo se quedan quietos; el mundo (cámara, timers) sigue.
- [ ] Barra de HP baja con tween de 200ms cuando el player recibe daño (tecla debug H simula).
- [ ] i-frames de 600ms funcionan: segundo golpe consecutivo dentro de esa ventana no daña.
- [ ] Enemy dummy muere al recibir daño acumulado ≥ 20 HP (2 golpes de 15 alcanza) y emite `ENEMY_KILLED`.
- [ ] `depth = y`: si el player tiene `y` menor que el dummy, queda detrás visualmente (se solapa por abajo).
- [ ] Clamp horizontal del ArenaController: player no sale de `[24, 456]`.
- [ ] Eventos emitidos con payloads correctos: `PLAYER_ATTACKED { x, y, facing }`, `HIT_CONNECTED { attacker, target, damage, x, y }`, `PLAYER_TOOK_DAMAGE { amount, hp }`, `ENEMY_KILLED { type, x, y, xp }`, `PLAYER_DIED {}` (verificable con `scene.events.on(..., console.log)` en debug).
- [ ] Ningún string literal de evento en código fuera de `utils/eventBus.js`.
- [ ] Ninguna llamada a `scene.sound.play` (el audio llega en M3).

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| `setDepth(this.y)` se olvida en algún sprite y se ve mal ordenado | Centralizar en `utils/depth.js::updateDepth(sprite)` y llamarlo al final de `update()` en Player y Enemy. Test manual explícito en §5. |
| Hitbox no se destruye y se acumula leak | `delayedCall(ttl, destroy)` es robusto en Phaser; además `preDestroy` limpia referencias. Verificar con `scene.playerHitboxes.getLength()` que vuelve a 0 entre ataques. |
| Hitstop colisiona con frames de ataque (delayedCall sigue corriendo durante frozen) | Los `delayedCall` de attack no se pausan con `frozen`. Es aceptable en M2 (el hitstop es solo 50ms, 1/6 del ataque). Si molesta, M3 pausa con `scene.time.timeScale`. |
| i-frames del player bloquean ATTACK o movimiento por error | Spec 03 §6: i-frames NO bloquean acciones, solo daño. Revisar que el guard sea `if (iframes) return` solo dentro de `takeDamage`, nunca en `attack()` o `update()`. |
| Phaser genera warning al crear CanvasTexture con un key existente (HMR) | Guard `if (scene.textures.exists(key)) return` en `makePlaceholderTexture`. |
| Body del player o enemy choca físicamente con el hitbox | Los hitboxes son `Zones` con overlap (no colision). Asegurarse de registrar con `physics.add.overlap`, no `add.collider`. |
| AoE cuenta 2 veces al mismo enemigo durante los 80ms de active | `impactedSet` en el propio hitbox resuelve. Test explícito: 1 enemy recibe solo 15 de daño (no 30+) por ataque. |
| Knockback saca al enemy/player de `[yMin, yMax]` | Aplicar `Clamp` explícito en `takeDamage` tras aplicar desplazamiento. |

## 7. Estimación
Tareas: **12 atómicas**. Horas estimadas: **60–80 min por tarea promedio → 12–16 horas totales de trabajo enfocado**. Realista con testing manual integrado: **2–3 días de desarrollo**. Tarea más pesada: 2.9 CombatSystem (~90 min por el overlap + Z + AoE + hitstop juntos). Tareas más livianas: 2.1, 2.2, 2.3, 2.10 (~30–45 min cada una).

## 8. Hand-off a M3
Al cerrar M2, M3 arranca con:
- `Enemy.js` base lista para extender → `Runner.js` y `Tank.js` solo agregan IA y `attack()`.
- `CombatSystem` ya maneja `enemyHitboxes` conceptualmente (los grupos están creados; solo falta registrar overlap `enemyHitboxes vs player` cuando exista).
- Evento bus completo de combate ya emitiendo → `AudioManager` solo necesita `.on(EVENTS.HIT_CONNECTED, ...)` para reproducir `hit.wav`.
- `ArenaController` con hooks preparados para `WaveManager` (ver `this.state`).
- `HUD` listo para agregar `KILLS` listener de `ENEMY_KILLED` (es una línea más).
- Tecla debug H puede reciclarse como "simular daño" durante playtest de IA.

## 9. Ejecución con subagentes (contexto aislado)

M2 tiene una **cadena de dependencias fuerte** (Player construye sobre InputManager/Hitbox; CombatSystem depende de Player+Enemy+Hitbox; GameScene integra todo). Menos paralelizable que M1. Se organiza en 5 olas.

### Ola 1 — Fundamentos independientes (paralelo, 4 subagentes)
Ninguno depende de otro; cada uno toca un archivo distinto:
- **2.1** — `utils/placeholders.js` (completar helper + generadores)
- **2.2** — `utils/depth.js`
- **2.3** — `systems/InputManager.js`
- **2.4** — `entities/Hitbox.js`

### Ola 2 — Player básico (secuencial, 1 subagente)
Un solo subagente maneja las 3 tareas 2.5 → 2.6 → 2.7 porque todas tocan `entities/Player.js` y cada una construye sobre el estado de la anterior (state machine → attack → takeDamage):
- **2.5 + 2.6 + 2.7** — `entities/Player.js` completo.

**Importante:** no paralelizar 2.5/2.6/2.7 aunque "parezca" que se pueden dividir — son del mismo archivo y el orden importa. Si se despachan por separado, un subagente va a sobrescribir al otro.

### Ola 3 — Enemy dummy y Arena (paralelo, 2 subagentes)
Dependencias: ambos requieren que Player ya exista (usan posiciones, event bus):
- **2.8** — `entities/Enemy.js`
- **2.10** — `world/ArenaController.js`

### Ola 4 — Sistemas de integración (paralelo, 2 subagentes)
Requieren Player + Enemy + Hitbox existentes:
- **2.9** — `systems/CombatSystem.js`
- **2.11** — `ui/HUD.js`

### Ola 5 — Wiring final (secuencial, 1 subagente)
Importa todo lo anterior; debe ser el último:
- **2.12** — `scenes/GameScene.js` (reemplaza el stub de M1).

### Checkpoint intermedio recomendado
Entre Ola 2 y Ola 3, correr `npm run dev` y forzar temporalmente la creación del Player en `GameScene` para confirmar que se mueve y ataca (hitbox visible con physics debug). Si está roto, arreglar antes de seguir — más tarde es más caro.

### Brief tipo para Ola 2 (la más pesada)
```
Lee los specs 01 (completo) y 03 (completo) del proyecto.
Lee el plan 02-milestone-2-fase-a-core.md § Tareas 2.5, 2.6 y 2.7.
Implementa las 3 tareas EN ORDEN en el archivo /Users/ignaciocastro/Odaclick/OdaEmUp/src/entities/Player.js.
Después de cada tarea, verifica sus criterios "Done cuando" con un test manual mental (no tenés npm run dev aquí, pero razoná sobre qué debería pasar).
No crees otros archivos. No modifiques GameScene.js ni otros.
```

### Riesgo específico de M2
Si dos subagentes corren en paralelo y uno falla a mitad (por ejemplo, el de CombatSystem crashea porque asume una firma de Hitbox que todavía no existe), el juego queda roto hasta la próxima ola. Mitigación: verificar "Done cuando" de cada ola antes de lanzar la siguiente, aunque implique 1–2 min de pausa entre olas.

## 10. Pendientes / decisiones abiertas
- **Escala-por-Y en Fase A:** spec 01 §10 menciona aplicarla en `update()`. En Fase A (sin perspectiva real en fondo) aplicarla se ve raro. **Decisión propuesta:** omitirla en M2 y activarla en M5 Fase C junto con el suelo en perspectiva. Si se quiere anticipar, se agrega en 1 línea. Marcado como `// TODO fase C`.
- **Sombra elíptica:** spec 01 §10 la menciona; spec 05 §8 la define. Como depende de tener capa `ground` visible, se difiere a M5. En M2 no hay sombra.
- **Event payload `facing`:** spec 01 §10 no lo especifica explícitamente en `PLAYER_ATTACKED`. Lo agrego por utilidad para M3 (AudioManager podría querer pan izq/der). Si molesta, se quita sin impacto.
- **Flash del HP bar (spec 07 §2.2, borde amarillo 2 veces 300ms):** no está en los criterios §5 del milestone. Propuesta: implementarlo en M2 si sobra tiempo (es 1 tween simple), sino a M3 junto con KILLS y WAVE pulse.
- **Tecla debug:** elegí `H` (hurt) arbitrariamente. Si colisiona con algún binding futuro, reasignar. Dejar documentado en un comentario de `InputManager`.
- **`runChildUpdate` en el group `enemies`:** necesario para que `Enemy.update()` (que hace `setDepth(y)`) corra cada frame. Confirmado en sub-paso 2.9.1 y 2.12.
