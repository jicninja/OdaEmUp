# OdaEmUp — Spec 03: Combate

## 1. Propósito
Consolidar las reglas generales del combate que usan todas las entidades (jugador y enemigos). Los specs 01 y 02 describen los valores por entidad; este spec describe el **sistema**: cómo se detectan golpes, cómo se aplica daño, cómo se siente el impacto.

Cuando haya conflicto entre este spec y otro, prevalece **este** para lo sistémico.

## 2. Modelo de hitbox

Todas las hitboxes de ataque en OdaEmUp son **rectángulos AABB no sólidos** (solo overlap, no empujan físicamente). Se crean dinámicamente y viven solo durante los frames activos del ataque.

### 2.1 Ciclo de vida
```
frame Windup   → hitbox NO existe
frame Active   → hitbox creado, registrado en grupo correspondiente
frame Recovery → hitbox destruido
```

### 2.2 Grupos de colisión
- `scene.playerHitboxes` — hitboxes ofensivos del jugador.
- `scene.enemyHitboxes` — hitboxes ofensivos de los enemigos.
- `scene.enemies` — cuerpos de los enemigos (receptores de daño).
- `player` — referencia directa (único, no grupo).

### 2.3 Reglas de overlap
- `playerHitboxes` vs `enemies` → callback: dañar enemigo.
- `enemyHitboxes` vs `player` → callback: dañar jugador.
- **No hay friendly fire**: hitboxes enemigos no se dañan entre sí.

## 3. Regla de tolerancia Z

Para que un overlap AABB cuente como "golpe conectado", además de tocarse en XY, la diferencia en `y` entre atacante y receptor debe ser ≤ **12 px**.

```
hitConnected = aabbOverlap(hitbox, target)
             && abs(attacker.y - target.y) <= 12
```

Motivo: sin esta regla, el eje Z caminable sería decorativo. Con 12px, alinearse en Z es parte del gameplay.

Aplica tanto a ataques del player como de enemigos.

## 4. Regla AoE (decisión de diseño)

### 4.1 Jugador → enemigos: **AoE**
- Un único ataque del jugador puede impactar a **todos** los enemigos que cumplan overlap + tolerancia Z simultáneamente.
- El daño se aplica a cada uno por separado, en el mismo frame.
- **Set de ya-impactados por ataque**: cada hitbox mantiene un `Set<enemyId>`. Si un enemigo ya fue golpeado por este hitbox, se ignora en frames posteriores del mismo active. Esto evita multi-hit dentro del mismo ataque (el ataque dura 80ms y cubre varios frames a 60fps).
- Se resetea al crearse el próximo hitbox.

### 4.2 Enemigos → jugador: **single target** (implícito)
- Un hitbox enemigo solo puede dañar al jugador una vez por ataque.
- No hay AoE enemigo (no hay múltiples jugadores).

### 4.3 Partículas y SFX en AoE
- `hit_spark` se emite **una vez por enemigo golpeado** (si golpeás a 3, 3 partículas).
- `hit.wav` se reproduce **una sola vez** por ataque (no se apilan 3 sonidos — evita saturación).
- Feedback numérico (opcional post-MVP): número flotante por enemigo mostrando daño.

## 5. Aplicación de daño

### 5.1 Flujo canónico
```
1. Overlap detectado por Phaser physics
2. Validar tolerancia Z → si falla, ignorar
3. Validar que el target no esté en i-frames → si está, ignorar
4. Validar que el hitbox no haya golpeado ya al target → si ya, ignorar
5. target.hp -= hitbox.damage
6. Marcar target en el set de impactados del hitbox
7. Disparar eventos y feedback (§7)
8. Si target.hp <= 0 → transición a DEATH del target
   Si target.hp > 0  → transición a HURT del target
```

### 5.2 Orden de resolución en caso de simultaneidad
Si en el mismo frame player y enemy se golpean mutuamente (hitbox del player activo + hitbox de un enemy activo que lo alcanza):
- Se resuelven **ambos daños** (no hay prioridad).
- El enemy recibe su golpe; el player recibe el suyo.
- Ambos entran a HURT; si alguno llega a 0, muere.

No implementamos "trade canceling" ni parry en MVP.

## 6. Invulnerabilidad (i-frames)

| Entidad | Duración i-frames |
|---------|-------------------|
| Player | 600 ms |
| Runner | 200 ms |
| Tank | 150 ms |

Durante i-frames el receptor **no recibe daño nuevo** de ningún ataque (ni AoE, ni múltiples enemigos).

**Importante:** los i-frames **no** bloquean acciones. El player sigue pudiendo moverse y atacar. El enemigo en HURT sí queda inmóvil, pero eso es por el estado HURT, no por los i-frames.

Señal visual de i-frames: parpadeo de tint blanco alternado (60–100ms on/off) durante toda la duración.

