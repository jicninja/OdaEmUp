# OdaEmUp — Plan Orquestador

Este documento es el **script operativo** para ejecutar el MVP completo de OdaEmUp.
El [overview](00-overview.md) describe QUÉ hay que construir. Los 5 plans detallan CÓMO.
Este archivo describe en qué ORDEN despacharlos, cómo verificar cada cierre, y cuándo parar.

El lector esperado es un "director" (Claude main + humano supervisor) que despacha subagentes con contexto aislado y valida resultados antes de avanzar.

---

## 1. Modelo de roles

| Rol | Quién | Responsabilidad |
|-----|-------|----------------|
| **Director** | Main loop (Claude conversación principal) | Leer plan, decidir siguiente ola, despachar subagentes en paralelo, validar cierres, decidir go/no-go entre milestones. |
| **Worker** | Subagentes con contexto aislado | Ejecutar UNA tarea del plan siguiendo el brief (leer specs indicados, tocar solo los archivos listados, cumplir "done cuando"). |
| **Playtester** | Humano | Probar el juego en navegador en los checkpoints y después de M3 decidir si el MVP se siente bien antes de invertir en arte (M4). |
| **Revisor** | Director o Code-Reviewer agent | Al cerrar cada milestone, revisar que los criterios de aceptación §5 del plan respectivo estén en verde. |

---

## 2. Pre-flight check (antes de arrancar M1)

Antes de disparar la primera ola de M1, el director debe confirmar:

- [ ] Node.js ≥ 18 LTS (`node -v`).
- [ ] npm ≥ 9 (`npm -v`).
- [ ] Repo ya en `/Users/ignaciocastro/Odaclick/OdaEmUp/` (no es git repo aún según el env; `git init` opcional).
- [ ] `specs/00-overview.md` y `specs/08-project-structure.md` leídos al menos una vez.
- [ ] `plans/00-overview.md` § "Estrategia de ejecución con subagentes" leído.
- [ ] El humano supervisor está disponible para aprobar el gate post-M3.
- [ ] **Canvas nuevo 1280×720 confirmado en spec 08 §5.3 `GAME_CONFIG`. FIT + CENTER_BOTH, sin zoom.**
- [ ] **Arte Player provisional ya en `/assets/` (`player_idle.png`, `player_walk.png`, `player_attack.png`, `player_death.png` — 4 sheets flat 1536×1536 RGBA, 256×256/frame, 35 frames totales). Preload los referencia desde M1 Ola 0; no requieren stubs procedurales.**
- [ ] **Sprites restantes (backgrounds, FX, UI, Runner/Tank) siguen en modo stub procedural hasta M4. Runner/Tank en MVP reutilizan los sheets del Player vía tint+scale+timeScale; NO se producen sheets propios salvo decisión explícita post-G3/G4.**

Si algo falla acá, se resuelve antes de despachar cualquier subagente.

---

## 3. Loop principal (uno por milestone)

Para cada milestone `Mn ∈ {1..5}`:

```
1. Abrir plans/0n-milestone-n-*.md y leer §4 Tareas + §9 Ejecución con subagentes.
2. Para cada ola de la sección §9:
   a. Identificar qué tareas van en esta ola y si son paralelas o secuenciales.
   b. Preparar el brief de cada subagente (§6 de este doc — template).
   c. Despacharlos: si paralelas → 1 mensaje con N Agent tool calls.
                  si secuenciales → 1 subagente que encadena o llamadas en serie.
   d. Esperar cierre de TODAS las tareas de la ola.
   e. Validar "done cuando" de cada una (leyendo archivos creados, corriendo smoke test si aplica).
   f. Si alguna falló → relanzar SOLO esa tarea con subagente nuevo + feedback del error.
                       NO avanzar a la siguiente ola hasta verde.
3. Cuando todas las olas de Mn cerraron, validar §5 Criterios de aceptación del milestone.
4. Si el milestone tiene gate humano (ver §4), parar y esperar al playtester.
5. Marcar Mn como cerrado; abrir M(n+1).
```

