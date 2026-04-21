#!/usr/bin/env node
/**
 * gen_sfx.js — Generate 6 procedural SFX WAVs for OdaEmUp M4 T4.5.
 *
 * Format: WAV 16-bit mono 22050 Hz (per spec 08 §8.5).
 * Peak: normalized to -3 dBFS (~0.7079 linear) to avoid clipping when
 * stacking multiple instances in AoE combat.
 *
 * Pure Node.js, no external deps. Deterministic (seeded PRNG).
 *
 * Run:
 *   node scripts/gen_sfx.js
 *
 * Outputs (into /assets/sfx/):
 *   swing.wav, hit.wav, player_hurt.wav,
 *   enemy_death.wav, wave_start.wav, game_over.wav
 */

'use strict'

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// ---------- Config ----------
const SAMPLE_RATE = 22050
const BITS_PER_SAMPLE = 16
const CHANNELS = 1
const PEAK_DBFS = -3 // normalize target
const PEAK_LINEAR = Math.pow(10, PEAK_DBFS / 20) // 0.7079457843841379

const OUT_DIR = path.resolve(__dirname, '..', 'assets', 'sfx')

// ---------- Seeded PRNG (mulberry32) ----------
function makeRng(seed) {
  let t = seed >>> 0
  return function rng() {
    t = (t + 0x6d2b79f5) >>> 0
    let r = t
    r = Math.imul(r ^ (r >>> 15), r | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- Oscillators ----------
function oscSine(phase) {
  return Math.sin(phase * 2 * Math.PI)
}
function oscSquare(phase) {
  return (phase % 1) < 0.5 ? 1 : -1
}
function oscSaw(phase) {
  return 2 * (phase - Math.floor(phase + 0.5))
}
function oscTri(phase) {
  const p = phase - Math.floor(phase)
  return p < 0.5 ? 4 * p - 1 : 3 - 4 * p
}

// ---------- Envelope helpers ----------
function envAdsr(t, dur, a, d, s, r, sustainLevel) {
  // a,d,r are seconds; s is the sustain duration; sustainLevel 0..1
  if (t < 0 || t > dur) return 0
  if (t < a) return t / a
  if (t < a + d) {
    const x = (t - a) / d
    return 1 - (1 - sustainLevel) * x
  }
  if (t < a + d + s) return sustainLevel
  const relStart = a + d + s
  if (t < relStart + r) {
    const x = (t - relStart) / r
    return sustainLevel * (1 - x)
  }
  return 0
}

function envExpDecay(t, dur, tau) {
  if (t < 0 || t > dur) return 0
  return Math.exp(-t / tau)
}

function envLinearFade(t, dur, fadeIn, fadeOut) {
  if (t < 0 || t > dur) return 0
  let e = 1
  if (t < fadeIn) e *= t / fadeIn
  if (t > dur - fadeOut) e *= Math.max(0, (dur - t) / fadeOut)
  return e
}

// ---------- Buffer allocation ----------
function makeBuffer(durationSec) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE))
  return new Float32Array(n)
}

// ---------- Synthesis primitives ----------
/**
 * Add noise into `buf` with a time-varying amplitude envelope `ampFn(tSec) -> 0..1`
 * and optional one-pole low-pass filter with cutoff `lpCut` in Hz (time-varying
 * via `lpFn(tSec) -> Hz` if provided).
 */
function addNoise(buf, rng, opts) {
  const { ampFn, lpCutFn } = opts
  const n = buf.length
  let lpState = 0
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE
    const amp = ampFn(t)
    if (amp <= 0) continue
    let s = rng() * 2 - 1
    if (lpCutFn) {
      const cut = Math.max(20, lpCutFn(t))
      // one-pole LP: y[n] = y[n-1] + alpha * (x - y[n-1])
      const alpha = 1 - Math.exp((-2 * Math.PI * cut) / SAMPLE_RATE)
      lpState += alpha * (s - lpState)
      s = lpState
    }
    buf[i] += s * amp
  }
}

