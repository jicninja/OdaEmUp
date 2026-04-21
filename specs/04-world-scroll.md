# OdaEmUp — Spec 04: Mundo, cámara y scroll

## 1. Propósito
Define cómo se mueve el mundo: modelo de **arenas** (cámara fija durante oleada, avanza entre oleadas), parallax en runtime, suelo tileado, límites caminables, transiciones.

Estilo de referencia: Final Fight, Streets of Rage, TMNT.

## 2. Concepto de Arena

Una **Arena** es el espacio de combate activo. Durante una oleada, la cámara permanece fija en la arena actual. Al limpiarla, la cámara viaja a la siguiente arena y arranca la oleada siguiente.

### 2.1 Dimensiones
- **Ancho de arena**: 480 px (exacto igual al viewport interno).
- **Alto de arena**: 270 px (viewport).
- **Zona caminable dentro de la arena**:
  - `xMin = arenaLeft + 24`
  - `xMax = arenaRight - 24`
  - `yMin = 170`
  - `yMax = 250`
  - (Los 24px de padding lateral evitan que el jugador y enemigos queden pegados al borde.)

### 2.2 Numeración
- Arena 0: la inicial, donde arranca el juego.
- Arena N: la N-ésima, correspondiente a la oleada N.
- El sistema es infinito: no hay arena final en MVP.

### 2.3 Estado de arena
```
   ┌───────────────┐
   │ ARENA_ACTIVE  │  ← oleada en curso, cámara fija, player clamped
   └──────┬────────┘
          │ evento 'wave-cleared'
          ▼
   ┌───────────────┐
   │ ARENA_CLEARED │  ← flecha "avanzá" visible, player libre de avanzar
   └──────┬────────┘
          │ player cruza xMax de la arena
          ▼
   ┌───────────────┐
   │ TRANSITIONING │  ← cámara animando a arena N+1, input limitado
   └──────┬────────┘
          │ transición completa
          ▼
   ARENA_ACTIVE (N+1)
```

## 3. Comportamiento por estado

### 3.1 ARENA_ACTIVE
- Cámara **fija**, `scrollX` constante.
- Player clamped a `[xMin, xMax]` de la arena actual.
- Enemigos spawnean fuera de viewport (ver spec 06) y están clamped a la misma arena.
- Parallax layers no se mueven (la cámara no se mueve).
- Suelo no se mueve.
- `WaveManager` escucha `enemy-killed`; cuando kills == enemigos de la oleada, emite `'wave-cleared'`.

### 3.2 ARENA_CLEARED
- Cámara sigue fija.
- Se dispara spawn de un indicador visual: **flecha parpadeante** en el borde derecho del viewport, a la altura de la zona caminable, con texto "→" y color `#fff14b`.
- El clamp horizontal del player **se extiende** hasta `xMax + 60` (puede avanzar hacia el borde derecho de la arena y un poco más allá, que es la zona de trigger).
- Si el player cruza `x > xMax + 30`, se dispara transición a la arena siguiente.
- Duración máxima del estado: sin límite (el jugador decide cuándo avanzar).

### 3.3 TRANSITIONING
- Input de movimiento del player limitado: solo puede seguir el scroll (se auto-desplaza con la cámara).
- Input de ataque: **deshabilitado** (no hay enemigos).
- Cámara hace tween de `scrollX` desde la arena actual al inicio de la siguiente:
  - Duración: **1200 ms**
  - Easing: `Phaser.Math.Easing.Sine.InOut`
  - Desplazamiento: +480 px por arena.
- Parallax se mueve con la cámara (ver §4).
- Suelo scrollea con la cámara (ver §5).
- Al terminar el tween:
  - El player queda reposicionado al `xMin` de la nueva arena.
  - Se emite `'arena-changed'` con payload `{ newArenaIndex }`.
  - Estado → ARENA_ACTIVE.
  - WaveManager spawna la oleada siguiente.

## 4. Parallax runtime

El parallax reacciona al `camera.scrollX` usando factores:

| Layer | Factor | Comportamiento |
|-------|--------|----------------|
| `bg_far` | 0.2 | Se desplaza 20% de lo que se mueve la cámara |
| `bg_near` | 0.6 | Se desplaza 60% |
| `ground` | 1.0 | Se desplaza 100% (ligado al mundo) |
| `entities` | 1.0 | Ligado al mundo |
| `ui` | 0 | Cámara separada, no reacciona al scroll |

Implementación en Phaser:
```js
farLayer.setScrollFactor(0.2)
nearLayer.setScrollFactor(0.6)
// ground, entities → setScrollFactor(1) (default)
```

**TileSprite para loops infinitos:** `bg_far`, `bg_near` y `ground` se implementan como `Phaser.GameObjects.TileSprite` con ancho = viewport * 3 (margen a ambos lados). Al tilear, se ven continuos sin importar cuánto avance la cámara.

## 5. Suelo y endless

### 5.1 Tilesprite único
- El suelo es un **`TileSprite`** de 480×100 repetido horizontalmente.
- Se posiciona en `y = 170`, anclado al top-left de la zona del suelo.
- Durante transición, su `tilePositionX` avanza con la cámara gracias a `scrollFactor = 1`.
- No se generan y destruyen bloques de suelo: es infinito por diseño (misma textura repetida).

