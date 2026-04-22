# Supabase Leaderboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a public, no-auth Supabase-backed leaderboard that records `{name, kills, wave}` on death and displays the top 10 on both Game Over and the Title screen.

**Architecture:** A stateless `Leaderboard` system wraps Supabase's REST endpoints via raw `fetch()`. A DOM overlay (`NameInput`) captures the player's name once (persisted in `localStorage`), and a shared render function (`LeaderboardPanel`) paints the top 10 in both `GameOverScene` and a new Title overlay.

**Tech Stack:** Phaser 3, Vite, vanilla JS (ES modules), Supabase REST API (no SDK), DOM overlays via `scene.add.dom(...)`.

**Spec:** `docs/superpowers/specs/2026-04-22-supabase-leaderboard-design.md`

---

## Testing Note

This project has **no test runner configured** (no Jest/Vitest in `package.json`). "Verify" steps in this plan use:

1. `npm run lint` — ESLint clean
2. Browser smoke test via `npm run dev` — described per task
3. Supabase dashboard — visually confirm rows are inserted

Writing a test harness is explicitly out of scope; it would be larger than the feature itself and was not approved. If a future task adds one, prior tasks can gain proper tests retroactively.

---

## File Structure

**New files:**
- `src/config/supabase.js` — hardcoded `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- `src/systems/Leaderboard.js` — `fetchTop`, `submitScore`, `getStoredName`, `setStoredName`.
- `src/ui/NameInput.js` — DOM overlay for name capture with key-capture lifecycle.
- `src/ui/LeaderboardPanel.js` — shared renderer used by both scenes.
- `docs/superpowers/supabase-leaderboard-schema.sql` — schema + RLS policies, paste into Supabase SQL editor.

**Modified files:**
- `src/scenes/GameOverScene.js` — integrate fetch + submit + panel + NameInput.
- `src/scenes/TitleScene.js` — `L` hotkey + leaderboard overlay.

No changes to `GameScene`, combat, or wave systems.

---

## Task 1: Supabase SQL schema script

**Files:**
- Create: `docs/superpowers/supabase-leaderboard-schema.sql`

- [ ] **Step 1: Write the SQL script**

Create `docs/superpowers/supabase-leaderboard-schema.sql` with:

```sql
-- OdaEmUp leaderboard schema.
-- Run in Supabase SQL editor once per project.

create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kills int not null,
  wave int not null,
  created_at timestamptz not null default now()
);

create index if not exists leaderboard_rank_idx
  on public.leaderboard (kills desc, wave desc, created_at asc);

alter table public.leaderboard enable row level security;

-- Public read.
drop policy if exists "leaderboard_anon_select" on public.leaderboard;
create policy "leaderboard_anon_select"
  on public.leaderboard
  for select
  to anon
  using (true);

-- Public insert with shape validation.
drop policy if exists "leaderboard_anon_insert" on public.leaderboard;
create policy "leaderboard_anon_insert"
  on public.leaderboard
  for insert
  to anon
  with check (
    char_length(name) between 1 and 12
    and kills >= 0
    and wave >= 1
  );
```

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/supabase-leaderboard-schema.sql
git commit -m "docs(leaderboard): add supabase schema + RLS policies"
```

- [ ] **Step 3: Human action (outside the agent)**

User pastes the script into the Supabase SQL editor, runs it once, and confirms the `leaderboard` table appears with RLS enabled. This step is **not** automatable by the agent.

---

## Task 2: Supabase config module

**Files:**
- Create: `src/config/supabase.js`

- [ ] **Step 1: Write the config module**

Create `src/config/supabase.js`:

```javascript
// Supabase credentials. The anon key is safe to commit — it is public by
// design and all write access is gated by row-level-security policies
// defined in docs/superpowers/supabase-leaderboard-schema.sql.
//
// Replace the placeholder values with those from your Supabase project
// (Project Settings → API).

export const SUPABASE_URL = 'https://YOUR-PROJECT-REF.supabase.co'
export const SUPABASE_ANON_KEY = 'YOUR-ANON-KEY'
```

- [ ] **Step 2: Verify**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/config/supabase.js
git commit -m "feat(leaderboard): add supabase config module"
```

- [ ] **Step 4: Human action**

User edits `src/config/supabase.js` and fills in the real URL and anon key before running the game. This is **not** automatable by the agent.

---

## Task 3: Leaderboard system module

**Files:**
- Create: `src/systems/Leaderboard.js`

- [ ] **Step 1: Write the module**

Create `src/systems/Leaderboard.js`:

```javascript
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/supabase.js'

