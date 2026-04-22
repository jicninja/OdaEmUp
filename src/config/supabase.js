// Supabase credentials loaded from Vite env vars.
// See .env.example for the expected variable names.
// The anon key is public by design (all write access is gated by
// row-level-security policies in docs/superpowers/supabase-leaderboard-schema.sql),
// but we still load it from .env so the values don't live in git.

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  console.warn(
    '[supabase] missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY ' +
      '— leaderboard network calls will fail. Copy .env.example to .env ' +
      'and fill in the values.',
  )
}

export const SUPABASE_URL = url ?? ''
export const SUPABASE_ANON_KEY = anonKey ?? ''