---

## 4. Gates entre milestones

| Gate | Cuándo | Quién decide | Criterio |
|------|--------|--------------|----------|
| **G1: Setup → Core** | Tras M1 | Director automático | `npm run dev` arranca, canvas visible, navegación Boot→Preload→Title→Game→GameOver funciona. Si sí → M2. |
| **G2: Core → Fase A Complete** | Tras M2 | Director automático | Player se mueve 8 dirs, ataca, mata dummy, HUD muestra HP. Si sí → M3. |
| **G3: Fase A Complete → Fase B Arte** | Tras M3 | **Humano (playtester)** | **CRÍTICO**: ¿el juego es divertido de jugar con placeholders? Si NO, iterar valores de combate/oleadas antes de invertir en arte. **Además, decisión sobre arte Player definitivo: mantener la criatura provisional ya entregada (y reescribir narrativa en spec 01 para alinear personaje) o reemplazar por Player humano (→ agrega ~10 h a M4 produciendo 4 sheets nuevos).** Si sí → M4. |
| **G4: Fase B → Fase C HD-2D** | Tras M4 | Humano + director | ¿El juego se ve como SNES plano? ¿Paleta limpia? ¿60fps estables? **¿Runner y Tank visualmente distinguibles del Player a simple vista en juego usando solo tint+scale+timeScale, o hay que producir sheets `tank_*`/`runner_*` propios?** Si sí → M5. |
| **G5: Cierre MVP** | Tras M5 | Humano | ¿Se ve HD-2D tipo Octopath? ¿Toggle F1 funciona? ¿60fps con 8+ enemigos? Si sí → MVP cerrado. |

**G3 es el gate más importante.** M4 implica horas de generación de arte IA; hacerlo sobre un gameplay no validado es el riesgo #1 del proyecto. Política: **ningún asset de M4 se produce hasta que G3 esté verde**.

---

## 5. Dispatch plan por milestone (resumen operativo)

Referencia rápida de las olas de cada milestone. Detalle en el §9 de cada plan respectivo.

### M1 — Setup (6 olas, ~1–2 h wall-clock con paralelización)
- Ola 0: `npm init` + deps. **Secuencial, 1 worker.**
- Ola 1: tooling + estructura de carpetas. **Paralelo, 4 workers.**
- Ola 2: configs + utils. **Paralelo, 5 workers.**
- Ola 3: 5 escenas stub. **Paralelo, 5 workers.**
- Ola 4: `main.js`. **Secuencial, 1 worker.**
- Ola 5 (concurrente con 4): README. **1 worker.**
- Ola 6: verificación E2E. **Secuencial, 1 worker.** → **G1**.

### M2 — Fase A Core (5 olas, ~6–8 h wall-clock)
- Ola 1: utils + InputManager + Hitbox. **Paralelo, 4 workers.**
- Ola 2: Player completo (state machine + attack + takeDamage). **Secuencial, 1 worker.** ⚠ Mismo archivo, no paralelizar.
- Ola 3: Enemy dummy + ArenaController minimal. **Paralelo, 2 workers.**
- Ola 4: CombatSystem + HUD HP. **Paralelo, 2 workers.**
- Ola 5: wiring `GameScene`. **Secuencial, 1 worker.** → **G2**.

### M3 — Fase A Complete (6 olas, ~10–12 h wall-clock)
- Ola 1: event bus extendido + AudioManager stub + `waves.js`. **Paralelo, 3 workers.**
- Ola 2: Enemy base → Runner/Tank. **Secuencial, 1 worker.**
- Ola 3: MilestoneTemplates + ArenaController FSM + Parallax stub. **Paralelo, 3 workers.**
- Ola 4: WaveManager. **Secuencial, 1 worker.**
- Ola 5: HUD WAVE+KILLS + PauseOverlay + TitleScene + GameOverScene. **Paralelo, 4 workers.**
- Ola 6: wiring `GameScene` + leak test + polish. **Secuencial.** → **G3 (humano)**.

