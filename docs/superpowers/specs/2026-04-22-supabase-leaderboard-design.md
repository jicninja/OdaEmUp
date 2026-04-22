# Supabase Leaderboard — Design

**Date:** 2026-04-22
**Status:** Approved (awaiting implementation plan)
**Scope:** Add a public, no-auth leaderboard to OdaEmUp backed by Supabase.

## Goal

When the player dies, submit their run (`kills`, `wave`, `name`) to a shared leaderboard and display the top 10. Ask for the name only the first time; reuse it afterwards via `localStorage`.

## Non-goals (YAGNI)

- Authentication / accounts
- Pagination or scroll inside the leaderboard
- Entry deletion or moderation tooling
- Client-side rate limiting
- Realtime updates
- Filters by date / session / difficulty

## Data model

Supabase table `leaderboard`:

| column      | type         | notes                                 |
|-------------|--------------|---------------------------------------|
| id          | uuid PK      | default `gen_random_uuid()`           |
| name        | text         | 1–12 chars, uppercase `A-Z 0-9 space -` |
| kills       | int          | >= 0                                  |
| wave        | int          | >= 1                                  |
| created_at  | timestamptz  | default `now()`                       |

RLS enabled. Two policies for role `anon`:

- `select`: `using (true)` — anyone can read.
- `insert`: `with check (char_length(name) between 1 and 12 and kills >= 0 and wave >= 1)` — anyone can insert a well-formed row.

SQL will be delivered in the implementation plan as a script to paste into Supabase's SQL editor.

## Ranking

Order by `kills desc, wave desc, created_at asc`. Top 10 only.

## Configuration

`src/config/supabase.js` exports `SUPABASE_URL` and `SUPABASE_ANON_KEY` as hardcoded constants. User confirmed hardcoding is acceptable (anon key is public by design).

## Client module: `src/systems/Leaderboard.js`

Stateless functional module. No class.

- `fetchTop(limit = 10) -> Promise<Array<{name, kills, wave, created_at}> | null>`
  - GET `${URL}/rest/v1/leaderboard?select=name,kills,wave,created_at&order=kills.desc,wave.desc,created_at.asc&limit=${limit}`
  - Headers: `apikey`, `Authorization: Bearer <anon>`.
  - 6 s timeout via `AbortController`.
  - Returns array on success, `null` on any failure (network, non-2xx, parse).

- `submitScore({ name, kills, wave }) -> Promise<boolean>`
  - POST `${URL}/rest/v1/leaderboard` with JSON body as a **single object** `{ name, kills, wave }` (not an array).
  - Headers as above plus `Content-Type: application/json`, `Prefer: return=minimal`.
  - Client sanitization: uppercase, strip invalid chars, clamp to 12, fallback to `ANON` if empty. `ANON` fits the `1..12` length constraint and matches the allowed charset.
  - Returns `true` on 2xx, `false` otherwise.

- `getStoredName() -> string | null` — reads `localStorage.getItem('odaemup:playerName')`.
- `setStoredName(name) -> void` — writes same key.

All errors are caught and `console.warn`'d. Networking never throws out of this module.

## Name input UI: `src/ui/NameInput.js`

Phaser DOM overlay positioned over the Game Over center column.

- HTML: a `<div>` with a label, an `<input maxlength="12">`, and an `OK` button.
- Styling: black semi-transparent background, white border, monospace, consistent with existing HUD.
- `input` event handler sanitizes live: `value.toUpperCase().replace(/[^A-Z0-9 \-]/g, '').slice(0, 12)`.
- Enter / OK-click confirms (fires `onConfirm(name)`), Escape fires `onConfirm('ANON')`.
- **Key-capture mechanism (explicit):** on `show()` the overlay sets `scene.input.keyboard.enabled = false` so Phaser listeners (R, T on GameOver; L on Title) do not fire while the input is mounted. On `destroy()` it restores `scene.input.keyboard.enabled = true`. Enter/Escape are handled via DOM `keydown` listeners on the input element itself, independent of Phaser.
- Auto-focuses its `<input>` on mount.
- Exposes `show()`, `destroy()`.

