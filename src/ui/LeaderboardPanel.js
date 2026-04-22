const ROWS = 10
const ROW_H = 22
// Visual width of a rendered row at 18px monospace, including a bit of
// breathing room. Kept in one place so the NameInput can match it.
export const PANEL_WIDTH_PX = 300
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
    ? {
        name: best.name,
        kills: best.kills,
        wave: best.wave,
        created_at: best.created_at,
      }
    : null
}

export function renderLeaderboardPanel(scene, opts) {
  const { x, y, entries, footer = null, highlightKey = null } = opts
  const container = scene.add.container(x, y)

  container.add(scene.add.text(0, 0, 'LEADERBOARD', TITLE_FONT).setOrigin(0, 0))

  const listTop = 34
  for (let i = 0; i < ROWS; i++) {
    const entry = entries && entries[i] ? entries[i] : null
    const isLoading = entries === null
    const text = isLoading ? formatRow(i + 1, null) : formatRow(i + 1, entry)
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