### M4 — Fase B Arte + SFX (6 olas, ~10–14 h wall-clock)
- Ola 1: docs pipeline + manifest. **Secuencial, 1 worker.**
- Ola 2: producción de arte (ground → bg → FX/UI; **Player provisional ya entregado**; Runner/Tank reutilizan sheets del Player con tint+scale+timeScale). **Paralelo, hasta 4 flujos IA.**
- Ola 3: SFX WAV (concurrente con Ola 2). **1 flujo IA o humano.**
- Ola 4: PreloadScene + AudioManager real. **Paralelo, 2 workers.**
- Ola 5: animaciones Player/Runner/Tank + wire-up FX + **normal maps de los 4 sheets Player (35 frames totales)**. **Secuencial, 1 worker.**
- Ola 6: playtest + bundle check. → **G4**.

> Nota M4: la estimación subió de 6–8 h a 10–14 h. El arte Player provisional ya entregado reduce el scope de producción (no hay que generar Player desde cero), pero la densidad de **35 frames × 4 sheets en producción de normal maps** + el posible reemplazo del Player humano post-G3 agrega horas netas. Si G3 decide reemplazar Player → sumar ~10 h adicionales solo en Ola 2.

### M5 — Fase C HD-2D (5 olas, ~8–10 h wall-clock)
- Ola 1: toggle `hdPass`. **Secuencial, 1 worker.**
- Ola 2: parallax + ground trapezoidal + scale-by-Y + sombra. **Paralelo, 4 workers.**
- Ola 3: normal maps (concurrente con Ola 2). **Paralelo, 2–3 flujos IA.**
- Ola 4: Light2D + Bloom + CA + DOF. **Serializar 5.6→5.9 (ambos tocan `GameScene.create`), resto paralelo.**
- Ola 5: integración toggle + benchmark. → **G5 (MVP cerrado)**.

---

## 6. Template de brief para workers

### Brief genérico
```
Contexto: estás ejecutando la Tarea <N.M> del milestone <N> de OdaEmUp,
          un beat'em up 2D side-scrolling en Phaser 3 + Vite.
          NO tenés contexto de otras tareas ni del resto del proyecto.

Lee primero (en este orden):
  1. /Users/ignaciocastro/Odaclick/OdaEmUp/specs/<spec>.md § <secciones>
  2. /Users/ignaciocastro/Odaclick/OdaEmUp/plans/0<N>-milestone-<N>-*.md § Tarea <N.M>

Ejecutá los sub-pasos de la tarea tal cual están escritos.

Archivos que podés crear o modificar (SOLO estos):
  - <path absoluto 1>
  - <path absoluto 2>

Restricciones:
  - NO toques otros archivos.
  - NO modifiques package.json a menos que la tarea lo pida explícitamente.
  - Si encontrás ambigüedad, respetá el spec al pie de la letra; si el spec también es ambiguo,
    marcá el punto en un comentario `// TODO: decisión abierta (spec X §Y)` y seguí con el default más conservador.
  - No agregues features extra. No refactorices código fuera de tu alcance.

Done cuando: <criterio textual del plan>.

Al terminar, devolvé un resumen corto:
  - qué archivos creaste/modificaste
  - si algo del "done cuando" quedó sin verificar y por qué
  - cualquier warning o ambigüedad encontrada
```

### Brief para tareas de generación IA (M4 / M5 normal maps)
```
Contexto: estás generando un asset de arte para OdaEmUp, un beat'em up pixel art
          con estética SNES fake HD-2D.

Lee:
  1. /Users/ignaciocastro/Odaclick/OdaEmUp/specs/05-graphics.md § 4 (paleta), § 11 (dimensiones), § 13 (prompt base)
  2. /Users/ignaciocastro/Odaclick/OdaEmUp/plans/04-milestone-4-fase-b-arte-sfx.md § 11 (anexo con prompt estándar)
  3. /Users/ignaciocastro/Odaclick/OdaEmUp/assets/README_PIPELINE.md

