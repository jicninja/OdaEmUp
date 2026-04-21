import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const __filename = fileURLToPath(import.meta.url)
const ROOT = path.resolve(path.dirname(__filename), '..')
const ASSETS = path.join(ROOT, 'assets')

const SHEETS = ['player_idle', 'player_walk', 'player_attack']
const INTENSITY = 2.2
const BLUR_RADIUS = 1

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function readPng(p) {
  const buf = fs.readFileSync(p)
  return PNG.sync.read(buf)
}

function buildHeightMap(src) {
  const { width, height, data } = src
  const h = new Float32Array(width * height)
  const mask = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const a = data[i + 3]
      if (a === 0) {
        h[y * width + x] = 0
        mask[y * width + x] = 0
      } else {
        h[y * width + x] = luminance(data[i], data[i + 1], data[i + 2]) / 255
        mask[y * width + x] = 1
      }
    }
  }
  return { h, mask, width, height }
}

function blur(h, mask, width, height, radius) {
  if (radius <= 0) return h
  const out = new Float32Array(h.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      if (!mask[idx]) {
        out[idx] = 0
        continue
      }
      let sum = 0
      let count = 0
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
          const nIdx = ny * width + nx
          if (!mask[nIdx]) continue
          sum += h[nIdx]
          count++
        }
      }
      out[idx] = count > 0 ? sum / count : h[idx]
    }
  }
  return out
}

function sobelNormal(h, mask, width, height, intensity) {
  const out = Buffer.alloc(width * height * 3)
  const sample = (x, y, cx, cy) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return h[cy * width + cx]
    const idx = y * width + x
    if (!mask[idx]) return h[cy * width + cx]
    return h[idx]
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oi = idx * 3
      if (!mask[idx]) {
        // Flat "out of screen" normal for transparent regions.
        out[oi] = 128
        out[oi + 1] = 128
        out[oi + 2] = 255
        continue
      }
      const tl = sample(x - 1, y - 1, x, y)
      const t = sample(x, y - 1, x, y)
      const tr = sample(x + 1, y - 1, x, y)
      const l = sample(x - 1, y, x, y)
      const r = sample(x + 1, y, x, y)
      const bl = sample(x - 1, y + 1, x, y)
      const b = sample(x, y + 1, x, y)
      const br = sample(x + 1, y + 1, x, y)
      const gx = tl + 2 * l + bl - tr - 2 * r - br
      const gy = tl + 2 * t + tr - bl - 2 * b - br
      let nx = gx * intensity
      let ny = gy * intensity
      let nz = 1
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      nx /= len
      ny /= len
      nz /= len
      out[oi] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)))
      out[oi + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)))
      out[oi + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)))
    }
  }
  return out
}

function writeRgbPng(destPath, width, height, rgbBuffer) {
  const png = new PNG({ width, height, colorType: 2, inputColorType: 2, bitDepth: 8 })
  png.data = rgbBuffer
  fs.writeFileSync(destPath, PNG.sync.write(png, { colorType: 2, inputColorType: 2 }))
}

function processSheet(name) {
  const srcPath = path.join(ASSETS, `${name}.png`)
  const dstPath = path.join(ASSETS, `${name}_n.png`)
  if (!fs.existsSync(srcPath)) {
    console.warn(`[gen_normal_maps] skip ${name}: source ${srcPath} missing`)
    return
  }
  const src = readPng(srcPath)
  const { h, mask, width, height } = buildHeightMap(src)
  const blurred = blur(h, mask, width, height, BLUR_RADIUS)
  const rgb = sobelNormal(blurred, mask, width, height, INTENSITY)
  writeRgbPng(dstPath, width, height, rgb)
  const sizeKb = (fs.statSync(dstPath).size / 1024).toFixed(1)
  console.log(`[gen_normal_maps] ${name}_n.png -> ${width}x${height} (${sizeKb} KB)`)
}

SHEETS.forEach(processSheet)