/**
 * Add an oscillator with time-varying frequency `freqFn(tSec) -> Hz`
 * and amplitude envelope `ampFn(tSec) -> 0..1`.
 */
function addOsc(buf, opts) {
  const { oscFn, freqFn, ampFn } = opts
  const n = buf.length
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE
    const amp = ampFn(t)
    const f = Math.max(0, freqFn(t))
    phase += f / SAMPLE_RATE
    if (amp <= 0) continue
    buf[i] += oscFn(phase) * amp
  }
}

// ---------- Post processing ----------
function normalizePeak(buf, targetPeak) {
  let peak = 0
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i])
    if (a > peak) peak = a
  }
  if (peak === 0) return
  const g = targetPeak / peak
  for (let i = 0; i < buf.length; i++) buf[i] *= g
}

function softClipTanh(buf, drive) {
  for (let i = 0; i < buf.length; i++) {
    buf[i] = Math.tanh(buf[i] * drive) / Math.tanh(drive)
  }
}

// ---------- WAV writer ----------
function floatToPcm16(buf) {
  const out = Buffer.alloc(buf.length * 2)
  for (let i = 0; i < buf.length; i++) {
    // clamp to [-1, 1]
    let s = buf[i]
    if (s > 1) s = 1
    else if (s < -1) s = -1
    // 16-bit signed: positive max 32767, negative max -32768
    const v = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767)
    out.writeInt16LE(v, i * 2)
  }
  return out
}

function buildWav(float32) {
  const pcm = floatToPcm16(float32)
  const dataSize = pcm.length
  const byteRate = (SAMPLE_RATE * CHANNELS * BITS_PER_SAMPLE) / 8
  const blockAlign = (CHANNELS * BITS_PER_SAMPLE) / 8
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + dataSize, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16) // PCM fmt chunk size
  header.writeUInt16LE(1, 20) // PCM format
  header.writeUInt16LE(CHANNELS, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(BITS_PER_SAMPLE, 34)
  header.write('data', 36)
  header.writeUInt32LE(dataSize, 40)
  return Buffer.concat([header, pcm])
}

function writeWav(filePath, float32) {
  normalizePeak(float32, PEAK_LINEAR)
  const wav = buildWav(float32)
  fs.writeFileSync(filePath, wav)
  const peak = float32.reduce((p, v) => Math.max(p, Math.abs(v)), 0)
  const db = 20 * Math.log10(peak || 1e-9)
  console.log(
    `  wrote ${path.basename(filePath)}  ` +
      `samples=${float32.length}  dur=${(float32.length / SAMPLE_RATE).toFixed(3)}s  ` +
      `peak=${peak.toFixed(4)} (${db.toFixed(2)} dBFS)  ` +
      `size=${wav.length} bytes`
  )
}

// =====================================================================
// SFX generators
// =====================================================================

// --- swing.wav: whoosh corto (~170 ms) ---
// Filtered noise burst with a rising then falling LP cutoff → "whoosh".
// Subtle sweep of a mid-freq sine "body" for weight.
function genSwing() {
  const dur = 0.17
  const buf = makeBuffer(dur)
  const rng = makeRng(0x5e173001)
  // noise swept LP cutoff: rises 800Hz -> 3200Hz -> falls
  addNoise(buf, rng, {
    ampFn: (t) => {
      // fast attack, exp decay
      const a = 0.008
      if (t < a) return t / a
      return Math.exp(-(t - a) * 14)
    },
    lpCutFn: (t) => {
      const u = t / dur
      const peak = 3200
      const low = 800
      // triangular ride
      return u < 0.45 ? low + (peak - low) * (u / 0.45) : peak - (peak - low * 0.6) * ((u - 0.45) / 0.55)
    },
  })
  // subtle body: sine at 220Hz, short
  addOsc(buf, {
    oscFn: oscSine,
    freqFn: () => 220,
    ampFn: (t) => 0.18 * Math.exp(-t * 24) * envLinearFade(t, dur, 0.005, 0.03),
  })
  softClipTanh(buf, 1.2)
  return buf
}

