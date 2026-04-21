#!/usr/bin/env node
/*
 * gen_fx.js — Generate FX spritesheets for OdaEmUp (M4 T4.3).
 *
 * Produces two deterministic PNG spritesheets under ../assets/:
 *   - hit_spark.png  (384x96, 4 frames of 96x96)   radial burst, white -> yellow -> orange -> red/fade
 *   - dust.png       (192x64, 3 frames of 64x64)   rising grey cloud, expanding & fading upward
 *
 * Style: HD chunky pixel-art (no anti-aliasing, chunky "macro" pixels as an
 * artistic choice). RGBA, transparent background. Deterministic PRNG (seeded)
 * so re-runs yield identical output.
 *
 * Usage:   node scripts/gen_fx.js
 * Dep:     pngjs (devDependency)
 */

import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const ASSETS_DIR = resolve(__dirname, '..', 'assets')

// ---------------------------------------------------------------------------
// Deterministic PRNG — mulberry32. Seeded so output is 1:1 reproducible.
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// PNG helpers — pixel-level writes, chunky pixel block draw.
// ---------------------------------------------------------------------------
function newSheet(width, height) {
  const png = new PNG({ width, height })
  // pngjs initialises to zeros → fully transparent black. Perfect.
  return png
}

function setPixel(png, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return
  const idx = (png.width * y + x) << 2
  // Alpha blend over whatever was there (straight over).
  if (a >= 255) {
    png.data[idx] = r
    png.data[idx + 1] = g
    png.data[idx + 2] = b
    png.data[idx + 3] = 255
    return
  }
  const srcA = a / 255
  const dstA = png.data[idx + 3] / 255
  const outA = srcA + dstA * (1 - srcA)
  if (outA <= 0) return
  const outR = (r * srcA + png.data[idx] * dstA * (1 - srcA)) / outA
  const outG = (g * srcA + png.data[idx + 1] * dstA * (1 - srcA)) / outA
  const outB = (b * srcA + png.data[idx + 2] * dstA * (1 - srcA)) / outA
  png.data[idx] = Math.round(outR)
  png.data[idx + 1] = Math.round(outG)
  png.data[idx + 2] = Math.round(outB)
  png.data[idx + 3] = Math.round(outA * 255)
}

// Draw a "chunky pixel" block of size `chunk` × `chunk`.
function setChunk(png, cx, cy, chunk, r, g, b, a) {
  const x0 = Math.floor(cx / chunk) * chunk
  const y0 = Math.floor(cy / chunk) * chunk
  for (let dy = 0; dy < chunk; dy++) {
    for (let dx = 0; dx < chunk; dx++) {
      setPixel(png, x0 + dx, y0 + dy, r, g, b, a)
    }
  }
}

// Fill a chunky-pixel disc (no AA). Returns true if drawn.
function chunkyDisc(png, cx, cy, radius, chunk, rgba) {
  const r2 = radius * radius
  const r0 = Math.floor(radius) + chunk
  for (let dy = -r0; dy <= r0; dy += chunk) {
    for (let dx = -r0; dx <= r0; dx += chunk) {
      if (dx * dx + dy * dy <= r2) {
        setChunk(png, cx + dx, cy + dy, chunk, rgba[0], rgba[1], rgba[2], rgba[3])
      }
    }
  }
}

// Chunky-pixel ring (annulus) — fills pixels whose radius in [rInner, rOuter].
function chunkyRing(png, cx, cy, rInner, rOuter, chunk, rgba) {
  const r2i = rInner * rInner
  const r2o = rOuter * rOuter
  const r0 = Math.floor(rOuter) + chunk
  for (let dy = -r0; dy <= r0; dy += chunk) {
    for (let dx = -r0; dx <= r0; dx += chunk) {
      const d2 = dx * dx + dy * dy
      if (d2 >= r2i && d2 <= r2o) {
        setChunk(png, cx + dx, cy + dy, chunk, rgba[0], rgba[1], rgba[2], rgba[3])
      }
    }
  }
}

