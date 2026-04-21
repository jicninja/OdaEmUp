/**
 * gen_ui.js — OdaEmUp M4 T4.4
 *
 * Generates 2 pixel-art HD UI PNGs deterministically:
 *   - assets/hud_heart.png  (28x28, RGBA, red-pink heart, dark outline, highlight)
 *   - assets/arrow_next.png (64x64, RGBA, yellow arrow right, dark outline)
 *
 * Usage:
 *   node scripts/gen_ui.js
 *
 * No RNG, no anti-aliasing. Pure pixel placement.
 */

import { PNG } from 'pngjs';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = resolve(__dirname, '..', 'assets');

// ---------- color helpers ----------

/** RGBA color as [r, g, b, a]. */
const rgba = (r, g, b, a = 255) => [r, g, b, a];

/** Parse #rrggbb into [r, g, b, 255]. */
function hex(h) {
  const s = h.replace('#', '');
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
    255,
  ];
}

const TRANSPARENT = rgba(0, 0, 0, 0);

// Heart palette
const HEART_BASE = hex('#ff4b6e'); // rojo-rosa principal
const HEART_SHADE = hex('#c02a4c'); // sombra interna
const HEART_DARK = hex('#5a0e22'); // outline oscuro
const HEART_HIGHLIGHT = hex('#ffd1dc'); // highlight arriba-izquierda

// Arrow palette
const ARROW_BASE = hex('#ffe800'); // amarillo principal
const ARROW_SHADE = hex('#bfa700'); // sombra interna inferior
const ARROW_HIGHLIGHT = hex('#fff79a'); // highlight superior
const ARROW_DARK = hex('#3a2e00'); // outline oscuro

// ---------- PNG canvas ----------

function makeCanvas(width, height) {
  const png = new PNG({ width, height, colorType: 6 }); // colorType 6 = RGBA
  // initialize transparent
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 0;
    png.data[i + 1] = 0;
    png.data[i + 2] = 0;
    png.data[i + 3] = 0;
  }
  return png;
}

function setPixel(png, x, y, color) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const idx = (y * png.width + x) * 4;
  png.data[idx] = color[0];
  png.data[idx + 1] = color[1];
  png.data[idx + 2] = color[2];
  png.data[idx + 3] = color[3];
}

function getPixel(png, x, y) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return TRANSPARENT;
  const idx = (y * png.width + x) * 4;
  return [
    png.data[idx],
    png.data[idx + 1],
    png.data[idx + 2],
    png.data[idx + 3],
  ];
}

function savePng(png, filePath) {
  const buffer = PNG.sync.write(png);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, buffer);
}

// ---------- shape rendering ----------

/**
 * Fill the canvas from a string map. `.` = skip (transparent/no change),
 * and any other char maps through `palette`.
 * Each row of the map is one pixel row.
 */
function paintMap(png, map, palette, offsetX = 0, offsetY = 0) {
  const rows = map.split('\n').filter((r) => r.length > 0);
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      setPixel(png, x + offsetX, y + offsetY, color);
    }
  }
}

/**
 * Bake a 1px dark outline on any non-transparent pixel that has a
 * transparent neighbor (4-connectivity). Colors the neighbor with `outline`.
 * Operates on a copy-snapshot so outline does not cascade.
 */
function bakeOutline(png, outline) {
  const w = png.width;
  const h = png.height;
  const snapshot = Buffer.from(png.data);
  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return snapshot[(y * w + x) * 4 + 3] > 0;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (snapshot[idx + 3] > 0) continue; // already filled
      if (
        isOpaque(x - 1, y) ||
        isOpaque(x + 1, y) ||
        isOpaque(x, y - 1) ||
        isOpaque(x, y + 1)
      ) {
        setPixel(png, x, y, outline);
      }
    }
  }
}

// ---------- hud_heart.png (28x28) ----------

/**
 * Heart shape hand-plotted on a 28x28 grid. Symmetric around x=13.5.
 * Legend:
 *   B = base red-pink (#ff4b6e)
 *   S = shade        (#c02a4c)
 *   H = highlight    (#ffd1dc)
 *   . = transparent
 *
 * Outline is baked programmatically after painting body (1px dark).
 */
