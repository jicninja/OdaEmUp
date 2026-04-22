import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/supabase.js'

const TABLE = 'leaderboard'
const STORAGE_KEY = 'odaemup:playerName'
const REQUEST_TIMEOUT_MS = 6000
const NAME_MAX = 12
const NAME_CHAR_RE = /[^A-Z0-9 -]/g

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