// ---------------------------------------------------------------------------
// hit_spark — 4 frames, 96x96 each, horizontal, total 384x96.
// Radial burst + star spokes. Colour progression:
//   f0 white core + yellow rim, 6 short spokes
//   f1 yellow core + orange rim, 8 medium spokes, ring appears
//   f2 orange core + red rim, ring expands, spokes long
//   f3 dissipation: thin red ring, very low alpha, broken spokes
// ---------------------------------------------------------------------------
function drawHitSpark() {
  const FRAME = 96
  const FRAMES = 4
  const png = newSheet(FRAME * FRAMES, FRAME)
  const rnd = mulberry32(0xC0FFEE01)
  const chunk = 3 // chunky pixel size for HD pixel look

  // Palette
  const WHITE = [255, 255, 245]
  const YELLOW_HI = [255, 238, 120]
  const YELLOW = [255, 210, 70]
  const ORANGE = [255, 150, 40]
  const RED = [220, 60, 30]
  const DEEP_RED = [160, 40, 25]

  const cy = FRAME / 2

  // Spoke directions — fixed set for determinism. 12 spokes equally spaced.
  const spokeDirs = []
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    spokeDirs.push({ dx: Math.cos(a), dy: Math.sin(a) })
  }

  for (let f = 0; f < FRAMES; f++) {
    const cx = f * FRAME + FRAME / 2

    // Frame-specific parameters.
    let core, coreR, mid, midR, rim, rimR, ringInner, ringOuter, ringRgba
    let spokeCount, spokeLen, spokeRgba, spokeChunk, alphaScale

    if (f === 0) {
      // Nacimiento. Nucleo blanco compacto + halo amarillo pequeño.
      core = WHITE; coreR = 9
      mid = YELLOW_HI; midR = 14
      rim = YELLOW; rimR = 18
      ringInner = 0; ringOuter = 0 // sin anillo todavía
      ringRgba = null
      spokeCount = 6
      spokeLen = 20
      spokeRgba = [...YELLOW_HI, 230]
      spokeChunk = chunk
      alphaScale = 1.0
    } else if (f === 1) {
      // Expansion. Núcleo amarillo, halo naranja, ring incipiente.
      core = YELLOW_HI; coreR = 10
      mid = YELLOW; midR = 17
      rim = ORANGE; rimR = 24
      ringInner = 26; ringOuter = 32
      ringRgba = [...ORANGE, 200]
      spokeCount = 8
      spokeLen = 32
      spokeRgba = [...YELLOW, 220]
      spokeChunk = chunk
      alphaScale = 1.0
    } else if (f === 2) {
      // Climax. Núcleo naranja, halo rojo, anillo bien marcado.
      core = ORANGE; coreR = 8
      mid = [255, 120, 50]; midR = 16
      rim = RED; rimR = 28
      ringInner = 34; ringOuter = 40
      ringRgba = [...RED, 180]
      spokeCount = 10
      spokeLen = 40
      spokeRgba = [...ORANGE, 200]
      spokeChunk = chunk
      alphaScale = 0.95
    } else {
      // Dissipation. Solo residuos rojos, muy transparente.
      core = RED; coreR = 4
      mid = DEEP_RED; midR = 8
      rim = DEEP_RED; rimR = 12
      ringInner = 36; ringOuter = 42
      ringRgba = [...DEEP_RED, 90]
      spokeCount = 6
      spokeLen = 34
      spokeRgba = [...DEEP_RED, 100]
      spokeChunk = chunk
      alphaScale = 0.45
    }

    // Draw spokes FIRST so the core sits on top.
    for (let i = 0; i < spokeCount; i++) {
      const dir = spokeDirs[Math.floor((i / spokeCount) * spokeDirs.length) % spokeDirs.length]
      const jitter = 0.75 + rnd() * 0.5 // deterministic variability per spoke
      const len = Math.floor(spokeLen * jitter)
      for (let t = 6; t < len; t += spokeChunk) {
        // Alpha fades toward the tip.
        const tipFactor = 1 - t / len
        const a = Math.round(spokeRgba[3] * tipFactor * alphaScale)
        if (a < 20) continue
        // Dissipation frame: break up the spoke with gaps.
        if (f === 3 && (Math.floor(t / spokeChunk) % 2 === 0)) continue
        const px = Math.round(cx + dir.dx * t)
        const py = Math.round(cy + dir.dy * t)
        setChunk(png, px, py, spokeChunk, spokeRgba[0], spokeRgba[1], spokeRgba[2], a)
      }
    }

    // Ring (if any) before rim so it's behind the halo.
    if (ringRgba && ringOuter > ringInner) {
      chunkyRing(png, cx, cy, ringInner, ringOuter, chunk, [
        ringRgba[0],
        ringRgba[1],
        ringRgba[2],
        Math.round(ringRgba[3] * alphaScale),
      ])
    }

    // Outer rim -> mid -> core, painter's algorithm.
    chunkyDisc(png, cx, cy, rimR, chunk, [rim[0], rim[1], rim[2], Math.round(210 * alphaScale)])
    chunkyDisc(png, cx, cy, midR, chunk, [mid[0], mid[1], mid[2], Math.round(235 * alphaScale)])
    chunkyDisc(png, cx, cy, coreR, chunk, [core[0], core[1], core[2], Math.round(255 * alphaScale)])

    // Sprinkle a few tiny "embers" around the burst for flavour (deterministic).
    const emberCount = f === 3 ? 3 : f === 0 ? 4 : 8
    for (let i = 0; i < emberCount; i++) {
      const angle = rnd() * Math.PI * 2
      const dist = rimR + 4 + rnd() * 10
      const ex = Math.round(cx + Math.cos(angle) * dist)
      const ey = Math.round(cy + Math.sin(angle) * dist)
      const ec = f < 2 ? YELLOW_HI : f === 2 ? ORANGE : DEEP_RED
      const ea = Math.round((f === 3 ? 120 : 200) * alphaScale)
      setChunk(png, ex, ey, chunk, ec[0], ec[1], ec[2], ea)
    }
  }

  return png
}