## 7. Feedback al conectar un golpe

Toda conexión de golpe (hitConnected = true) dispara:

| Tipo | Dónde | Detalle |
|------|-------|---------|
| SFX impacto | 1 por ataque | `hit.wav` (no se apila) |
| Partícula | 1 por target | `hit_spark` en el punto medio del overlap |
| Tint | target | Flash blanco durante i-frames |
| Knockback | target | Ver §8 |
| Screen shake | Solo al player recibir daño | 120ms, intensidad 0.003 |
| Hitstop | ambos | Ver §9 |
| Evento | bus de escena | `'hit-connected'`, payload `{ attacker, target, damage }` |

## 8. Knockback

### 8.1 Fórmula
```
direction = normalize(target.position - attacker.position)
target.position += direction * knockbackDistance
```

Se aplica **una sola vez** al conectar (no es velocidad continua; es un teleport pequeño). Si querés suavizado, tweenear en 80ms en vez de asignación directa (mejor feel).

### 8.2 Valores por entidad (receptores)
| Receptor | knockbackDistance |
|----------|-------------------|
| Player | 20 px |
| Runner | 16 px |
| Tank | 6 px |

### 8.3 Clamp
El knockback no puede sacar al receptor de la zona caminable (respeta `yMin/yMax`). Si el cálculo lo llevaría fuera, se clampea al límite.

## 9. Hitstop (hit-pause)

Pequeña congelación de ambos sprites al conectar un golpe. Transforma el feel del combate. Barato de implementar.

### 9.1 Comportamiento
- Al conectar un golpe, **atacante y target** pausan sus animaciones y movimiento durante **50 ms**.
- El resto del mundo sigue andando (otros enemigos, cámara, fondo).
- Implementación sugerida: marcar ambos sprites con `frozen=true` durante el delay; su `update()` hace `return early` si `frozen`.

### 9.2 Escalado con AoE
- Si un ataque del player golpea a 3 enemigos, el player queda frozen 50ms una sola vez (no 150ms acumulativos).
- Los 3 enemigos quedan frozen 50ms cada uno.

### 9.3 Flag global
- `scene.registry.set('hitstopEnabled', true)` — si alguna vez molesta para debug, se puede desactivar.

## 10. Evento bus centralizado

Todos los sistemas se comunican vía `scene.events` (no acceso directo). Eventos canónicos:

| Evento | Emisor | Payload | Escucha |
|--------|--------|---------|---------|
| `hit-connected` | Sistema combate | `{ attacker, target, damage, x, y }` | FX, Audio, HUD |
| `player-took-damage` | Player | `{ amount, hp }` | HUD, Camera (shake) |
| `player-died` | Player | `{}` | GameScene → GameOverScene |
| `enemy-killed` | Enemy | `{ type, x, y, xp }` | WaveManager, HUD (kill counter) |
| `wave-started` | WaveManager | `{ waveNumber, enemyCount }` | HUD |
| `wave-cleared` | WaveManager | `{ waveNumber }` | HUD |

Este bus se define en spec 09 pero los eventos viven aquí.

## 11. Criterios de aceptación
- [ ] Un ataque del jugador con 3 enemigos en rango los daña a los 3 simultáneamente.
- [ ] Un mismo hitbox no daña al mismo target dos veces (aunque el active frame dure varios ticks).
- [ ] La tolerancia Z de 12px se respeta: enemigos desalineados no reciben daño aunque estén en overlap XY.
- [ ] Durante i-frames, un segundo golpe no aplica daño.
- [ ] `hit.wav` se reproduce una sola vez por ataque aunque haya AoE.
- [ ] `hit_spark` se emite por cada enemigo golpeado.
- [ ] Knockback aplica al target y respeta límites de zona caminable.
- [ ] Hitstop funciona: ambos sprites se congelan 50ms al conectar, el fondo no.
- [ ] Screen shake solo al player recibir daño, no cuando pega.
- [ ] Todos los eventos de la tabla §10 se emiten con el payload correcto.

## 12. Fuera de alcance (MVP)
- Parry / bloqueo activo.
- Esquiva con i-frames propios (roll).
- Combos con ventana de cancel.
- Daño crítico o multiplicadores.
- Damage types (físico/elemental).
- Armadura o reducción de daño porcentual.
- Status effects (stun extendido, poison, burn).
- Counterattack / contragolpe automático.

## 13. Notas de tuning post-playtest

Valores a iterar primero si el combate "no se siente bien":
1. **Hitstop**: probar 50 → 80 → 30 ms. El punto dulce depende del arte.
2. **Knockback player**: si el jugador se siente débil al recibir golpe, bajar a 15px.
3. **Tolerancia Z**: subir a 16px si alinearse se siente frustrante.
4. **Windup Tank**: subir a 550ms si el Tank se siente injusto; bajar a 400ms si se siente trivial.