Asset a producir: <spritesheet / tile / FX>
  - Entidad: <descripción>
  - Dimensiones: <WxH> por frame
  - Frames: <N> en fila horizontal
  - Path destino: /Users/ignaciocastro/Odaclick/OdaEmUp/assets/<ruta exacta>

Checklist antes de aceptar (pasar TODO en Aseprite):
  1. Paleta indexada cargada de §4; 0 colores fuera.
  2. Dimensiones exactas del frame y spritesheet.
  3. Transparencia alpha (no fondo sólido).
  4. Baseline Y alineada entre todos los estados del mismo actor.
  5. Outline 1px oscuro pre-bakeado.
  6. Sin anti-aliasing.

Entregable: PNG en el path indicado. Si no pasa el checklist, regenerá con ajustes al prompt
            antes de entregar.
```

---

## 7. Protocolo de falla de una ola

Si un worker falla o devuelve un resultado que no cumple "done cuando":

1. **NO relanzar ciegamente** — leer el resumen del worker y los archivos que dejó.
2. Clasificar la falla:
   - **Ambigüedad de spec** → revisar spec, decidir, actualizar la sección §9 "Pendientes" del plan respectivo con la resolución.
   - **Error técnico** (sintaxis, import roto) → abrir un nuevo subagente con feedback del error específico y el snippet que falló.
   - **Alcance mal entendido** → el brief fue pobre; reescribir el brief con más contexto y relanzar.
3. **Nunca** avanzar a la siguiente ola si una tarea de la ola actual no está cerrada — las dependencias del plan están pensadas para estado consistente.
4. Si una falla se repite 2 veces, **parar y escalar al humano**. Probable problema de spec o de arquitectura, no de ejecución.

---

## 8. Timeline wall-clock (estimación realista)

Asumiendo paralelización dentro de cada ola y un humano disponible para gates:

| Milestone | Trabajo neto | Wall-clock con workers paralelos | Gate tras cierre |
|-----------|--------------|-------------------------------|------------------|
| M1 Setup | 6–10 h | **1–2 h** | G1 automático |
| M2 Core | 12–16 h | **6–8 h** | G2 automático |
| M3 Fase A Complete | 16–18 h | **10–12 h** | **G3 humano (playtest)** |
| M4 Fase B Arte+SFX | 16–21 h | **10–14 h** (cuello: normal maps 35 frames × 4 sheets + eventual reemplazo Player) | G4 humano |
| M5 Fase C HD-2D | 14–15 h | **8–10 h** (cuello: ajuste visual) | G5 cierre MVP |
| **Total** | **64–80 h** | **~35–46 h wall-clock** | |

Tiempo real típico: **6–8 días hábiles** si hay una persona dedicada. **2–3 semanas** a tiempo parcial.

> El ajuste sobre la estimación previa se concentra en M4: el arte Player provisional ya entregado (4 sheets flat 1536² RGBA, 35 frames) baja el costo de producción inicial pero sube el costo de normal maps y deja abierto el riesgo de reemplazo del Player definitivo en G3.

---

## 9. Estado visible (cómo trackear progreso)

No hay una base de datos de tareas. El estado se lee del filesystem:

- **¿Qué hice?** → `git log` (si el repo es git) + `ls -la src/` y `ls assets/`.
- **¿Dónde estoy?** → ir al plan Mn, tildar criterios §5 conforme se verifican.
- **¿Qué falta?** → §5 del plan actual + §9 Pendientes (dudas abiertas).

Opcional pero recomendable: un CHANGELOG.md mínimo donde se anota un renglón por milestone cerrado con fecha. Ayuda a reconstruir velocidad real vs estimada en milestones futuros.

---

## 10. Decisiones difíciles delegadas al humano

Estas NO las resuelve un subagente ni el director automático. Requieren criterio humano en el gate correspondiente:

| Decisión | Gate | Impacto si se decide mal |
|---------|------|------------------------|
| ¿El gameplay es divertido con placeholders? | G3 | Alto. Si es "no" y se invierte en M4, se tira esfuerzo. |
| ¿La paleta de 40 colores queda coherente tras M4? | G4 | Medio. Iterar prompts de IA es barato temprano, caro tarde. |
| ¿Se nota el HD-2D o se siente efecto apilado artificial? | G5 | Medio. Se puede apagar con toggle F1 si molesta. |
| ¿Bitmap font real o nos quedamos con monospace? | G4 | Bajo. Diferible. |
| ¿Incluir `bgm_main.ogg`? | G4 | Bajo. Opcional en MVP. |
| ¿Generar normal maps para `hurt`/`death`? | G5 | Bajo. Fallback a pipeline estándar es limpio. |

En todas estas, el default si el humano no está disponible es: **no invertir más, seguir con lo que hay**.

---

## 11. Criterio de "MVP cerrado"

El MVP se declara cerrado cuando todos estos son verdaderos:

- [ ] G1 a G5 pasaron (incluidos los 3 gates humanos).
- [ ] Criterios de aceptación §5 de M1 a M5 están tildados en verde.
- [ ] El juego corre a 60fps estables en un laptop modesto (Intel UHD) con 8+ enemigos simultáneos.
- [ ] `npm run build` genera bundle **< 1.5 MB** JS/CSS, assets **< 10 MB** totales. (Justificación: 4 sheets Player 1536² RGBA ≈ 160 KB × 4 + normal maps ≈ 2.5 MB + backgrounds + SFX + música opcional fácil suman 4–8 MB.)
- [ ] Playtester humano confirma "esto se siente como un beat'em up tipo Double Dragon en HD-2D".

Si alguno falla, NO se llama MVP cerrado. Se itera sobre el que falla o se declara explícitamente como scope-out documentado.

---

## 12. Post-MVP (no cubierto por este orquestador)

El overview lista ideas post-MVP (combos, boss, gamepad, CRT shader, etc.). Este orquestador **no** planifica esas. Si el usuario decide iterar post-MVP, se abre un nuevo plan orquestador para esa fase.

---

## 13. Quick reference

- Specs: `specs/00-overview.md` → `specs/08-project-structure.md`
- Plans overview: [plans/00-overview.md](00-overview.md)
- Milestones: [01](01-milestone-1-setup.md) · [02](02-milestone-2-fase-a-core.md) · [03](03-milestone-3-fase-a-complete.md) · [04](04-milestone-4-fase-b-arte-sfx.md) · [05](05-milestone-5-fase-c-hd2d.md)
- Cada plan tiene su §9 "Ejecución con subagentes" con el detalle de olas.

> **Anclas del baseline post-pivot**: `specs/05-graphics.md` (baseline HD, dimensiones 256×256/frame, paleta, normal maps) y `specs/08-project-structure.md` (canvas 1280×720, `GAME_CONFIG`, manifest de assets). Todos los demás specs (01 narrativa/personaje, 02 combate, 03 input, 04 enemigos, 07 escenas) se alinean a estos dos. Si hay conflicto entre specs, 05 y 08 mandan.

---

## 14. Estado actual y próximos pasos

- Specs (01, 02, 03, 04, 05, 07, 08) y planes (M4 Fase B, M5 Fase C) **reescritos post-pivot** a canvas 1280×720 + arte Player provisional + budgets HD. Spec 05 y spec 08 ya cerrados; el resto en paralelo.
- **Arte Player provisional ya en `/assets/`**: 4 sheets flat 1536×1536 RGBA, 256×256/frame, 35 frames totales (`player_idle.png`, `player_walk.png`, `player_attack.png`, `player_death.png`). Decisión de mantener/reemplazar → G3.
- Runner y Tank en MVP **reutilizan** los sheets del Player (tint + scale + timeScale). Decisión de producir `tank_*`/`runner_*` propios → G4.
- **Próximo paso**: M1 Ola 0 — inicialización de Phaser + Vite + stubs de las 5 escenas, respetando canvas 1280×720 y precarga de los 4 sheets Player reales desde Preload.