// ---------------------------------------------------------------------------
// dust — 3 frames, 64x64 each, horizontal, total 192x64.
// Ground puff rising upward, expanding and fading.
//   f0 compact low puff near ground (bottom), light grey, high alpha
//   f1 medium expanding cloud, rising, alpha fading
//   f2 large wispy cloud, high, very transparent
// ---------------------------------------------------------------------------
function drawDust() {
  const FRAME = 64
  const FRAMES = 3
  const png = newSheet(FRAME * FRAMES, FRAME)
  const rnd = mulberry32(0xD05710BB)
  const chunk = 2

  // Palette: warm-neutral grey, reads on both dark and light grounds.
  const LIGHT = [225, 220, 210]
  const MID = [185, 180, 170]
  const DARK = [140, 135, 125]

  // Helper: alpha-blended "soft" chunky disc with radial falloff (no AA, just
  // stepped alpha per-chunk distance ring).
  function softPuff(cx, cy, radius, rgbaCore, alphaEdge) {
    for (let dy = -radius; dy <= radius; dy += chunk) {
      for (let dx = -radius; dx <= radius; dx += chunk) {
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d > radius) continue
        const t = d / radius // 0 centre .. 1 edge
        const a = Math.round(rgbaCore[3] * (1 - t) + alphaEdge * t)
        if (a < 18) continue
        setChunk(png, cx + dx, cy + dy, chunk, rgbaCore[0], rgbaCore[1], rgbaCore[2], a)
      }
    }
  }

  for (let f = 0; f < FRAMES; f++) {
    const ox = f * FRAME
    const cx = ox + FRAME / 2
    const groundY = FRAME - 4

    // --- Frame params: a dense puff that rises and expands. ---
    let mainY, mainR, mainAlpha, blobCount, blobSpread, blobAlpha, lightAlpha

    if (f === 0) {
      // Compact birth at ground level.
      mainY = groundY - 8
      mainR = 12
      mainAlpha = 230
      blobCount = 6
      blobSpread = 10
      blobAlpha = 210
      lightAlpha = 180
    } else if (f === 1) {
      // Rising, spreading, still opaque.
      mainY = groundY - 16
      mainR = 16
      mainAlpha = 170
      blobCount = 9
      blobSpread = 16
      blobAlpha = 150
      lightAlpha = 130
    } else {
      // Wispy, mostly dispersed, high up.
      mainY = groundY - 26
      mainR = 18
      mainAlpha = 105
      blobCount = 10
      blobSpread = 22
      blobAlpha = 90
      lightAlpha = 70
    }

    // Ground smear first (roots the puff) on frames 0/1.
    if (f < 2) {
      const smearR = f === 0 ? 16 : 20
      const smearA = f === 0 ? 180 : 110
      for (let dx = -smearR; dx <= smearR; dx += chunk) {
        const taper = 1 - Math.abs(dx) / smearR
        const a = Math.round(smearA * taper)
        if (a < 20) continue
        setChunk(png, cx + dx, groundY, chunk, DARK[0], DARK[1], DARK[2], a)
        setChunk(png, cx + dx, groundY + 2, chunk, DARK[0], DARK[1], DARK[2], Math.round(a * 0.8))
      }
    }

    // Main dark body (base of cloud).
    softPuff(cx, mainY + 2, mainR, [DARK[0], DARK[1], DARK[2], mainAlpha], 20)

    // Mid layer (main cloud mass).
    softPuff(cx, mainY, mainR + 1, [MID[0], MID[1], MID[2], mainAlpha], 25)

    // Satellite blobs around main body — expands the silhouette.
    for (let i = 0; i < blobCount; i++) {
      const angle = rnd() * Math.PI * 2
      // Bias toward horizontal + upward — dust doesn't fall down.
      const r = rnd() * blobSpread
      const bx = Math.round(cx + Math.cos(angle) * r * 1.1)
      const by = Math.round(mainY + Math.sin(angle) * r * 0.55 - rnd() * (blobSpread * 0.3))
      const blobR = 3 + Math.round(rnd() * 3) // 3..6 px
      const tone = rnd()
      const colour = tone < 0.55 ? MID : DARK
      softPuff(bx, by, blobR, [colour[0], colour[1], colour[2], blobAlpha], 15)
    }

    // Highlight blobs on top (light grey, smaller) — reads as sunlit cloud top.
    const hlCount = f === 0 ? 3 : f === 1 ? 4 : 3
    for (let i = 0; i < hlCount; i++) {
      const angle = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 0.9 // upper hemisphere
      const r = mainR * (0.4 + rnd() * 0.6)
      const hx = Math.round(cx + Math.cos(angle) * r)
      const hy = Math.round(mainY + Math.sin(angle) * r * 0.6)
      const hr = 2 + Math.round(rnd() * 2)
      softPuff(hx, hy, hr, [LIGHT[0], LIGHT[1], LIGHT[2], lightAlpha], 12)
    }
  }

  return png
}

// ---------------------------------------------------------------------------
// Drive.
// ---------------------------------------------------------------------------
function writePng(png, outPath) {
  const buf = PNG.sync.write(png)
  writeFileSync(outPath, buf)
  console.log(`wrote ${outPath} (${png.width}x${png.height}, ${buf.length} bytes)`)
}

function main() {
  const hit = drawHitSpark()
  writePng(hit, resolve(ASSETS_DIR, 'hit_spark.png'))

  const dust = drawDust()
  writePng(dust, resolve(ASSETS_DIR, 'dust.png'))
}

main()
