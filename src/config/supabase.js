// Supabase credentials. The anon key is safe to commit — it is public by
// design and all write access is gated by row-level-security policies
// defined in docs/superpowers/supabase-leaderboard-schema.sql.
//
// Replace the placeholder values with those from your Supabase project
// (Project Settings → API).

export const SUPABASE_URL = 'https://YOUR-PROJECT-REF.supabase.co'
export const SUPABASE_ANON_KEY = 'YOUR-ANON-KEY'
