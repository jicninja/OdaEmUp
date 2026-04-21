# OdaEmUp — Plan de Implementación (Overview)

Este documento es el **índice maestro** del plan de implementación. Cada milestone tiene su propio archivo con tareas atómicas detalladas.

Los planes fueron generados por 5 subagentes trabajando en paralelo con contexto aislado, cada uno leyendo los specs relevantes a su milestone. Esto garantiza consistencia con los specs y evita sesgo de continuidad entre milestones.

## Estrategia

Un MVP de OdaEmUp se construye en **5 milestones secuenciales**. Cada milestone deja el juego en un estado "runnable" — nunca queda roto entre milestones. La progresión va de **funcionalidad** → **contenido** → **pulido visual**, para priorizar lo jugable antes que lo bonito.

```
M1: Setup            → Canvas negro navegable
M2: Fase A Core      → Gameplay básico con rectángulos (1 dummy)
M3: Fase A Complete  → Loop completo endless con placeholders
M4: Fase B           → Arte pixel real + SFX reales (look SNES plano)
M5: Fase C           → HD-2D pass (luz, parallax, perspectiva, post-FX)
```

Entre M3 y M4 el MVP es **técnicamente jugable**. M4 y M5 lo vuelven **vendible**.

## Milestones

| # | Archivo | Objetivo | Tareas | Horas |
|---|---------|----------|--------|-------|
| 1 | [01-milestone-1-setup.md](01-milestone-1-setup.md) | Setup Vite + Phaser + estructura + 5 escenas stub | 18 | 6–10 |
| 2 | [02-milestone-2-fase-a-core.md](02-milestone-2-fase-a-core.md) | Player jugable + 1 enemigo dummy + combate sistémico | 12 | 12–16 |
| 3 | [03-milestone-3-fase-a-complete.md](03-milestone-3-fase-a-complete.md) | Runner + Tank IA + Waves endless + HUD + Game Over + Title | 16 | 16–18 |
| 4 | [04-milestone-4-fase-b-arte-sfx.md](04-milestone-4-fase-b-arte-sfx.md) | Reemplazo de placeholders por pixel art IA + SFX reales | 15 | 12–15 |
| 5 | [05-milestone-5-fase-c-hd2d.md](05-milestone-5-fase-c-hd2d.md) | HD-2D pass: perspectiva + luz 2D + Bloom + CA + DOF | 14 | 14–15 |

**Totales:** 75 tareas atómicas · 60–74 horas de trabajo enfocado (≈2–3 semanas a tiempo parcial, ≈1.5 semanas a tiempo completo).

## Mapa de dependencias

```
M1 (setup) ──▶ M2 (core) ──▶ M3 (full Fase A) ──▶ M4 (arte) ──▶ M5 (HD-2D)
                                 │
                                 └── Primer punto "jugable y divertido"
                                     (antes de invertir en arte)
```

Milestones **no paralelizables** — cada uno asume el anterior cerrado. Dentro de un milestone, sí hay tareas paralelizables (ver cada plan).

## Principios que siguieron los planes

1. **Runnable entre tareas**: el juego no se rompe en puntos intermedios. Cada tarea deja algo verificable.
2. **Tareas atómicas de 30–90 min**: implementables en una sesión, con criterio de "done" concreto.
3. **Testeo manual obligatorio** por tarea: no basta con que compile; hay un paso de verificación empírica.
4. **Referencia precisa a specs**: cada tarea apunta a su sección del spec, no reinventa reglas.
5. **Nada hardcoded fuera de `config/*`**: constantes en configs, strings de eventos en `eventBus.js`.
6. **Fail fast, honesto**: si un subagente detectó ambigüedad en specs, la declaró en su "§9 Pendientes/decisiones abiertas".

## Pendientes y decisiones abiertas

Cada plan tiene su sección §9 con preguntas o ambigüedades detectadas durante el planeamiento. Antes de arrancar cada milestone conviene repasarla. Temas recurrentes:
- **Bitmap font real**: mencionada en spec 07 pero no hay fuente fija — puede diferirse si es bloqueante.
- **Normal maps**: pospuestos a M5 (M4 usa outline pre-bakeado en el arte).
- **Escala-por-Y y sombra**: diferidas a M5 (no están en M2/M3).
- **AudioManager stub en M1**: decidido NO crearlo hasta M3 para evitar ruido sin SFX.

