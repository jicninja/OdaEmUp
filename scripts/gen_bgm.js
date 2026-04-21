#!/usr/bin/env node
/**
 * gen_bgm.js — Procedural looping BGM for OdaEmUp (M4 T4.6).
 *
 * Outputs assets/audio/bgm_main.wav (16-bit mono 22050 Hz) — a seamless
 * loop designed for Phaser.Sound.play(key, { loop: true, volume: 0.3 }).
 *
 * Style: lo-fi beat'em up — four-on-the-floor-ish kick, snare on 2/4,
 * closed hats on offbeats, a sawtooth bassline, and a muted square lead
 * playing a minor-pentatonic motif. Everything is computed deterministically
 * from a seed so runs are reproducible.
 *
 * Loop math: BPM 110, 2 bars per phrase, 4 phrases → 8 bars total.
 *   sec_per_beat = 60/110 ≈ 0.5454
 *   total_beats = 32 → ~17.45 s. Adjusted to exact sample count for a clean
 *   seam (first sample of frame 0 equals "next sample" after frame N-1).
 */

'use strict'

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const SAMPLE_RATE = 22050
const BITS_PER_SAMPLE = 16
const CHANNELS = 1
const PEAK_DBFS = -6
const PEAK_LINEAR = Math.pow(10, PEAK_DBFS / 20)

const OUT_DIR = path.resolve(__dirname, '..', 'assets', 'audio')

const BPM = 110
const BEATS_PER_BAR = 4
const TOTAL_BARS = 8
const SEC_PER_BEAT = 60 / BPM
const TOTAL_SEC = TOTAL_BARS * BEATS_PER_BAR * SEC_PER_BEAT
const TOTAL_SAMPLES = Math.round(TOTAL_SEC * SAMPLE_RATE)

// ---------------- PRNG ----------------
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

// ---------------- Helpers ----------------
function noteHz(semitonesFromA4) {
  return 440 * Math.pow(2, semitonesFromA4 / 12)
}

function oscSine(phase) {
  return Math.sin(phase * 2 * Math.PI)
}
function oscSaw(phase) {
  return 2 * (phase - Math.floor(phase + 0.5))
}
function oscSquare(phase, duty = 0.5) {
  return phase - Math.floor(phase) < duty ? 1 : -1
}

function addOsc(buf, oscFn, startSample, durSamples, freq, ampEnvFn, gain) {
  let phase = 0
  const end = Math.min(buf.length, startSample + durSamples)
  for (let i = startSample; i < end; i++) {
    const t = (i - startSample) / SAMPLE_RATE
    phase += freq / SAMPLE_RATE
    const e = ampEnvFn(t, durSamples / SAMPLE_RATE)
    if (e <= 0) continue
    buf[i] += oscFn(phase) * e * gain
  }
}

function addKick(buf, startSample) {
  // Pitched sine from ~110Hz → 45Hz over 120ms + transient click.
  const dur = 0.28
  const durSamples = Math.round(dur * SAMPLE_RATE)
  const end = Math.min(buf.length, startSample + durSamples)
  let phase = 0
  for (let i = startSample; i < end; i++) {
    const t = (i - startSample) / SAMPLE_RATE
    const f = 110 * Math.exp(-t / 0.05) + 45
    phase += f / SAMPLE_RATE
    const env = Math.exp(-t / 0.09)
    const click = t < 0.003 ? Math.exp(-t / 0.001) * 0.5 : 0
    buf[i] += (Math.sin(phase * 2 * Math.PI) + click) * env * 0.95
  }
}

function addSnare(buf, startSample, rng) {
  const dur = 0.18
  const durSamples = Math.round(dur * SAMPLE_RATE)
  const end = Math.min(buf.length, startSample + durSamples)
  let tonePhase = 0
  let lpState = 0
  for (let i = startSample; i < end; i++) {
    const t = (i - startSample) / SAMPLE_RATE
    // 200Hz tone body.
    tonePhase += 200 / SAMPLE_RATE
    const tone = Math.sin(tonePhase * 2 * Math.PI) * Math.exp(-t / 0.05) * 0.45
    // Band-pass-ish noise.
    const raw = rng() * 2 - 1
    const alpha = 1 - Math.exp((-2 * Math.PI * 6000) / SAMPLE_RATE)
    lpState += alpha * (raw - lpState)
    const noise = lpState * Math.exp(-t / 0.08) * 0.7
    buf[i] += tone + noise
  }
}

function addHat(buf, startSample, rng) {
  const dur = 0.06
  const durSamples = Math.round(dur * SAMPLE_RATE)
  const end = Math.min(buf.length, startSample + durSamples)
  let hp = 0
  for (let i = startSample; i < end; i++) {
    const t = (i - startSample) / SAMPLE_RATE
    const raw = rng() * 2 - 1
    // high-pass by subtracting LP.
    const alpha = 1 - Math.exp((-2 * Math.PI * 7000) / SAMPLE_RATE)
    hp += alpha * (raw - hp)
    const s = raw - hp
    buf[i] += s * Math.exp(-t / 0.025) * 0.28
  }
}

function addBass(buf, startSample, durSec, freq) {
  const durSamples = Math.round(durSec * SAMPLE_RATE)
  addOsc(
    buf,
    oscSaw,
    startSample,
    durSamples,
    freq,
    (t, dur) => {
      const atk = 0.008
      const rel = 0.05
      if (t < atk) return t / atk
      if (t > dur - rel) return Math.max(0, (dur - t) / rel)
      return 0.85
    },
    0.35,
  )
}

