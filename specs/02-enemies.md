# OdaEmUp — Spec 02: Enemigos

## 1. Propósito
Define los dos tipos de enemigos del MVP: **Runner** (rápido, frágil) y **Tank** (lento, resistente). Ambos comparten la misma IA base (alinear Z → cargar X → atacar); el contraste sale de sus **stats**.

## 2. IA compartida (state machine)

```
           ┌──────┐
  spawn →  │ IDLE │ (breve, ~200ms, se ubica en el mundo)
           └──┬───┘
              ▼
           ┌────────────┐
           │ ALIGN_Z    │ ← objetivo: igualar Y con el player (±4px)
           └──┬─────────┘
              ▼ (alineado)
           ┌────────────┐
           │ CHARGE_X   │ ← avanza en X hacia el player
           └──┬─────────┘
              │ player se desalineó en Y > 12px
              ├──────────────→ vuelve a ALIGN_Z
              │
              ▼ (distancia X ≤ rango de ataque)
           ┌────────────┐
           │ ATTACK     │ ← windup + active + recovery
           └──┬─────────┘
              ▼ (anim end)
              vuelve a ALIGN_Z

    (en cualquier estado, si recibe daño y no está en i-frames)
              ▼
           ┌──────┐     i-frames end
           │ HURT │ ─────────────────→ ALIGN_Z
           └──┬───┘
              │ hp ≤ 0
              ▼
           ┌──────┐  anim end
           │ DEATH│ ──────→ destroy
           └──────┘
```

### Reglas de alineación Z
- **ALIGN_Z**: el enemigo se mueve solo en eje Y hacia `player.y`. Si la diferencia Y es ≤ 4px, transiciona a CHARGE_X.
- **CHARGE_X**: el enemigo se mueve solo en eje X hacia el player. Si durante esta fase el player se desalinea Y > 12px, vuelve a ALIGN_Z (re-seek).
- Mientras ALIGN_Z o CHARGE_X, el sprite usa animación walk.
- La IA **no predice** movimiento del player — siempre apunta a la posición actual (perseguidor tonto pero efectivo).

### Detección de rango de ataque
- Rango = stat `attackRange` del tipo.
- Condición para entrar a ATTACK: `|enemy.x - player.x| ≤ attackRange` **y** `|enemy.y - player.y| ≤ 12`.
- Si se cumple en cualquier momento de CHARGE_X, corta el movimiento y entra a ATTACK.

## 3. Stats por tipo

| Stat | Runner | Tank | Unidad |
|------|--------|------|--------|
| HP máximo | 20 | 60 | pts |
| Velocidad horizontal (CHARGE_X) | 95 | 40 | px/s |
| Velocidad vertical (ALIGN_Z) | 80 | 35 | px/s |
| Daño por ataque | 8 | 18 | pts |
| Rango de ataque | 20 | 28 | px |
| Windup de ataque | 180 | 450 | ms |
| Active de ataque | 80 | 120 | ms |
| Recovery de ataque | 200 | 400 | ms |
| Tiempo total del ataque | 460 | 970 | ms |
| i-frames tras daño | 200 | 150 | ms |
| Knockback al recibir golpe | 16 | 6 | px |
| XP / contador de kills | 1 | 3 | unidades |

**Observaciones de diseño:**
- El Runner pega poco y rápido, pero es fácil de interrumpir con golpes (bajo HP + knockback alto).
- El Tank tiene un **windup largo y visible** (450ms) que da ventana al jugador para esquivar caminando en Z. Esto es clave para que no sea solo "absorber daño".

## 4. Hitbox de ataque (enemigo)

Mismo esquema que el jugador (spec 01 §6):
- Hitbox activo solo durante la fase **Active**.
- Posición: frente al enemigo en la dirección al player (`facingDir * (width/2 + range/2)`).
- Dimensión:
  - Runner: 20×32
  - Tank: 28×40 (hitbox más amplio → más peligroso a media distancia)
- Detecta overlap contra el jugador.
- Al conectar:
  1. Aplica daño al jugador (ver spec 01 §7).
  2. Dispara SFX de impacto sobre el jugador.
  3. El enemigo no puede golpear dos veces al jugador con el mismo ataque (set de impactados por ataque).

## 5. Recibir daño

Cuando el hitbox del jugador conecta con un enemigo fuera de i-frames:
1. `hp -= playerDamage` (15 en MVP).
2. Transición a HURT.
3. Knockback hacia opuesto al jugador (valor de tabla §3).
4. i-frames activos (200ms Runner / 150ms Tank).
5. Sprite parpadea blanco durante i-frames (tint alternado cada 60ms).
6. SFX: `hit.wav` (ya lo dispara el player; el enemigo no duplica).
7. Partícula `hit_spark` en el punto de impacto.
8. Si `hp > 0` al terminar i-frames → ALIGN_Z.
9. Si `hp ≤ 0` → DEATH.