const TABLE = 'leaderboard'
const STORAGE_KEY = 'odaemup:playerName'
const REQUEST_TIMEOUT_MS = 6000
const NAME_MAX = 12
const NAME_CHAR_RE = /[^A-Z0-9 \-]/g

function baseHeaders() {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  }
}

function withTimeout(ms) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  return { signal: ctrl.signal, cancel: () => clearTimeout(t) }
}

export function sanitizeName(raw) {
  const cleaned = String(raw ?? '')
    .toUpperCase()
    .replace(NAME_CHAR_RE, '')
    .trim()
    .slice(0, NAME_MAX)
  return cleaned.length > 0 ? cleaned : 'ANON'
}

export async function fetchTop(limit = 10) {
  const url =
    `${SUPABASE_URL}/rest/v1/${TABLE}` +
    `?select=name,kills,wave,created_at` +
    `&order=kills.desc,wave.desc,created_at.asc` +
    `&limit=${limit}`
  const { signal, cancel } = withTimeout(REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url, { headers: baseHeaders(), signal })
    if (!res.ok) {
      console.warn('[Leaderboard] fetchTop non-2xx', res.status)
      return null
    }
    return await res.json()
  } catch (err) {
    console.warn('[Leaderboard] fetchTop failed', err)
    return null
  } finally {
    cancel()
  }
}