// --- hit.wav: impacto seco con click + punch (~180 ms) ---
// Transient click + low sine thud + short noise layer.
function genHit() {
  const dur = 0.18
  const buf = makeBuffer(dur)
  const rng = makeRng(0x417c2002)
  // Click: very short noise burst, high cutoff
  addNoise(buf, rng, {
    ampFn: (t) => (t < 0.012 ? 1 - t / 0.012 : 0),
    lpCutFn: () => 6000,
  })
  // Punch body: sine sweep 160 -> 60 Hz, exp decay
  addOsc(buf, {
    oscFn: oscSine,
    freqFn: (t) => {
      const u = Math.min(1, t / 0.1)
      return 160 - 100 * u
    },
    ampFn: (t) => 0.9 * Math.exp(-t * 22),
  })
  // Mid crunch: filtered noise
  addNoise(buf, rng, {
    ampFn: (t) => 0.55 * Math.exp(-t * 26),
    lpCutFn: (t) => 2200 - 1500 * Math.min(1, t / dur),
  })
  softClipTanh(buf, 1.5)
  return buf
}

// --- player_hurt.wav: "agh" sintético corto (~320 ms) ---
// Vocal-ish: saw tone with formant-ish LP, descending pitch + slight vibrato.
function genPlayerHurt() {
  const dur = 0.32
  const buf = makeBuffer(dur)
  const rng = makeRng(0x09ea3003)
  // Main vocal body: saw with LP, pitch drop 280 -> 160 Hz
  addOsc(buf, {
    oscFn: oscSaw,
    freqFn: (t) => {
      const vib = 1 + 0.015 * Math.sin(2 * Math.PI * 6 * t)
      const base = 280 - 120 * Math.min(1, t / 0.25)
      return base * vib
    },
    ampFn: (t) => 0.55 * envAdsr(t, dur, 0.015, 0.04, 0.18, 0.085, 0.7),
  })
  // Add a second voice an octave up, quieter (formant feel)
  addOsc(buf, {
    oscFn: oscTri,
    freqFn: (t) => {
      const base = 560 - 240 * Math.min(1, t / 0.25)
      return base
    },
    ampFn: (t) => 0.22 * envAdsr(t, dur, 0.02, 0.04, 0.15, 0.1, 0.6),
  })
  // Breath noise under it
  addNoise(buf, rng, {
    ampFn: (t) => 0.12 * envLinearFade(t, dur, 0.01, 0.1),
    lpCutFn: () => 1600,
  })
  softClipTanh(buf, 1.1)
  return buf
}

// --- enemy_death.wav: crunch + descending crash (~420 ms) ---
// Noise burst + descending tone, with tail of debris noise.
function genEnemyDeath() {
  const dur = 0.42
  const buf = makeBuffer(dur)
  const rng = makeRng(0xdea04004)
  // Crunch transient
  addNoise(buf, rng, {
    ampFn: (t) => (t < 0.06 ? Math.exp(-t * 35) : 0),
    lpCutFn: (t) => 4500 - 3000 * (t / 0.06),
  })
  // Descending body: square sweep 220 -> 55 Hz
  addOsc(buf, {
    oscFn: oscSquare,
    freqFn: (t) => {
      const u = Math.min(1, t / 0.3)
      return 220 * Math.pow(0.25, u) // exponential drop
    },
    ampFn: (t) => 0.45 * Math.exp(-t * 5),
  })
  // Debris noise tail
  addNoise(buf, rng, {
    ampFn: (t) => 0.4 * Math.exp(-(t - 0.05) * 6) * (t > 0.05 ? 1 : 0),
    lpCutFn: (t) => 1800 - 1200 * Math.min(1, t / dur),
  })
  // Soft thump
  addOsc(buf, {
    oscFn: oscSine,
    freqFn: (t) => 70 - 30 * Math.min(1, t / 0.2),
    ampFn: (t) => 0.5 * Math.exp(-t * 10),
  })
  softClipTanh(buf, 1.3)
  return buf
}