### 5.2 Perspectiva
- La perspectiva del suelo (§6 de spec 05) está **pintada en la textura**. No se recalcula en runtime.
- Esto implica: la textura `ground.png` ya trae las líneas/tiles pintadas con convergencia hacia el horizonte.

### 5.3 Variación opcional (post-MVP si aburre)
- Para que no se sienta totalmente repetitivo, podríamos tener 2–3 variantes de `bg_near` (distintos edificios) y rotar entre arenas. **Fuera de MVP**, pero dejo la nota.

## 6. Cámara

### 6.1 Setup
- `scene.cameras.main.setBounds(null)` — sin bounds (scroll infinito).
- `setRoundPixels(true)` — evita blur con movimientos fraccionales.
- Zoom: 1 interno (el escalado a Full HD lo hace Phaser Scale Manager, no la cámara).

### 6.2 Segunda cámara para UI
- `const uiCam = scene.cameras.add(0, 0, 480, 270)`
- Esta cámara:
  - Ignora el mundo: `uiCam.ignore([farLayer, nearLayer, groundLayer, entitiesLayer, fxLayer])`
  - Solo renderiza `uiLayer`
  - No scrollea
- La cámara principal **ignora** el UI layer: `mainCam.ignore(uiLayer)`

### 6.3 Shake y efectos
- Shake solo sobre `cameras.main`, nunca sobre UI.
- `cameras.main.shake(120, 0.003)` al player recibir daño (ver spec 03).

## 7. Spawn de enemigos (coordinación con WaveManager)

Aunque el spawn lo decide spec 06, la **posición** válida de spawn depende de la arena:

- Spawn X: justo fuera del viewport de la arena activa, en bordes izquierdo o derecho.
  - Left spawn: `x = arenaLeft - 32`
  - Right spawn: `x = arenaRight + 32`
- Spawn Y: aleatorio en `[yMin, yMax]`.
- Los enemigos tienen el mismo clamp horizontal que el player (no pueden salirse de la arena).

## 8. Indicador "avanzá a la siguiente arena"

Al entrar en ARENA_CLEARED, aparece:
- Sprite `arrow_next` (placeholder: triángulo amarillo `#fff14b`, 16×16), posicionado en `(arenaRight - 8, (yMin+yMax)/2)`.
- Animación: bounce horizontal ±4px con tween `yoyo: true, repeat: -1, duration: 400`.
- Se destruye al iniciar la transición.

Opcional (si entra en MVP): texto "ADVANCE" en bitmap font flotando sobre la flecha. Si no, solo la flecha.

## 9. Controles e input durante transición

Durante TRANSITIONING:
- `J / Space` (ataque) ignorado.
- `A/D/←/→` ignorados; el player se mueve solo con la cámara.
- `W/S/↑/↓` ignorados para evitar romper composición.
- Pausa `P / Esc` **sí** funciona (detiene el tween y el mundo).

## 10. Integración con otros sistemas

- **WaveManager (spec 06)**: emite `wave-cleared`; recibe evento `arena-changed` para spawnar la siguiente oleada.
- **Player (spec 01)**: el `ArenaController` aplica clamp al player cada frame según estado.
- **HUD (spec 07)**: muestra número de arena/oleada actual; escucha `arena-changed`.
- **Enemies (spec 02)**: reciben coordenadas de spawn del WaveManager; su IA no conoce arenas, solo persigue al player.

## 11. Archivos
- `src/world/ArenaController.js` — máquina de estados de arena, clamps, transición.
- `src/world/Parallax.js` — setup de layers con scrollFactor.
- `src/world/Ground.js` — TileSprite + perspectiva.

## 12. Criterios de aceptación
- [ ] Al iniciar, cámara centrada en arena 0; player clamped a `[xMin, xMax]`.
- [ ] Durante una oleada, la cámara no se mueve.
- [ ] Al limpiar oleada, aparece flecha parpadeante en el borde derecho.
- [ ] Avanzar más allá de `xMax + 30` dispara la transición.
- [ ] Transición dura 1200ms, con easing sine in-out.
- [ ] Durante transición: ataque deshabilitado, player se mueve con la cámara.
- [ ] Al terminar transición: player en `xMin` de la nueva arena, evento `arena-changed` emitido, oleada spawneada.
- [ ] Parallax `bg_far` se mueve al 20% y `bg_near` al 60% de la cámara; `ground` al 100%.
- [ ] TileSprites de fondo y suelo se ven continuos sin importar cuántas arenas avanzamos.
- [ ] UI no se mueve con la cámara.
- [ ] Shake solo afecta la cámara principal, no la UI.

## 13. Fuera de alcance (MVP)
- Scroll vertical (siempre horizontal).
- Obstáculos / elementos de escenario con colisión (barriles, autos).
- Zonas de peligro (caídas, pinchos).
- Cambios de mapa o biomas.
- Arenas de tamaño variable (todas 480px en MVP).
- Cámara que hace zoom dramático en boss / final.
- Split-screen.
- Retroceso: una vez avanzás de arena, no podés volver.

## 14. Notas de tuning
- Si la transición de 1200ms se siente lenta, bajar a 900ms.
- Si el player se siente "encajonado", probar padding lateral de 16 en vez de 24.
- Si el indicador de avanzar pasa desapercibido, agregar SFX `advance_hint.wav` al aparecer.
