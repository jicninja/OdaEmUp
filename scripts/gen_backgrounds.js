#!/usr/bin/env node
/*
 * gen_backgrounds.js — Procedural parallax backgrounds for OdaEmUp (M4 T4.2).
 *
 * Outputs 9 PNGs under ../assets/ (3 arenas × 3 layers). Layers are tileable
 * horizontally (seamless when Phaser TileSprite scrolls). Each arena has a
 * distinct palette so the swap on ARENA_CHANGED reads visibly.
 *
 *   arena_alley_*    — night alley, cool blues/purples, moon, brick silhouettes
 *   arena_dojo_*     — warm interior, shoji paper glow, wooden beams, tatami
 *   arena_rooftop_*  — sunset, magenta/orange sky, skyline, concrete floor
 *
 * Layer dimensions (match src/world/Parallax.js):
 *   far    1280×460   — sky/backdrop, slowest scroll
 *   near   1280×300   — silhouette band, mid scroll
 *   ground 1280×280   — floor band, 1:1 scroll
 *
 * Deterministic PRNG (mulberry32) for reproducibility.
 * Usage: node scripts/gen_backgrounds.js
 */

import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const ASSETS_DIR = resolve(__dirname, '..', 'assets')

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

const W = 1280
const H_FAR = 460
const H_NEAR = 300
const H_GROUND = 280

function makePng(w, h) {
  const png = new PNG({ width: w, height: h })
  png.data.fill(0)
  return png
}

function setPx(png, x, y, r, g, b, a = 255) {
  if (x < 0 || x >= png.width || y < 0 || y >= png.height) return
  const i = (y * png.width + x) * 4
  png.data[i] = r
  png.data[i + 1] = g
  png.data[i + 2] = b
  png.data[i + 3] = a
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function mixRgb(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ]
}

// Horizontally seamless value noise: sum of sines whose spatial periods divide W.
function seamlessNoise(x, y, periods, rng) {
  let sum = 0
  let amp = 1
  let total = 0
  for (const period of periods) {
    const k = (2 * Math.PI) / period
    const phaseX = rng() * Math.PI * 2
    const phaseY = rng() * Math.PI * 2
    const yk = k * (0.7 + rng() * 0.6)
    sum += amp * Math.sin(k * x + phaseX) * Math.cos(yk * y + phaseY)
    total += amp
    amp *= 0.6
  }
  return sum / total // [-1, 1]
}

// ---------- ALLEY ----------
function genAlleyFar() {
  const png = makePng(W, H_FAR)
  const rng = mulberry32(0xa11e4fa4)
  const topSky = [14, 18, 38]
  const botSky = [48, 42, 78]
  for (let y = 0; y < H_FAR; y++) {
    const t = y / (H_FAR - 1)
    const [r, g, b] = mixRgb(topSky, botSky, t)
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, r, g, b, 255)
    }
  }
  // Moon — single soft disc off-center.
  const moonCx = 980
  const moonCy = 110
  const moonR = 46
  for (let y = moonCy - moonR - 8; y <= moonCy + moonR + 8; y++) {
    for (let x = moonCx - moonR - 8; x <= moonCx + moonR + 8; x++) {
      const d = Math.hypot(x - moonCx, y - moonCy)
      if (d <= moonR) {
        setPx(png, x, y, 240, 236, 220, 255)
      } else if (d <= moonR + 8) {
        const halo = 1 - (d - moonR) / 8
        const i = (y * W + x) * 4
        const cur = [png.data[i], png.data[i + 1], png.data[i + 2]]
        const [r, g, b] = mixRgb(cur, [240, 236, 220], halo * 0.35)
        setPx(png, x, y, r, g, b, 255)
      }
    }
  }
  // Far building silhouettes (tileable via periodic skyline).
  for (let x = 0; x < W; x++) {
    // Sum of sines with periods dividing W exactly: 1280, 640, 320, 160.
    const s =
      120 +
      Math.sin((2 * Math.PI * x) / 1280) * 18 +
      Math.sin((2 * Math.PI * x) / 640 + 1.2) * 14 +
      Math.sin((2 * Math.PI * x) / 320 + 2.4) * 10 +
      Math.sin((2 * Math.PI * x) / 160 + 0.6) * 6
    const skyline = Math.round(H_FAR - s)
    for (let y = skyline; y < H_FAR; y++) {
      const depthT = (y - skyline) / Math.max(1, H_FAR - skyline)
      const [r, g, b] = mixRgb([22, 20, 44], [34, 30, 60], depthT)
      setPx(png, x, y, r, g, b, 255)
    }
    // Occasional warm window lights.
    if (rng() < 0.015) {
      const wy = skyline + 4 + Math.floor(rng() * Math.max(1, H_FAR - skyline - 10))
      setPx(png, x, wy, 240, 200, 120, 255)
      setPx(png, x, wy + 1, 220, 170, 90, 255)
    }
  }
  // Stars.
  const starCount = 80
  for (let i = 0; i < starCount; i++) {
    const x = Math.floor(rng() * W)
    const y = Math.floor(rng() * (H_FAR * 0.55))
    const v = 180 + Math.floor(rng() * 60)
    setPx(png, x, y, v, v, v, 255)
  }
  return png
}