## Estrategia de ejecución con subagentes (contexto aislado)

Cada milestone se ejecuta lanzando subagentes con **contexto aislado**: cada uno recibe un brief auto-contenido (qué specs leer, qué archivos tocar, criterio de "done") y no ve el resto de la conversación ni el contexto de otros subagentes. Esto evita sesgo de continuidad, garantiza apego al spec, y permite paralelizar.

### Cómo briefear a cada subagente

Cada tarea en un plan ya especifica los 3 campos que el subagente necesita:
- **Spec(s)**: los archivos de `specs/` que debe leer antes de escribir código.
- **Archivos**: los paths exactos (absolutos) que va a crear o modificar.
- **Done cuando**: el criterio verificable que cierra la tarea.

El prompt del subagente = copiar ese bloque tal cual + "Lee los specs listados, implementa los sub-pasos, verifica el testeo manual, no toques archivos fuera de tu lista".

### Cuándo paralelizar vs secuenciar

La sección §10 de cada plan agrupa sus tareas en **olas** (waves):

- **Tareas en la misma ola** = sin dependencias entre sí → lanzar en paralelo (un solo mensaje con múltiples tool calls `Agent`).
- **Tareas en olas distintas** = dependencia explícita (la ola B necesita archivos de la ola A) → esperar a que cierre la ola anterior.

Regla de seguridad: si dos tareas tocan el mismo archivo, **nunca en paralelo** — aunque el plan no lo diga, un subagente puede sobrescribir al otro. Ante la duda, secuenciar.

### Verificación tras cada ola

Después de que cierra una ola paralela:
1. Correr `npm run dev` — el juego no debe estar roto.
2. Verificar los criterios "done" de cada tarea.
3. Si alguna falló, relanzar solo esa tarea con un subagente nuevo (contexto limpio) con el feedback del error.

No pasar a la siguiente ola hasta que todas las tareas de la actual estén verdes.

### Modelo mental

- **Plan = script del director**: lista de tareas con dependencias.
- **Subagente = actor sin memoria previa**: hace SU tarea con el brief completo.
- **Main loop = director**: despacha olas, verifica cierres, decide la siguiente ola.

## Orden recomendado de ejecución

1. Leer este overview y el spec 00.
2. Abrir el plan M1 y ejecutar tareas 1.1 → 1.18 en orden.
3. Validar los criterios de aceptación de M1.
4. Pasar a M2. Repetir.
5. Playtest real después de M3 — primera oportunidad de sentir el juego.
6. Antes de M4, decidir: ¿cumple el juego en gameplay? Si no, NO invertir en arte. Iterar valores del combate primero.
7. M4 y M5 son independientes en el sentido de que M5 puede iniciarse con M4 incompleto (ej: sin bitmap font), siempre que el arte principal esté listo.

## Post-MVP (fuera de alcance actual)

Cada plan deja sugerencias en su sección de hand-off. Ideas recurrentes que surgieron durante el planeamiento:
- Sistema de combos con buffer de input
- Más tipos de enemigo (ranged, elite)
- Boss cada 10 oleadas
- Power-ups recogibles
- Música adaptativa por tier de dificultad
- High score persistente (localStorage)
- Gamepad support
- CRT shader opcional como toggle
- Partículas volumétricas (humo, niebla)

Ninguna se implementa en este MVP.

## Navegación rápida

- 📋 [Spec Overview (00)](../specs/00-overview.md) — visión del proyecto
- 📐 [Spec Project Structure (08)](../specs/08-project-structure.md) — estructura técnica
- 🎨 [Spec Graphics HD-2D (05)](../specs/05-graphics.md) — dirección visual
- ⚔️ [Spec Combat (03)](../specs/03-combat.md) — sistema de combate
- 🌊 [Spec Waves (06)](../specs/06-waves.md) — oleadas endless