// --- wave_start.wav: jingle ascendente 3 notas (~500 ms) ---
// Three triangle blips at rising pitches, slight overlap.
function genWaveStart() {
  const dur = 0.5
  const buf = makeBuffer(dur)
  // C5, E5, G5 (approx): 523, 659, 784 Hz
  const notes = [
    { f: 523, start: 0.0, len: 0.18 },
    { f: 659, start: 0.14, len: 0.18 },
    { f: 784, start: 0.28, len: 0.22 },
  ]
  for (const note of notes) {
    addOsc(buf, {
      oscFn: oscTri,
      freqFn: () => note.f,
      ampFn: (t) => {
        const local = t - note.start
        if (local < 0 || local > note.len) return 0
        return 0.55 * envAdsr(local, note.len, 0.012, 0.03, note.len * 0.5, note.len * 0.3, 0.7)
      },
    })
    // small harmonic at 2x, quieter
    addOsc(buf, {
      oscFn: oscSine,
      freqFn: () => note.f * 2,
      ampFn: (t) => {
        const local = t - note.start
        if (local < 0 || local > note.len) return 0
        return 0.18 * envAdsr(local, note.len, 0.012, 0.04, note.len * 0.4, note.len * 0.3, 0.5)
      },
    })
  }
  softClipTanh(buf, 1.1)
  return buf
}

// --- game_over.wav: descenso sombrío (~1250 ms) ---
// Slow descending tone with minor harmonic, rumbling sub, long release.
function genGameOver() {
  const dur = 1.25
  const buf = makeBuffer(dur)
  const rng = makeRng(0x6a1e6006)
  // Main voice: saw descending 330 -> 90 Hz
  addOsc(buf, {
    oscFn: oscSaw,
    freqFn: (t) => {
      const u = Math.min(1, t / 1.0)
      return 330 * Math.pow(0.27, u)
    },
    ampFn: (t) => 0.45 * envAdsr(t, dur, 0.04, 0.1, 0.8, 0.35, 0.75),
  })
  // Minor-third voice (8 semitones down from start) tri
  addOsc(buf, {
    oscFn: oscTri,
    freqFn: (t) => {
      const u = Math.min(1, t / 1.0)
      return 220 * Math.pow(0.27, u)
    },
    ampFn: (t) => 0.3 * envAdsr(t, dur, 0.05, 0.1, 0.75, 0.4, 0.7),
  })
  // Sub rumble
  addOsc(buf, {
    oscFn: oscSine,
    freqFn: (t) => 60 - 20 * Math.min(1, t / 1.0),
    ampFn: (t) => 0.5 * envLinearFade(t, dur, 0.1, 0.4),
  })
  // Low ambient noise
  addNoise(buf, rng, {
    ampFn: (t) => 0.08 * envLinearFade(t, dur, 0.2, 0.5),
    lpCutFn: () => 700,
  })
  softClipTanh(buf, 1.2)
  return buf
}

// =====================================================================
// Main
// =====================================================================

function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true })
  }
  const jobs = [
    ['swing.wav', genSwing],
    ['hit.wav', genHit],
    ['player_hurt.wav', genPlayerHurt],
    ['enemy_death.wav', genEnemyDeath],
    ['wave_start.wav', genWaveStart],
    ['game_over.wav', genGameOver],
  ]
  console.log(
    `Generating ${jobs.length} SFX into ${OUT_DIR}\n` +
      `format: WAV PCM 16-bit mono ${SAMPLE_RATE} Hz, peak normalized to ${PEAK_DBFS} dBFS`
  )
  for (const [name, gen] of jobs) {
    const buf = gen()
    writeWav(path.join(OUT_DIR, name), buf)
  }
  console.log('done.')
}

main()