export async function submitScore({ name, kills, wave }) {
  const body = {
    name: sanitizeName(name),
    kills: Math.max(0, Math.floor(Number(kills) || 0)),
    wave: Math.max(1, Math.floor(Number(wave) || 1)),
  }
  const { signal, cancel } = withTimeout(REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}`, {
      method: 'POST',
      headers: {
        ...baseHeaders(),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok) {
      console.warn('[Leaderboard] submitScore non-2xx', res.status)
      return false
    }
    return true
  } catch (err) {
    console.warn('[Leaderboard] submitScore failed', err)
    return false
  } finally {
    cancel()
  }
}

export function getStoredName() {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    return v && v.length > 0 ? v : null
  } catch {
    return null
  }
}

export function setStoredName(name) {
  try {
    window.localStorage.setItem(STORAGE_KEY, sanitizeName(name))
  } catch {
    // ignore (private mode, disabled storage, etc.)
  }
}
```

- [ ] **Step 2: Verify lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Manual smoke test via DevTools**

Run `npm run dev`, open the game, open DevTools console, paste:

```javascript
const lb = await import('/src/systems/Leaderboard.js')
console.log(await lb.fetchTop(5))
console.log(await lb.submitScore({ name: 'TEST', kills: 1, wave: 1 }))
console.log(await lb.fetchTop(5))
```

Expected: first call returns `[]` (or existing rows), submit returns `true`, second call returns the inserted row. If Supabase creds are placeholders, both network calls return `null` / `false` — that's the offline behavior and is also acceptable for this step; the point is no exceptions leak out. Confirm the row appears in the Supabase dashboard when creds are real.

- [ ] **Step 4: Commit**

```bash
git add src/systems/Leaderboard.js
git commit -m "feat(leaderboard): add fetch/submit client module"
```

---

## Task 4: Leaderboard panel renderer

**Files:**
- Create: `src/ui/LeaderboardPanel.js`

- [ ] **Step 1: Write the renderer**

Create `src/ui/LeaderboardPanel.js`:

```javascript
import Phaser from 'phaser'

const ROWS = 10
const ROW_H = 22
const FONT = { fontFamily: 'monospace', fontSize: '18px', color: '#ffffff' }
const TITLE_FONT = {
  fontFamily: 'monospace',
  fontSize: '22px',
  fontStyle: 'bold',
  color: '#ffe800',
}
const FOOTER_FONT = {
  fontFamily: 'monospace',
  fontSize: '14px',
  color: '#888888',
}

function formatRow(rank, entry) {
  const r = String(rank).padStart(2, ' ')
  if (!entry) {
    return `${r}  —             ——   W——`
  }
  const name = String(entry.name ?? '').padEnd(12, ' ').slice(0, 12)
  const kills = String(entry.kills ?? 0).padStart(4, ' ')
  const wave = String(entry.wave ?? 0).padStart(2, ' ')
  return `${r}  ${name}  ${kills}  W${wave}`
}

function isHighlight(entry, highlightKey) {
  if (!entry || !highlightKey) return false
  return (
    entry.name === highlightKey.name &&
    entry.kills === highlightKey.kills &&
    entry.wave === highlightKey.wave &&
    entry.created_at === highlightKey.created_at
  )
}

/**
 * Pick the row to highlight: the most recent entry whose name/kills/wave
 * match the submitted values. Returns the `created_at` key used for
 * exact-match highlighting in the renderer, or null if none match.
 */
export function pickHighlightKey(entries, submitted) {
  if (!entries || !submitted) return null
  let best = null
  for (const e of entries) {
    if (
      e.name === submitted.name &&
      e.kills === submitted.kills &&
      e.wave === submitted.wave
    ) {
      if (!best || e.created_at > best.created_at) best = e
    }
  }
  return best
    ? { name: best.name, kills: best.kills, wave: best.wave, created_at: best.created_at }
    : null
}

/**
 * Render a 10-row leaderboard into a Phaser container. Returns the
 * container; caller is responsible for positioning and destroying it.
 *
 * @param {Phaser.Scene} scene
 * @param {object} opts
 * @param {number} opts.x
 * @param {number} opts.y
 * @param {Array|null} opts.entries   null → loading, [] → empty, Array → rows
 * @param {string|null} opts.footer   e.g. '— offline —' or null
 * @param {object|null} opts.highlightKey  {name, kills, wave, created_at} | null
 */
export function renderLeaderboardPanel(scene, opts) {
  const { x, y, entries, footer = null, highlightKey = null } = opts
  const container = scene.add.container(x, y)

  container.add(scene.add.text(0, 0, 'LEADERBOARD', TITLE_FONT).setOrigin(0, 0))

  const listTop = 34
  for (let i = 0; i < ROWS; i++) {
    const entry = entries && entries[i] ? entries[i] : null
    const isLoading = entries === null
    const text = isLoading
      ? formatRow(i + 1, null)
      : formatRow(i + 1, entry)
    const style = { ...FONT }
    if (isHighlight(entry, highlightKey)) {
      style.color = '#ffe800'
    }
    container.add(
      scene.add.text(0, listTop + i * ROW_H, text, style).setOrigin(0, 0),
    )
  }

  if (footer) {
    container.add(
      scene.add
        .text(0, listTop + ROWS * ROW_H + 4, footer, FOOTER_FONT)
        .setOrigin(0, 0),
    )
  } else if (entries === null) {
    container.add(
      scene.add
        .text(0, listTop + ROWS * ROW_H + 4, '— loading —', FOOTER_FONT)
        .setOrigin(0, 0),
    )
  }

  return container
}
```

- [ ] **Step 2: Verify lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/ui/LeaderboardPanel.js
git commit -m "feat(leaderboard): add shared panel renderer"
```

---

## Task 5: Name-input DOM overlay

**Files:**
- Create: `src/ui/NameInput.js`

- [ ] **Step 1: Write the overlay**

Create `src/ui/NameInput.js`:

```javascript
import Phaser from 'phaser'

const HTML = `
<div style="
  font-family: monospace;
  background: rgba(0,0,0,0.88);
  border: 2px solid #ffffff;
  padding: 18px 22px;
  color: #ffffff;
  width: 420px;
  box-sizing: border-box;
  text-align: center;
">
  <div style="font-size:16px; margin-bottom: 10px;">ENTER YOUR NAME</div>
  <input id="lb-name-input"
    type="text"
    maxlength="12"
    autocomplete="off"
    spellcheck="false"
    style="
      width: 100%;
      padding: 8px 10px;
      font-family: monospace;
      font-size: 22px;
      text-align: center;
      background: #000000;
      color: #ffe800;
      border: 1px solid #666;
      outline: none;
      text-transform: uppercase;
      letter-spacing: 2px;
    " />
  <div style="margin-top: 10px; font-size: 12px; color:#888;">
    A–Z 0–9 space - &middot; Enter to confirm &middot; Esc for ANON
  </div>
</div>
`

/**
 * DOM overlay that asks the player for their leaderboard name.
 * Disables Phaser keyboard input while mounted so scene hotkeys
 * (R / T / L) do not fire.
 */
export default class NameInput {
  constructor(scene, { x, y, onConfirm }) {
    this.scene = scene
    this.onConfirm = onConfirm
    this._confirmed = false
    this._prevKeyboardEnabled = scene.input.keyboard.enabled

    this.dom = scene.add.dom(x, y).createFromHTML(HTML)
    this.input = this.dom.getChildByID('lb-name-input')
    this.input.value = ''

    this._onInput = () => {
      this.input.value = this._sanitize(this.input.value)
    }
    this._onKeyDown = (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault()
        this._confirm(this.input.value)
      } else if (ev.key === 'Escape') {
        ev.preventDefault()
        this._confirm('ANON')
      }
      ev.stopPropagation()
    }
    this.input.addEventListener('input', this._onInput)
    this.input.addEventListener('keydown', this._onKeyDown)

    scene.input.keyboard.enabled = false
    // Defer focus to next tick so the DOM element is attached.
    setTimeout(() => {
      try {
        this.input.focus()
      } catch {
        // ignore
      }
    }, 0)
  }

  _sanitize(raw) {
    return String(raw)
      .toUpperCase()
      .replace(/[^A-Z0-9 \-]/g, '')
      .slice(0, 12)
  }

  _confirm(value) {
    if (this._confirmed) return
    this._confirmed = true
    const name = this._sanitize(value).trim() || 'ANON'
    const cb = this.onConfirm
    this.destroy()
    if (cb) cb(name)
  }

  destroy() {
    if (this.input) {
      this.input.removeEventListener('input', this._onInput)
      this.input.removeEventListener('keydown', this._onKeyDown)
    }
    if (this.dom) {
      this.dom.destroy()
      this.dom = null
    }
    if (this.scene && this.scene.input && this.scene.input.keyboard) {
      this.scene.input.keyboard.enabled = this._prevKeyboardEnabled
    }
  }
}
```

- [ ] **Step 2: Verify lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/ui/NameInput.js
git commit -m "feat(leaderboard): add name-input DOM overlay"
```