function genAlleyNear() {
  const png = makePng(W, H_NEAR)
  const rng = mulberry32(0xa11e4fb5)
  // Solid brick-silhouette band with slightly uneven top edge.
  const base = [18, 16, 30]
  const brick = [60, 32, 36]
  const mortar = [30, 18, 22]
  for (let x = 0; x < W; x++) {
    const topVar =
      12 +
      Math.sin((2 * Math.PI * x) / 640) * 6 +
      Math.sin((2 * Math.PI * x) / 320 + 1.4) * 4
    const wallTop = Math.round(topVar)
    for (let y = 0; y < H_NEAR; y++) {
      if (y < wallTop) {
        setPx(png, x, y, 0, 0, 0, 0)
        continue
      }
      // Brick pattern: 32w × 14h, offset every other row.
      const row = Math.floor(y / 14)
      const col = Math.floor((x + (row % 2 ? 16 : 0)) / 32)
      const mx = (x + (row % 2 ? 16 : 0)) % 32
      const my = y % 14
      const isMortar = mx === 0 || my === 0
      let [r, g, b] = isMortar ? mortar : brick
      // Deterministic "aged" darkening.
      const n = seamlessNoise(x, y, [640, 320, 160], mulberry32(0xabcd0000 ^ (row * 131 + col))) * 0.15
      r = Math.max(0, Math.min(255, Math.round(r * (1 + n))))
      g = Math.max(0, Math.min(255, Math.round(g * (1 + n))))
      b = Math.max(0, Math.min(255, Math.round(b * (1 + n))))
      // Shade bottom for depth.
      const depthT = y / H_NEAR
      ;[r, g, b] = mixRgb([r, g, b], base, depthT * 0.45)
      setPx(png, x, y, r, g, b, 255)
    }
  }
  // Scatter a few pipes / lamp brackets as silhouettes.
  for (let i = 0; i < 6; i++) {
    const px = Math.floor(rng() * W)
    const len = 60 + Math.floor(rng() * 80)
    for (let dy = 0; dy < len; dy++) {
      const y = 20 + dy
      if (y >= H_NEAR) break
      setPx(png, px, y, 10, 8, 14, 255)
      setPx(png, px + 1, y, 10, 8, 14, 255)
    }
  }
  return png
}

function genAlleyGround() {
  const png = makePng(W, H_GROUND)
  const rng = mulberry32(0xa11e4fc6)
  const top = [28, 24, 40]
  const bot = [10, 8, 18]
  for (let y = 0; y < H_GROUND; y++) {
    const t = y / (H_GROUND - 1)
    const [r, g, b] = mixRgb(top, bot, Math.pow(t, 0.8))
    for (let x = 0; x < W; x++) {
      // Cobblestone hint: mild periodic noise.
      const n = seamlessNoise(x, y, [1280, 640, 160, 80], rng) * 0.12
      const rr = Math.max(0, Math.min(255, Math.round(r * (1 + n))))
      const gg = Math.max(0, Math.min(255, Math.round(g * (1 + n))))
      const bb = Math.max(0, Math.min(255, Math.round(b * (1 + n))))
      setPx(png, x, y, rr, gg, bb, 255)
    }
  }
  // Cobblestone grid outlines.
  for (let x = 0; x < W; x += 40) {
    for (let y = 0; y < H_GROUND; y++) {
      setPx(png, (x + Math.floor(y / 28) * 20) % W, y, 6, 4, 10, 255)
    }
  }
  for (let y = 28; y < H_GROUND; y += 28) {
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, 6, 4, 10, 255)
    }
  }
  // Wet highlights.
  for (let i = 0; i < 30; i++) {
    const cx = Math.floor(rng() * W)
    const cy = 30 + Math.floor(rng() * (H_GROUND - 60))
    const rw = 8 + Math.floor(rng() * 16)
    for (let dx = -rw; dx <= rw; dx++) {
      const x = ((cx + dx) % W + W) % W
      const f = 1 - Math.abs(dx) / rw
      const i0 = (cy * W + x) * 4
      png.data[i0] = Math.min(255, png.data[i0] + Math.round(40 * f))
      png.data[i0 + 1] = Math.min(255, png.data[i0 + 1] + Math.round(36 * f))
      png.data[i0 + 2] = Math.min(255, png.data[i0 + 2] + Math.round(52 * f))
    }
  }
  return png
}

