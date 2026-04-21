# OdaEmUp — Spec 00: Overview (MVP)

## 1. Visión
Beat 'em up 2D side-scrolling con eje Z caminable, estilo Double Dragon / Final Fight con estética SNES pixel art. Endless mode: oleadas infinitas de enemigos con dificultad creciente hasta que el jugador muere.

## 2. Stack técnico
- **Engine:** Phaser 3 (última estable)
- **Lenguaje:** JavaScript puro (ES modules, sin TypeScript)
- **Build/Dev:** Vite (dev server rápido + build estático)
- **Dirección visual:** Fake HD-2D tipo Octopath Traveler (sprites pixel art + parallax profundo + luz 2D + post-FX)
- **Renderizado:** WebGL (obligatorio para post-FX y luz 2D), `pixelArt: true` en sprites, nearest-neighbor
- **Resolución interna:** 480x270 px (canvas lógico)
- **Resolución de display:** Full HD 1920x1080 (escalado entero ×4 exacto → 16:9 perfecto, sin blur, sin letterbox)
- **Escalado Phaser:** `Phaser.Scale.FIT` con `zoom: 4` o `ScaleManager` con `autoRound: true`
- **Post-processing:** Bloom + Chromatic Aberration + DOF leve (detalle en spec 05)
- **Física:** Phaser Arcade Physics (AABB), sin gravedad vertical global; el "salto visual" se simula con offset Y (ver spec 03)

## 3. Alcance MVP

### Incluido
- 1 jugador controlable (teclado)
- 2 tipos de enemigo: **Runner** (rápido, poco HP) y **Tank** (lento, mucho HP, más daño)
- 1 escenario único con scroll horizontal infinito (tileset que se repite)
- Sistema de oleadas escalonadas infinito
- Combate cuerpo a cuerpo: 1 ataque básico
- HUD mínimo: HP jugador, contador de enemigos derrotados, oleada actual
- Game over screen con retry
- Sonidos mínimos: golpe, muerte, hit recibido (placeholders)

### Excluido (NO en MVP)
- Salto / ataque aéreo
- Combos / especiales
- Armas recogibles
- Múltiples escenarios / boss
- Multiplayer / co-op
- Guardado / leaderboard online
- Animaciones de transición de escena pulidas
- Música compuesta (solo bucle placeholder)

## 4. Gameplay loop
1. Pantalla de título → Start
2. Spawn jugador en centro-izquierda del viewport
3. Cámara hace auto-scroll lento hacia la derecha (o sigue al jugador si avanza; ver spec 04)
4. Enemigos spawnean desde bordes derecho/izquierdo fuera de cámara
5. Jugador pelea; al vaciar oleada actual entra siguiente con +1 enemigo o stats +X%
6. Si HP del jugador llega a 0 → Game Over → retry o quit

## 5. Controles (teclado)
| Acción | Tecla |
|--------|-------|
| Mover izquierda/derecha | A / D o ←/→ |
| Mover arriba/abajo (eje Z caminable) | W / S o ↑/↓ |
| Atacar | J o Espacio |
| Pausa | P o Esc |

Gamepad: fuera de MVP.

## 6. Entidades principales (resumen; detalle en specs siguientes)
- **Player** (spec 01): 1 sprite, walk + idle + attack + hurt + death
- **Enemy.Runner** (spec 02): rápido, HP bajo, ataque melee ligero
- **Enemy.Tank** (spec 02): lento, HP alto, ataque melee fuerte
- **Hitbox** (spec 03): rectángulos activos durante frames de ataque
- **WaveManager** (spec 06): decide cuándo y qué spawnear
- **ScrollWorld** (spec 04): fondo tileado, zona caminable con límites Y

## 7. Eje Z caminable (fake 3D)
- Zona caminable: franja horizontal del suelo, con `yMin` y `yMax` definidos en píxeles del viewport interno.
- Profundidad visual: `depth = y` (entidades con mayor `y` se dibujan encima).
- Colisión de ataque: requiere overlap en X **y** en Y (con tolerancia vertical) para registrar golpe.

## 8. Progresión / dificultad (endless)
- Oleada N tiene `baseEnemies + floor(N * 0.5)` enemigos.
- Mix Runner/Tank cambia con N (más Tanks a medida que sube).
- Velocidad y daño escalan suavemente cada 5 oleadas.
- Detalle en spec 06.

## 9. Estética visual (Fake HD-2D)
- Sprites pixel art SNES-ish, pero el mundo respira con profundidad visual.
- 2 capas de parallax (far + near) + suelo con perspectiva falseada (el suelo aporta la profundidad principal).
- Luz 2D direccional de Phaser (sprites con normal maps básicos).
- Sombras proyectadas bajo cada entidad (ellipse alpha).
- Outline suave en sprites para separarlos del fondo.
- Post-FX: Bloom, Chromatic Aberration sutil, DOF leve en capas lejanas.
- Paleta 40 colores máx (ver spec 05).
- Sprites:
  - Player: 32x48 px
  - Enemigos: Runner 32x48, Tank 40x56
  - Tiles: 32x32
- Animaciones 8–12 fps internos.
- Detalle completo en spec 05.

## 10. Audio (placeholder MVP)
- SFX: `hit.wav`, `player_hurt.wav`, `enemy_death.wav`, `swing.wav`
- Música: 1 loop corto (puede omitirse si ralentiza el MVP)

## 11. Estados del juego (escenas Phaser)
- `BootScene` — carga mínima y arranque
- `PreloadScene` — carga de assets con barra
- `TitleScene` — pantalla título → Start
- `GameScene` — loop principal
- `GameOverScene` — resultado + retry

## 12. Criterios de aceptación MVP
- [ ] El jugador puede moverse en 4 direcciones dentro de la franja caminable.
- [ ] El jugador puede atacar y derrotar a ambos tipos de enemigo.
- [ ] Los enemigos persiguen al jugador y atacan en contacto.
- [ ] El fondo scrollea dando sensación de avance continuo.
- [ ] Las oleadas se suceden sin fin hasta morir.
- [ ] El HUD muestra HP, oleada y kills.
- [ ] Game Over con retry funcional sin recargar la página.
- [ ] Corre a 60 fps estables en un laptop modesto.

## 13. Specs del proyecto
- `01-player.md` — stats, estados, animaciones, inputs ✅
- `02-enemies.md` — Runner y Tank: stats, IA, animaciones ✅
- `03-combat.md` — hitboxes, daño, i-frames, feedback ✅
- `04-world-scroll.md` — cámara, parallax, límites caminables ✅
- `05-graphics.md` — assets, dimensiones, paleta, HD-2D fake ✅
- `06-waves.md` — fórmulas de dificultad, spawn rules ✅
- `07-ui-hud.md` — HUD minimal, títulos, game over ✅
- `08-project-structure.md` — layout, convenciones + audio ✅

## 14. Orden sugerido de implementación (previo a plan final)
1. Setup Phaser + Vite + escenas vacías
2. Player: movimiento 4 dirs + animación idle/walk placeholder
3. Scroll del fondo
4. Ataque del jugador + hitbox
5. Enemigo Runner con IA básica
6. Enemigo Tank
7. WaveManager endless
8. HUD + Game Over
9. Pulido visual/SFX