---

## Task 6: Integrate into GameOverScene

**Files:**
- Modify: `src/scenes/GameOverScene.js`

- [ ] **Step 1: Update GameOverScene**

Replace the full contents of `src/scenes/GameOverScene.js` with:

```javascript
import Phaser from 'phaser'
import {
  fetchTop,
  submitScore,
  getStoredName,
  setStoredName,
  sanitizeName,
} from '../systems/Leaderboard.js'
import {
  renderLeaderboardPanel,
  pickHighlightKey,
} from '../ui/LeaderboardPanel.js'
import NameInput from '../ui/NameInput.js'

const PANEL_X = 720
const PANEL_Y = 390

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' })
  }

  init(data) {
    this.runData = {
      wave: data?.wave ?? 1,
      kills: data?.kills ?? 0,
      reason: data?.reason ?? 'KO',
    }
    this._transitioned = false
    this._submitted = false
    this._submitDone = false
    this._panel = null
    this._nameInput = null
  }

  create() {
    const { wave, kills } = this.runData

    this.add.rectangle(640, 360, 1280, 720, 0x000000, 1.0)
    if (this.textures.exists('gameover_bg')) {
      const img = this.add.image(320, 200, 'gameover_bg').setOrigin(0.5)
      const tex = this.textures.get('gameover_bg').getSourceImage()
      const maxW = 560
      const maxH = 260
      const scale = Math.min(maxW / tex.width, maxH / tex.height, 1)
      img.setScale(scale)
    }

    this.cameras.main.fadeIn(500, 0, 0, 0)

    this.add
      .text(320, 370, `WAVE REACHED: ${wave}`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 410, `ENEMIES DEFEATED: ${kills}`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 540, 'Press R to retry', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.add
      .text(320, 575, 'Press T to return to title', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#aaaaaa',
      })
      .setOrigin(0.5)

    this._paintPanel({ entries: null, footer: null, highlightKey: null })

    // Background fetch — painted only if the submit has not already completed.
    fetchTop(10).then((entries) => {
      if (this._submitDone) return
      if (entries === null) {
        this._paintPanel({ entries: [], footer: '— could not load —', highlightKey: null })
      } else {
        this._paintPanel({ entries, footer: null, highlightKey: null })
      }
    })

    // Submit flow.
    const stored = getStoredName()
    if (stored) {
      this._submitFlow(stored)
    } else {
      this._nameInput = new NameInput(this, {
        x: 320,
        y: 470,
        onConfirm: (name) => {
          setStoredName(name)
          this._submitFlow(name)
        },
      })
    }

    const transitionTo = (target) => {
      if (this._transitioned) return
      this._transitioned = true
      this.cameras.main.fadeOut(400, 0, 0, 0)
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start(target)
      })
    }
    this.input.keyboard.on('keydown-R', () => transitionTo('GameScene'))
    this.input.keyboard.on('keydown-T', () => transitionTo('TitleScene'))

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._nameInput) {
        this._nameInput.destroy()
        this._nameInput = null
      }
    })
  }

  async _submitFlow(rawName) {
    if (this._submitted) return
    this._submitted = true
    const name = sanitizeName(rawName)
    const payload = { name, kills: this.runData.kills, wave: this.runData.wave }
    const ok = await submitScore(payload)
    this._submitDone = true

    if (!ok) {
      this._paintPanel({
        entries: [],
        footer: '— offline —',
        highlightKey: null,
      })
      return
    }

    const entries = await fetchTop(10)
    if (entries === null) {
      this._paintPanel({
        entries: [],
        footer: '— could not load —',
        highlightKey: null,
      })
      return
    }
    const highlightKey = pickHighlightKey(entries, payload)
    this._paintPanel({ entries, footer: null, highlightKey })
  }

  _paintPanel({ entries, footer, highlightKey }) {
    if (this._panel) {
      this._panel.destroy()
      this._panel = null
    }
    this._panel = renderLeaderboardPanel(this, {
      x: PANEL_X,
      y: PANEL_Y,
      entries,
      footer,
      highlightKey,
    })
  }
}
```