// ---------- DOJO ----------
function genDojoFar() {
  const png = makePng(W, H_FAR)
  const rng = mulberry32(0xd07a0001)
  // Warm shoji paper glow: cream top → warm amber bottom.
  const top = [230, 210, 168]
  const bot = [178, 126, 70]
  for (let y = 0; y < H_FAR; y++) {
    const t = y / (H_FAR - 1)
    const [r, g, b] = mixRgb(top, bot, t)
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, r, g, b, 255)
    }
  }
  // Shoji grid: vertical mullions every 80px, horizontal every 92px.
  const frame = [62, 38, 22]
  for (let x = 0; x < W; x += 80) {
    for (let y = 0; y < H_FAR; y++) {
      setPx(png, x, y, frame[0], frame[1], frame[2], 255)
      setPx(png, x + 1, y, frame[0], frame[1], frame[2], 255)
    }
  }
  for (let y = 60; y < H_FAR; y += 92) {
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, frame[0], frame[1], frame[2], 255)
      setPx(png, x, y + 1, frame[0], frame[1], frame[2], 255)
    }
  }
  // Subtle paper-fiber noise.
  for (let y = 0; y < H_FAR; y++) {
    for (let x = 0; x < W; x++) {
      if (rng() < 0.04) {
        const i = (y * W + x) * 4
        const d = Math.floor(rng() * 14) - 7
        png.data[i] = Math.max(0, Math.min(255, png.data[i] + d))
        png.data[i + 1] = Math.max(0, Math.min(255, png.data[i + 1] + d))
        png.data[i + 2] = Math.max(0, Math.min(255, png.data[i + 2] + d))
      }
    }
  }
  return png
}

function genDojoNear() {
  const png = makePng(W, H_NEAR)
  const rng = mulberry32(0xd07a0002)
  // Heavy wooden beams across — horizontal plank silhouettes.
  const plankDark = [48, 26, 14]
  const plankMid = [86, 52, 28]
  const plankLit = [120, 76, 40]
  // Top strip empty (alpha 0) for 40px, then wooden wall begins.
  const wallTop = 30
  for (let y = 0; y < H_NEAR; y++) {
    for (let x = 0; x < W; x++) {
      if (y < wallTop) {
        setPx(png, x, y, 0, 0, 0, 0)
        continue
      }
      // Plank row every 46px.
      const yy = y - wallTop
      const row = Math.floor(yy / 46)
      const yInPlank = yy % 46
      const grainT = yInPlank / 46
      let [r, g, b] =
        grainT < 0.12
          ? plankDark
          : grainT > 0.86
          ? plankDark
          : grainT < 0.5
          ? mixRgb(plankMid, plankLit, grainT * 2)
          : mixRgb(plankLit, plankMid, (grainT - 0.5) * 2)
      // Grain noise (seamless over W).
      const n = seamlessNoise(x, yy, [1280, 640, 320], mulberry32(0xd07a2000 ^ row)) * 0.18
      r = Math.max(0, Math.min(255, Math.round(r * (1 + n))))
      g = Math.max(0, Math.min(255, Math.round(g * (1 + n))))
      b = Math.max(0, Math.min(255, Math.round(b * (1 + n))))
      setPx(png, x, y, r, g, b, 255)
    }
  }
  // Vertical beams (pilasters) every 256px.
  for (let bx = 64; bx < W; bx += 256) {
    for (let y = wallTop; y < H_NEAR; y++) {
      for (let dx = 0; dx < 24; dx++) {
        const x = bx + dx
        const t = dx / 24
        const [r, g, b] = mixRgb(plankDark, plankMid, 0.3 + Math.abs(0.5 - t))
        setPx(png, x, y, r, g, b, 255)
      }
    }
  }
  void rng
  return png
}