function addLead(buf, startSample, durSec, freq) {
  const durSamples = Math.round(durSec * SAMPLE_RATE)
  addOsc(
    buf,
    (p) => oscSquare(p, 0.35),
    startSample,
    durSamples,
    freq,
    (t, dur) => {
      const atk = 0.015
      const rel = 0.08
      if (t < atk) return (t / atk) * 0.9
      if (t > dur - rel) return Math.max(0, (dur - t) / rel) * 0.9
      return 0.6
    },
    0.22,
  )
  // Sub-octave sine for warmth.
  addOsc(
    buf,
    oscSine,
    startSample,
    durSamples,
    freq / 2,
    (t, dur) => {
      const rel = 0.08
      if (t > dur - rel) return Math.max(0, (dur - t) / rel) * 0.5
      return 0.35
    },
    0.18,
  )
}

// ---------------- Compose ----------------
function compose() {
  const buf = new Float32Array(TOTAL_SAMPLES)
  const rng = makeRng(0xb9707a11)

  const beat = SEC_PER_BEAT
  const sixteenth = beat / 4
  const totalBeats = TOTAL_BARS * BEATS_PER_BAR

  // Drums
  for (let b = 0; b < totalBeats; b++) {
    const tSec = b * beat
    const s = Math.round(tSec * SAMPLE_RATE)
    if (s >= TOTAL_SAMPLES) break
    // Kick on 1 and 3 (beats 0,2 within each bar) + occasional ghost on 3.5.
    const beatInBar = b % BEATS_PER_BAR
    if (beatInBar === 0 || beatInBar === 2) addKick(buf, s)
    if (beatInBar === 1 || beatInBar === 3) addSnare(buf, s, rng)
    // Hats on all 8ths (half-beat offsets).
    addHat(buf, s, rng)
    addHat(buf, Math.round((tSec + beat / 2) * SAMPLE_RATE), rng)
  }

  // Bassline — Am pentatonic: A1 (-24), C2 (-21), D2 (-19), E2 (-17), G2 (-14)
  // Pattern per 2 bars (8 beats), 8th-note grid.
  // Notes relative to A4.
  const bassPattern = [
    { t: 0, d: 1.5, n: -24 }, // A1
    { t: 1.5, d: 0.5, n: -19 }, // D2
    { t: 2, d: 1, n: -17 }, // E2
    { t: 3, d: 1, n: -24 },
    { t: 4, d: 1, n: -21 }, // C2
    { t: 5, d: 0.5, n: -17 },
    { t: 5.5, d: 0.5, n: -14 }, // G2
    { t: 6, d: 2, n: -24 },
  ]
  for (let bar2 = 0; bar2 < TOTAL_BARS / 2; bar2++) {
    const base = bar2 * 8 * beat
    for (const p of bassPattern) {
      const start = Math.round((base + p.t * beat) * SAMPLE_RATE)
      addBass(buf, start, p.d * beat, noteHz(p.n))
    }
  }

  // Lead — motif plays in phrases 2 and 4 (skip 1 and 3 for air).
  const leadPattern = [
    { t: 0, d: 0.5, n: 3 }, // C5
    { t: 0.5, d: 0.5, n: 5 }, // D5
    { t: 1, d: 1, n: 7 }, // E5
    { t: 2, d: 0.5, n: 10 }, // G5
    { t: 2.5, d: 0.5, n: 7 },
    { t: 3, d: 1, n: 5 },
    { t: 4, d: 0.5, n: 0 }, // A4
    { t: 4.5, d: 0.5, n: 3 },
    { t: 5, d: 1, n: 5 },
    { t: 6, d: 2, n: 0 },
  ]
  // Play on bars 3-4 and 7-8 (0-indexed: 2-3 and 6-7 → 2-bar segments starting at those offsets).
  const leadStartsBeats = [2 * 4, 6 * 4]
  for (const startBeat of leadStartsBeats) {
    const base = startBeat * beat
    for (const p of leadPattern) {
      const start = Math.round((base + p.t * beat) * SAMPLE_RATE)
      addLead(buf, start, p.d * beat, noteHz(p.n))
    }
  }

  // Crossfade the tail into the head to guarantee a seamless loop even if
  // any reverb-like artefact extends beyond the nominal last sample.
  const fadeSamples = Math.round(0.05 * SAMPLE_RATE)
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples
    const tail = TOTAL_SAMPLES - fadeSamples + i
    buf[i] = buf[i] * t + buf[tail] * (1 - t) * 0.5
  }
  for (let i = 0; i < fadeSamples; i++) {
    const tail = TOTAL_SAMPLES - fadeSamples + i
    const t = i / fadeSamples
    buf[tail] *= 1 - t
  }

  return buf
}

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

function floatToPcm16(buf) {
  const out = Buffer.alloc(buf.length * 2)
  for (let i = 0; i < buf.length; i++) {
    let s = buf[i]
    if (s > 1) s = 1
    else if (s < -1) s = -1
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
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(CHANNELS, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(BITS_PER_SAMPLE, 34)
  header.write('data', 36)
  header.writeUInt32LE(dataSize, 40)
  return Buffer.concat([header, pcm])
}

// ---------------- Run ----------------
fs.mkdirSync(OUT_DIR, { recursive: true })
const buf = compose()
normalizePeak(buf, PEAK_LINEAR)
const wav = buildWav(buf)
const outPath = path.join(OUT_DIR, 'bgm_main.wav')
fs.writeFileSync(outPath, wav)
const kb = (wav.length / 1024).toFixed(1)
console.log(
  `[gen_bgm] bgm_main.wav — ${TOTAL_BARS} bars @ ${BPM} BPM, ${TOTAL_SEC.toFixed(2)}s (${kb} KB)`,
)