Notes on the diff vs. the previous scene:
- Stats and prompts moved from `x=640` to `x=320` to make room for the panel on the right at `x=720`.
- The `gameover_bg` image is now left-aligned (`x=320`) instead of centered.
- Existing R/T transition logic is preserved verbatim.

- [ ] **Step 2: Verify lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Manual smoke test**

Run `npm run dev`. Play or trigger Game Over (via the game's normal death flow or by editing a test value). Verify:

1. First run with a fresh browser profile: `NameInput` overlay appears centered on the left column. Typing lowercase letters auto-uppercases. Entering `@#$` does nothing. Enter submits.
2. After Enter, the panel on the right shows the top 10 with your row highlighted in yellow if it made the cut.
3. Press R → returns to game. Press T → returns to title.
4. Die again: no name prompt this time; submit happens immediately using the stored name.
5. Clear localStorage (`localStorage.removeItem('odaemup:playerName')`) and reload Game Over: prompt appears again.
6. Offline test: temporarily edit `SUPABASE_URL` to an invalid host, reload, die. Panel shows `— could not load —` / `— offline —`, R/T still work.

- [ ] **Step 4: Commit**

```bash
git add src/scenes/GameOverScene.js
git commit -m "feat(leaderboard): wire submit + panel into GameOverScene"
```

---

## Task 7: Integrate into TitleScene

**Files:**
- Modify: `src/scenes/TitleScene.js`

- [ ] **Step 1: Add leaderboard overlay**

Apply the following changes to `src/scenes/TitleScene.js`:

**(a)** Add imports at the top (after the existing `import Phaser from 'phaser'` line):

```javascript
import { fetchTop } from '../systems/Leaderboard.js'
import { renderLeaderboardPanel } from '../ui/LeaderboardPanel.js'
```

**(b)** In `create()`, immediately after the `prompt` tween block (the one that targets `prompt` with alpha), add a hint text:

```javascript
    this.add
      .text(cx, 550, 'PRESS L FOR LEADERBOARD', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#888888',
      })
      .setOrigin(0.5)
```

**(c)** Initialize overlay state at the top of `create()` (right after `this._started = false`):

```javascript
    this._leaderboardOpen = false
    this._leaderboardOverlay = null
    this._leaderboardPanel = null
```

**(d)** Register the `L` key handler and an `ESCAPE` handler near the other `this.input.keyboard.on(...)` calls at the bottom of `create()`:

```javascript
    this.input.keyboard.on('keydown-L', () => this._openLeaderboard())
    this.input.keyboard.on('keydown-ESC', () => this._closeLeaderboard())
```

**(e)** Guard the start handler so it no-ops while the overlay is open. Replace the first two lines of `_handleStart()`:

```javascript
  _handleStart() {
    if (this._started) return
    if (this._leaderboardOpen) return
    this._started = true
```

**(f)** Add these two methods to the class (before the closing `}` of the class):

```javascript
  _openLeaderboard() {
    if (this._leaderboardOpen || this._started) return
    this._leaderboardOpen = true

    const cx = 640
    const cy = 360
    const dim = this.add
      .rectangle(cx, cy, 1280, 720, 0x000000, 0.75)
      .setOrigin(0.5)
    const frame = this.add
      .rectangle(cx, cy, 720, 420, 0x000000, 1)
      .setStrokeStyle(2, 0xffffff)
      .setOrigin(0.5)
    const closeHint = this.add
      .text(cx, cy + 190, 'ESC to close', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#888888',
      })
      .setOrigin(0.5)

    this._leaderboardOverlay = this.add.container(0, 0, [dim, frame, closeHint])
    this._leaderboardPanel = renderLeaderboardPanel(this, {
      x: cx - 240,
      y: cy - 180,
      entries: null,
      footer: null,
      highlightKey: null,
    })

    fetchTop(10).then((entries) => {
      if (!this._leaderboardOpen) return
      if (this._leaderboardPanel) {
        this._leaderboardPanel.destroy()
        this._leaderboardPanel = null
      }
      if (entries === null) {
        this._leaderboardPanel = renderLeaderboardPanel(this, {
          x: cx - 240,
          y: cy - 180,
          entries: [],
          footer: '— could not load —',
          highlightKey: null,
        })
      } else {
        this._leaderboardPanel = renderLeaderboardPanel(this, {
          x: cx - 240,
          y: cy - 180,
          entries,
          footer: null,
          highlightKey: null,
        })
      }
    })
  }

  _closeLeaderboard() {
    if (!this._leaderboardOpen) return
    this._leaderboardOpen = false
    if (this._leaderboardOverlay) {
      this._leaderboardOverlay.destroy()
      this._leaderboardOverlay = null
    }
    if (this._leaderboardPanel) {
      this._leaderboardPanel.destroy()
      this._leaderboardPanel = null
    }
  }
```

**(g)** Clean up in the existing SHUTDOWN listener. Inside the `this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { ... })` block, add at the end:

```javascript
      this._closeLeaderboard()
```

- [ ] **Step 2: Verify lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Manual smoke test**

Run `npm run dev`. From the title screen:

1. Press `L` → modal overlay appears with `LEADERBOARD` title, 10-row list, and `ESC to close` hint.
2. Press `L` again while open → nothing happens (no toggle, no double overlay).
3. Press `Space` or `Enter` while open → game does not start.
4. Press `Esc` → overlay closes. `Space` / `Enter` now start the game as before.
5. Press `L` → reopens cleanly.

- [ ] **Step 4: Commit**

```bash
git add src/scenes/TitleScene.js
git commit -m "feat(leaderboard): add L-key leaderboard overlay on title"
```

---

## Task 8: Final end-to-end verification

**Files:** (no code changes)

- [ ] **Step 1: Full playthrough**

With real Supabase credentials in `src/config/supabase.js`:

1. Start fresh profile (clear localStorage).
2. Play a full run, die, enter name `TEST A-1`, confirm.
3. Confirm row appears in Supabase dashboard with exact values.
4. Confirm row appears highlighted in the on-screen panel.
5. Press T → Title. Press L → overlay shows the same top 10 including your entry.
6. Press Esc, then Space → new run, die again, confirm no name prompt, confirm new row is submitted.
7. Lint: `npm run lint` → clean.
8. Build: `npm run build` → clean.

- [ ] **Step 2: Regression check**

Confirm that features untouched by this work still behave correctly:

1. Menu BGM starts and stops at the right moments (verified by ear).
2. R and T on Game Over still transition as before.
3. Pause overlay, HUD, and combat flow unchanged.

No commit needed for this task — it is a gate, not a change.

---

## Summary of Commits

1. `docs(leaderboard): add supabase schema + RLS policies`
2. `feat(leaderboard): add supabase config module`
3. `feat(leaderboard): add fetch/submit client module`
4. `feat(leaderboard): add shared panel renderer`
5. `feat(leaderboard): add name-input DOM overlay`
6. `feat(leaderboard): wire submit + panel into GameOverScene`
7. `feat(leaderboard): add L-key leaderboard overlay on title`