function genDojoGround() {
  const png = makePng(W, H_GROUND)
  const rng = mulberry32(0xd07a0003)
  // Tatami: green-gold mats edged with dark cloth border.
  const matBase = [152, 136, 82]
  const matDark = [104, 90, 52]
  const border = [40, 28, 14]
  const matW = 128
  const matH = 64
  for (let y = 0; y < H_GROUND; y++) {
    for (let x = 0; x < W; x++) {
      const row = Math.floor(y / matH)
      const offset = row % 2 ? 64 : 0
      const mx = (x + offset) % matW
      const my = y % matH
      const isBorder = mx < 2 || my < 2
      let r, g, b
      if (isBorder) {
        ;[r, g, b] = border
      } else {
        // Horizontal weave stripes every 4px.
        const stripe = Math.floor(my / 4) % 2
        ;[r, g, b] = stripe ? matBase : mixRgb(matBase, matDark, 0.25)
      }
      setPx(png, x, y, r, g, b, 255)
    }
  }
  // Worn spots.
  for (let i = 0; i < 20; i++) {
    const cx = Math.floor(rng() * W)
    const cy = Math.floor(rng() * H_GROUND)
    const rr = 4 + Math.floor(rng() * 8)
    for (let dy = -rr; dy <= rr; dy++) {
      for (let dx = -rr; dx <= rr; dx++) {
        if (Math.hypot(dx, dy) > rr) continue
        const x = ((cx + dx) % W + W) % W
        const y = cy + dy
        if (y < 0 || y >= H_GROUND) continue
        const i0 = (y * W + x) * 4
        png.data[i0] = Math.max(0, png.data[i0] - 20)
        png.data[i0 + 1] = Math.max(0, png.data[i0 + 1] - 18)
        png.data[i0 + 2] = Math.max(0, png.data[i0 + 2] - 10)
      }
    }
  }
  return png
}

// ---------- ROOFTOP ----------
function genRooftopFar() {
  const png = makePng(W, H_FAR)
  const rng = mulberry32(0x7007f007)
  // Sunset gradient: magenta top → orange mid → warm yellow near horizon.
  const sky1 = [70, 30, 80]
  const sky2 = [210, 90, 70]
  const sky3 = [250, 180, 100]
  for (let y = 0; y < H_FAR; y++) {
    const t = y / (H_FAR - 1)
    let c
    if (t < 0.55) c = mixRgb(sky1, sky2, t / 0.55)
    else c = mixRgb(sky2, sky3, (t - 0.55) / 0.45)
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, c[0], c[1], c[2], 255)
    }
  }
  // Sun disc (lower, centered on horizon area).
  const sunCx = 420
  const sunCy = 300
  const sunR = 58
  for (let y = sunCy - sunR - 12; y <= sunCy + sunR + 12; y++) {
    for (let x = sunCx - sunR - 12; x <= sunCx + sunR + 12; x++) {
      const d = Math.hypot(x - sunCx, y - sunCy)
      if (d <= sunR) {
        setPx(png, x, y, 255, 232, 160, 255)
      } else if (d <= sunR + 12) {
        const halo = 1 - (d - sunR) / 12
        const i = (y * W + x) * 4
        const cur = [png.data[i], png.data[i + 1], png.data[i + 2]]
        const [r, g, b] = mixRgb(cur, [255, 210, 140], halo * 0.55)
        setPx(png, x, y, r, g, b, 255)
      }
    }
  }
  // City skyline silhouette across bottom — seamless via periodic sines.
  for (let x = 0; x < W; x++) {
    const s =
      180 +
      Math.sin((2 * Math.PI * x) / 1280 + 0.3) * 30 +
      Math.sin((2 * Math.PI * x) / 320 + 1.7) * 18 +
      Math.sin((2 * Math.PI * x) / 160 + 2.8) * 10
    const skyline = Math.round(H_FAR - s)
    for (let y = skyline; y < H_FAR; y++) {
      const depthT = (y - skyline) / Math.max(1, H_FAR - skyline)
      const [r, g, b] = mixRgb([28, 18, 40], [48, 28, 50], depthT)
      setPx(png, x, y, r, g, b, 255)
    }
    // Warm distant window lights.
    if (rng() < 0.02) {
      const wy = skyline + 6 + Math.floor(rng() * Math.max(1, H_FAR - skyline - 10))
      setPx(png, x, wy, 255, 220, 120, 255)
    }
  }
  return png
}

