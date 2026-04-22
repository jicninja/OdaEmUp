#!/usr/bin/env node
/**
 * inspect_frames.js — per-frame bounding box report for player spritesheets.
 *
 * Prints, for each frame of each sheet, the pixel bbox of non-transparent
 * pixels plus the offsets from the 256×256 cell edges. The user wants each
 * frame "bottom-right anchored" (0 px of padding at bottom and right).
 *
 *   bottomPad = 255 - bboxMaxY   (rows of transparent padding under feet)
 *   rightPad  = 255 - bboxMaxX   (cols of transparent padding to the right)
 *   leftPad   = bboxMinX
 *   topPad    = bboxMinY
 *
 * Usage: node scripts/inspect_frames.js
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ASSETS = path.resolve(__dirname, '..', 'assets')

const SHEETS = ['player_idle', 'player_walk', 'player_attack', 'player_death']
const TILE = 256

for (const name of SHEETS) {
  const src = path.join(ASSETS, `${name}.png`)
  if (!fs.existsSync(src)) {
    console.log(`${name}: MISSING`)
    continue
  }
  const png = PNG.sync.read(fs.readFileSync(src))
  const frames = Math.floor(png.width / TILE)
  const rows = Math.floor(png.height / TILE)
  console.log(
    `\n=== ${name}  (${png.width}×${png.height}, ${frames} cols × ${rows} rows, tile ${TILE}) ===`,
  )
  console.log(
    `frame  topPad  botPad  leftPad  rightPad  bbox (minX,minY,maxX,maxY)`,
  )
  const bottoms = []
  const rights = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < frames; c++) {
      const x0 = c * TILE
      const y0 = r * TILE
      let minX = TILE,
        minY = TILE,
        maxX = -1,
        maxY = -1
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const i = ((y0 + y) * png.width + (x0 + x)) * 4
          const a = png.data[i + 3]
          if (a > 8) {
            if (x < minX) minX = x
            if (y < minY) minY = y
            if (x > maxX) maxX = x
            if (y > maxY) maxY = y
          }
        }
      }
      const idx = r * frames + c
      if (maxX < 0) {
        console.log(`${String(idx).padStart(4)}   EMPTY`)
        continue
      }
      const topPad = minY
      const botPad = TILE - 1 - maxY
      const leftPad = minX
      const rightPad = TILE - 1 - maxX
      bottoms.push(botPad)
      rights.push(rightPad)
      console.log(
        `${String(idx).padStart(4)}   ${String(topPad).padStart(4)}    ${String(botPad).padStart(4)}    ${String(leftPad).padStart(6)}   ${String(rightPad).padStart(6)}    (${minX},${minY},${maxX},${maxY})`,
      )
    }
  }
  if (bottoms.length) {
    const sum = (arr) => arr.reduce((a, b) => a + b, 0)
    const min = Math.min(...bottoms)
    const max = Math.max(...bottoms)
    const avg = (sum(bottoms) / bottoms.length).toFixed(1)
    console.log(`  botPad  min=${min} max=${max} avg=${avg}  (variance = ${max - min})`)
    const rmin = Math.min(...rights)
    const rmax = Math.max(...rights)
    const ravg = (sum(rights) / rights.length).toFixed(1)
    console.log(`  rightPad min=${rmin} max=${rmax} avg=${ravg}  (variance = ${rmax - rmin})`)
  }
}