## GameOverScene integration

On `create()` after stats are rendered:

1. Draw a placeholder leaderboard panel on the right half (title `LEADERBOARD`, 10 rows rendered as `##  —            ——   W——` dashes so the initial layout matches the loaded layout exactly).
2. Fire `fetchTop()` immediately. Its result is written only to a local `latestTop` variable; the panel is NOT repainted from this call if a submit has already completed in the meantime (see flag below).
3. If `getStoredName()` returns a value → call `submitScore` directly with it.
4. Else → mount `NameInput`; on confirm, `setStoredName(name)` and `submitScore`.
5. After submit resolves, always run a fresh `fetchTop()` and redraw the panel from its result. This is authoritative and supersedes the step-2 result.
6. On any failure show `— could not load —` (fetch) or `— offline —` (submit) in the panel footer. Never block navigation.

**Race rule:** a boolean `_submitDone` starts `false`. Step 2's fetch, on resolve, paints only if `_submitDone === false`. Step 5's fetch sets `_submitDone = true` before painting and always paints its own result. This guarantees the final visible panel reflects the state after the user's own submit, regardless of which fetch finishes first.

**Highlight rule:** after step 5's fetch, highlight at most ONE row — the most recent row (largest `created_at`) whose `name`, `kills`, and `wave` all match the submitted values. If no row matches, highlight nothing (acceptable fallback if brief replication lag hides the freshly inserted row from the immediately-following `fetchTop()`). `created_at` stays in the `select=` list specifically to support this tiebreaker.

Guard `_submitted` flag prevents double submits if the scene is re-entered or `create()` runs twice.

## TitleScene integration

- Add a subtle hint text below `PRESS SPACE TO START`: `PRESS L FOR LEADERBOARD`.
- Pressing `L` opens a modal overlay using the same render function as Game Over's panel; Escape closes.
- The overlay darkens the background and disables Space/Enter start until closed.
- **Hotkey behavior while overlay is open:** `L` is a no-op (does not toggle, does not reopen); only `Escape` closes. Space/Enter are ignored. Once closed, `L` can reopen it.

## Layout

Game Over panel:
- Position: right side, `x=960, y=530`, width 520, height 260.
- 10 rows at 22 px row-height → 220 px, fits cleanly without overflow.
- Row format: `##  NAME            K###  W##` in monospace 18 px.

Title overlay:
- Centered 720×420 panel, semi-transparent black, white border.
- Same 10-row format, plus close hint: `ESC to close`.

## Error handling summary

| Failure                         | Behavior                                                  |
|---------------------------------|-----------------------------------------------------------|
| Fetch timeout / non-2xx         | Panel shows `— could not load —`, no crash                |
| Submit timeout / non-2xx        | Panel footer shows `— offline —`, score kept in memory   |
| Empty name after sanitization   | Submits as `ANON`                                         |
| Double submit                   | `_submitted` flag short-circuits second call              |
| Supabase env unreachable        | Same as fetch timeout; game otherwise fully playable      |

## Files touched

**New:**
- `src/config/supabase.js`
- `src/systems/Leaderboard.js`
- `src/ui/NameInput.js`
- `src/ui/LeaderboardPanel.js` (render function used by both scenes)

**Modified:**
- `src/scenes/GameOverScene.js` — integrate fetch + submit + panel + NameInput
- `src/scenes/TitleScene.js` — `L` hotkey + overlay

No changes to `GameScene`, combat, or wave systems.

## Out of scope / future work

- Server-side score validation (e.g., Edge Function verifying plausible kill-per-second rates)
- Profile avatars / flags
- Multiple leaderboards (daily / all-time)
- Social sharing of a run