function genRooftopNear() {
  const png = makePng(W, H_NEAR)
  const rng = mulberry32(0x7007f008)
  // Rooftop equipment silhouette band: AC units, antennas, vent pipes.
  // Start transparent on top, fill low band with dark silhouette.
  const silhouette = [18, 12, 26]
  const edgeLight = [200, 100, 80] // rim lit by sunset.
  const bandTop = 120
  for (let y = 0; y < H_NEAR; y++) {
    for (let x = 0; x < W; x++) {
      if (y < bandTop) {
        setPx(png, x, y, 0, 0, 0, 0)
        continue
      }
      setPx(png, x, y, silhouette[0], silhouette[1], silhouette[2], 255)
    }
  }
  // Equipment "boxes" — rectangles of varying height placed periodically.
  // Seamless: boxes repeat every 320px.
  const boxPositions = [
    { x: 40, w: 120, h: 90 },
    { x: 220, w: 60, h: 60 },
    { x: 320 + 60, w: 140, h: 80 },
    { x: 640 + 40, w: 80, h: 100 },
    { x: 640 + 180, w: 100, h: 70 },
    { x: 960 + 20, w: 140, h: 110 },
    { x: 960 + 200, w: 80, h: 60 },
  ]
  for (const b of boxPositions) {
    const top = bandTop - b.h
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const x = ((b.x + dx) % W + W) % W
        const y = top + dy
        if (y < 0 || y >= H_NEAR) continue
        // Rim-light on top edge.
        if (dy < 3) {
          setPx(png, x, y, edgeLight[0], edgeLight[1], edgeLight[2], 255)
        } else {
          setPx(png, x, y, silhouette[0], silhouette[1], silhouette[2], 255)
        }
      }
    }
  }
  // Antennas — thin vertical lines.
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(rng() * W)
    const h = 50 + Math.floor(rng() * 70)
    for (let dy = 0; dy < h; dy++) {
      const y = bandTop - dy
      if (y < 0) break
      setPx(png, x, y, silhouette[0], silhouette[1], silhouette[2], 255)
    }
  }
  return png
}

function genRooftopGround() {
  const png = makePng(W, H_GROUND)
  const rng = mulberry32(0x7007f009)
  // Concrete rooftop with tar seams and warm rim from sunset.
  const top = [92, 72, 66]
  const bot = [46, 34, 38]
  for (let y = 0; y < H_GROUND; y++) {
    const t = y / (H_GROUND - 1)
    const [r, g, b] = mixRgb(top, bot, Math.pow(t, 0.7))
    for (let x = 0; x < W; x++) {
      const n = seamlessNoise(x, y, [1280, 320, 80], rng) * 0.1
      const rr = Math.max(0, Math.min(255, Math.round(r * (1 + n))))
      const gg = Math.max(0, Math.min(255, Math.round(g * (1 + n))))
      const bb = Math.max(0, Math.min(255, Math.round(b * (1 + n))))
      setPx(png, x, y, rr, gg, bb, 255)
    }
  }
  // Tar seams: horizontal dark lines every 70px.
  for (let y = 40; y < H_GROUND; y += 70) {
    for (let x = 0; x < W; x++) {
      setPx(png, x, y, 20, 14, 18, 255)
      setPx(png, x, y + 1, 30, 22, 26, 255)
    }
  }
  // Puddles with warm sunset reflection.
  for (let i = 0; i < 12; i++) {
    const cx = Math.floor(rng() * W)
    const cy = 40 + Math.floor(rng() * (H_GROUND - 80))
    const rw = 14 + Math.floor(rng() * 22)
    const rh = Math.floor(rw * 0.5)
    for (let dy = -rh; dy <= rh; dy++) {
      for (let dx = -rw; dx <= rw; dx++) {
        if ((dx * dx) / (rw * rw) + (dy * dy) / (rh * rh) > 1) continue
        const x = ((cx + dx) % W + W) % W
        const y = cy + dy
        if (y < 0 || y >= H_GROUND) continue
        const i0 = (y * W + x) * 4
        const t = 1 - Math.abs(dy) / rh
        png.data[i0] = Math.min(255, png.data[i0] + Math.round(70 * t))
        png.data[i0 + 1] = Math.min(255, png.data[i0 + 1] + Math.round(30 * t))
        png.data[i0 + 2] = Math.min(255, png.data[i0 + 2] + Math.round(10 * t))
      }
    }
  }
  return png
}

// ---------- Driver ----------
const jobs = [
  ['arena_alley_far.png', genAlleyFar],
  ['arena_alley_near.png', genAlleyNear],
  ['arena_alley_ground.png', genAlleyGround],
  ['arena_dojo_far.png', genDojoFar],
  ['arena_dojo_near.png', genDojoNear],
  ['arena_dojo_ground.png', genDojoGround],
  ['arena_rooftop_far.png', genRooftopFar],
  ['arena_rooftop_near.png', genRooftopNear],
  ['arena_rooftop_ground.png', genRooftopGround],
]

for (const [name, fn] of jobs) {
  const png = fn()
  const buf = PNG.sync.write(png, { colorType: 6 })
  const out = resolve(ASSETS_DIR, name)
  writeFileSync(out, buf)
  const kb = (buf.length / 1024).toFixed(1)
  console.log(`[gen_backgrounds] ${name} — ${png.width}x${png.height} (${kb} KB)`)
}
