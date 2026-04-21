import { WAVE_CONFIG } from './waves.js'

/**
 * MilestoneTemplates — plantillas cíclicas de "milestones" (arenas/tramos).
 *
 * Cada milestone describe un escenario visible en pantalla (arena) por el que
 * el jugador transita mientras dura un bloque de olas (`WAVE_CONFIG.tierWaveSize`).
 * Cuando se supera ese bloque, se pasa al siguiente milestone y, al llegar al
 * último, el ciclo se reinicia.
 *
 * Contrato mínimo por entrada:
 *   { id: string, label: string, bgKey: string, enemyMixBias?: { runner?, tank? } }
 *
 * `enemyMixBias` es una sugerencia (-1..+1) que el WaveManager puede sumar al
 * ratio tank/runner calculado en §3.2 de spec 06 para dar sabor a cada arena.
 * Es opcional: el WaveManager debe clampar el resultado al rango válido.
 *
 * NOTA: las keys de textura (`bgKey`) son placeholders. Los assets reales se
 * cargan en M4 (Fase B). Este archivo es pura configuración.
 */

/** @type {ReadonlyArray<Readonly<{id: string, label: string, bgKey: string, enemyMixBias?: Readonly<{runner?: number, tank?: number}>}>>} */
export const MILESTONES = Object.freeze([
  Object.freeze({
    id: 'alley',
    label: 'Back Alley',
    bgKey: 'arena_alley',
    enemyMixBias: Object.freeze({ runner: 0.1, tank: -0.1 }),
  }),
  Object.freeze({
    id: 'dojo',
    label: 'Dojo',
    bgKey: 'arena_dojo',
    enemyMixBias: Object.freeze({ runner: 0, tank: 0 }),
  }),
  Object.freeze({
    id: 'rooftop',
    label: 'Rooftop',
    bgKey: 'arena_rooftop',
    enemyMixBias: Object.freeze({ runner: -0.1, tank: 0.1 }),
  }),
])

/**
 * Devuelve el milestone correspondiente a una ola dada (1-based).
 *
 * Estrategia: el milestone cambia cada `WAVE_CONFIG.tierWaveSize` olas, ciclando
 * a través de `MILESTONES`. Tras el último milestone, se vuelve al primero.
 *
 * Ejemplos con `tierWaveSize = 10` y 3 milestones:
 *   wave 1..10  → MILESTONES[0] (alley)
 *   wave 11..20 → MILESTONES[1] (dojo)
 *   wave 21..30 → MILESTONES[2] (rooftop)
 *   wave 31..40 → MILESTONES[0] (alley, wrap)
 *
 * @param {number} waveIndex — 1-based; valores <1 se tratan como 1.
 * @returns {typeof MILESTONES[number]}
 */
export function getMilestoneForWave(waveIndex) {
  const safe = Number.isFinite(waveIndex) && waveIndex >= 1 ? Math.floor(waveIndex) : 1
  const bucket = Math.floor((safe - 1) / WAVE_CONFIG.tierWaveSize)
  const idx = ((bucket % MILESTONES.length) + MILESTONES.length) % MILESTONES.length
  return MILESTONES[idx]
}