function buildHeart() {
  const W = 28;
  const H = 28;
  const png = makeCanvas(W, H);

  // 28 rows x 28 cols. Classic pixel heart with 2 lobes and a point.
  const map = [
    '............................', // 0
    '....BBBBBB......BBBBBB......', // 1
    '..BBBBBBBBBB..BBBBBBBBBB....', // 2
    '.BBHHHBBBBBBBBBBBBBBBBBB....', // 3
    'BBHHHHBBBBBBBBBBBBBBBBBBB...', // 4
    'BBHHHHBBBBBBBBBBBBBBBBBBBB..', // 5
    'BBHHHBBBBBBBBBBBBBBBBBBBBB..', // 6
    'BBHHBBBBBBBBBBBBBBBBBBBBBB..', // 7
    'BBBBBBBBBBBBBBBBBBBBBBBBBB..', // 8
    'BBBBBBBBBBBBBBBBBBBBBBBBBB..', // 9
    'BBBBBBBBBBBBBBBBBBBBBBBBBB..', // 10
    '.BBBBBBBBBBBBBBBBBBBBBBBB...', // 11
    '.BBBBBBBBBBBBBBBBBBBBBBBB...', // 12
    '..BBBBBBBBBBBBBBBBBBBBBB....', // 13
    '..BBBBBBBBBBBBBBBBBBBBBB....', // 14
    '...BBBBBBBBBBBBBBBBBBBB.....', // 15
    '....BBBBBBBBBBBBBBBBBB......', // 16
    '.....BBBBBBBBBBBBBBBB.......', // 17
    '......BBBBBBBBBBBBBB........', // 18
    '.......BBBBBBBBBBBB.........', // 19
    '........BBBBBBBBBB..........', // 20
    '.........BBBBBBBB...........', // 21
    '..........BBBBBB............', // 22
    '...........BBBB.............', // 23
    '............BB..............', // 24
    '............................', // 25
    '............................', // 26
    '............................', // 27
  ].join('\n');

  paintMap(png, map, {
    B: HEART_BASE,
    H: HEART_HIGHLIGHT,
  });

  // Internal shading: darken the lower-right interior to hint volume.
  // Paint a subtle shade crescent.
  const shadeMap = [
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '........................S...',
    '.......................SS...',
    '......................SSS..',
    '.....................SSSS..',
    '....................SSSSS..',
    '...................SSSSSS..',
    '..................SSSSSS...',
    '.................SSSSSS....',
    '................SSSSSS.....',
    '...............SSSSSS......',
    '..............SSSSSS.......',
    '.............SSSSS.........',
    '............SSSSS..........',
    '...........SSSS............',
    '..........SSSS.............',
    '.........SSS...............',
    '........SS.................',
    '.......S...................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ].join('\n');

  // Only apply shade over existing base pixels (don't overwrite highlight).
  const rows = shadeMap.split('\n');
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] !== 'S') continue;
      const cur = getPixel(png, x, y);
      // Only shade where current pixel is HEART_BASE
      if (
        cur[0] === HEART_BASE[0] &&
        cur[1] === HEART_BASE[1] &&
        cur[2] === HEART_BASE[2]
      ) {
        setPixel(png, x, y, HEART_SHADE);
      }
    }
  }

  // Bake 1px dark outline around the heart.
  bakeOutline(png, HEART_DARK);

  return png;
}

// ---------- arrow_next.png (64x64) ----------

/**
 * Right-pointing arrow: rectangular body + triangular head.
 * Dimensions target 64x64 canvas, centered.
 *
 * Layout target (approx, dark outline baked after):
 *   - body: rectangle from x=8..38, y=24..40 (30 wide, 16 tall)
 *   - head: triangle from x=38..56, vertical centered on y=32, half-height 14
 *
 * That gives a total arrow bbox x=8..56 (48 wide), y=18..46 (28 tall).
 */
function buildArrow() {
  const W = 64;
  const H = 64;
  const png = makeCanvas(W, H);

  // Body rectangle (filled base color)
  const bodyX0 = 8;
  const bodyX1 = 38; // exclusive right edge of rectangle; triangle starts at 38
  const bodyY0 = 24;
  const bodyY1 = 40; // exclusive

  for (let y = bodyY0; y < bodyY1; y++) {
    for (let x = bodyX0; x < bodyX1; x++) {
      setPixel(png, x, y, ARROW_BASE);
    }
  }

  // Triangle head
  // Tip at x = 56, y = 32
  // Half-height grows from 0 at tip to 14 at base (x=38)
  const headX0 = 38;
  const headTipX = 56;
  const headCenterY = 32;
  const headMaxHalf = 14; // so triangle base spans y=18..46
  const headSpan = headTipX - headX0; // 18

  for (let x = headX0; x <= headTipX; x++) {
    const t = (headTipX - x) / headSpan; // 1 at base, 0 at tip
    const half = Math.round(headMaxHalf * t);
    for (let dy = -half; dy <= half; dy++) {
      setPixel(png, x, headCenterY + dy, ARROW_BASE);
    }
  }

  // Highlight strip along the top edge of the body + top of head
  // Body top row: y = bodyY0 (24)
  for (let x = bodyX0; x < bodyX1; x++) {
    setPixel(png, x, bodyY0, ARROW_HIGHLIGHT);
  }
  // Top diagonal of head: follow the upper edge of the triangle
  for (let x = headX0; x <= headTipX; x++) {
    const t = (headTipX - x) / headSpan;
    const half = Math.round(headMaxHalf * t);
    const topY = headCenterY - half;
    // Paint highlight only where the triangle surface exists (half > 0 or at tip)
    setPixel(png, x, topY, ARROW_HIGHLIGHT);
  }

  // Shade strip along the bottom edge of the body + bottom of head
  for (let x = bodyX0; x < bodyX1; x++) {
    setPixel(png, x, bodyY1 - 1, ARROW_SHADE);
  }
  for (let x = headX0; x <= headTipX; x++) {
    const t = (headTipX - x) / headSpan;
    const half = Math.round(headMaxHalf * t);
    const botY = headCenterY + half;
    setPixel(png, x, botY, ARROW_SHADE);
  }

  // Bake 1px dark outline.
  bakeOutline(png, ARROW_DARK);

  return png;
}

// ---------- main ----------

function main() {
  if (!existsSync(ASSETS_DIR)) {
    mkdirSync(ASSETS_DIR, { recursive: true });
  }

  const heart = buildHeart();
  const heartPath = resolve(ASSETS_DIR, 'hud_heart.png');
  savePng(heart, heartPath);
  console.log(`wrote ${heartPath} (${heart.width}x${heart.height})`);

  const arrow = buildArrow();
  const arrowPath = resolve(ASSETS_DIR, 'arrow_next.png');
  savePng(arrow, arrowPath);
  console.log(`wrote ${arrowPath} (${arrow.width}x${arrow.height})`);
}

main();