**Nota:** durante HURT el enemigo **no** puede atacar ni moverse por IA (el knockback es el único desplazamiento). Esto es lo que hace al Runner castigable en cadena.

## 6. Muerte

1. Transición a DEATH al llegar a `hp ≤ 0`.
2. Animación `<type>_death` (one-shot, 4 frames).
3. Emite evento `'enemy-killed'` con payload `{ type, x, y, xp }`.
4. Tras la animación:
   - Fade-out alpha en 200ms.
   - Destruye el sprite y el body de física.
   - La sombra también se destruye.
5. El `WaveManager` escucha el evento para contar kills y decidir siguiente oleada (spec 06).

## 7. Feedback visual y audio

| Estado | Runner | Tank |
|--------|--------|------|
| IDLE | `runner-idle` loop | `tank-idle` loop |
| ALIGN_Z / CHARGE_X | `runner-walk` | `tank-walk` |
| ATTACK windup | Tinte rojo leve en frame 0 | **Tinte amarillo pulsante** (tell muy visible) |
| ATTACK active | Frame 1 con hitbox | Frame 1+2 con hitbox |
| HURT | Flash blanco + tint | Flash blanco + tint |
| DEATH | Caída y fade | Caída pesada (screen shake leve 80ms) |

**Principio:** el Tank debe telegrafiar su ataque de forma inequívoca. El windup amarillo pulsante es el aviso "esquivá en Z ahora".

## 8. Integración con otros sistemas

- **Archivos**: `src/entities/Enemy.js` (clase base), `src/entities/Runner.js`, `src/entities/Tank.js` extienden base.
- **Grupo**: se agregan al grupo `scene.enemies` (Phaser Group) para overlap contra hitbox del jugador.
- **Depth sorting**: `enemy.depth = enemy.y` en cada update.
- **Escala-por-Y**: misma fórmula que player (spec 05 §6).
- **Shadow**: ellipse bajo cada enemigo, igual que player.
- **Spawn**: gestionado por `WaveManager` (spec 06). El enemigo no decide dónde aparece; recibe `(x, y)` en el constructor.
- **Eventos escuchados**: ninguno; la IA es reactiva al estado del player por polling en `update()`.
- **Eventos emitidos**:
  - `'enemy-spawned'` (al crearse, payload `{ type, x, y }`)
  - `'enemy-hit'` (al recibir daño, payload `{ type, hp, hpMax }`)
  - `'enemy-attacked-player'` (al conectar ataque)
  - `'enemy-killed'` (al morir)

## 9. Balance inicial verificable

Con stats de §3, tiempos esperados de combate 1-vs-1:
- Runner: `ceil(20/15) = 2` golpes → muere en ~0.6s de combate efectivo.
- Tank: `ceil(60/15) = 4` golpes → muere en ~1.2s de combate efectivo.

Con el windup de 450ms del Tank, el jugador tiene ventana clara para pegar y retroceder en Z antes del active frame. Si en playtest se siente injusto, primero ajustar **windup del Tank** y **velocidad del Runner** (no el HP).

## 10. Criterios de aceptación
- [ ] Ambos tipos siguen el flujo ALIGN_Z → CHARGE_X → ATTACK → ALIGN_Z.
- [ ] Si el jugador se mueve en Z durante CHARGE_X, el enemigo vuelve a alinearse.
- [ ] El Tank tiene un windup visualmente distinto (tint amarillo pulsante) mínimo 400ms antes del frame activo.
- [ ] Runner muere en 2 golpes del jugador con stats base.
- [ ] Tank muere en 4 golpes del jugador con stats base.
- [ ] Knockback funciona y dura lo que duran los i-frames (no se pueden mover durante HURT).
- [ ] El mismo ataque enemigo no daña dos veces al player.
- [ ] Depth sorting respetado: enemigos más al fondo (y menor) se dibujan detrás.
- [ ] Al morir, el sprite desaparece y el grupo se libera (no memory leak tras N oleadas).
- [ ] Se emite `'enemy-killed'` con type y xp correctos.

## 11. Fuera de alcance (MVP)
- IA de flanqueo o rodeo coordinado.
- Enemigos ranged (proyectiles).
- Bosses o mini-bosses.
- Drops de ítems al morir.
- Variantes de color del mismo tipo (palette swap).
- Escudos, bloqueo o esquiva enemiga.
- Enemigos agrupados que se mueven coordinados.

## 12. Pendientes de otros specs
- **Spawn logic y composición de oleadas**: spec 06.
- **Hitbox precisa, i-frames y feedback de impacto** (principios generales, compartidos): spec 03.
- **Pooling de enemigos para performance**: decisión en spec 09 (project structure) si hace falta.
