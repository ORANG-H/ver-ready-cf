import { createClient } from '@supabase/supabase-js'

const env = import.meta.env as Record<string, string | undefined>

const url = env.VITE_SUPABASE_URL?.trim()
// Supabase's newer projects call this the "publishable" key (sb_publishable_...); older ones call it the
// "anon" key. Both are safe to expose in the browser. Either variable name works.
const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY)?.trim()

// Any value still containing the "YOUR_" placeholder from .env.example means "not configured".
const looksReal = (v?: string) => Boolean(v) && !/YOUR_/i.test(v as string)

export const isSupabaseConfigured = looksReal(url) && looksReal(key) && /^https?:\/\//.test(url as string)
export const supabase = isSupabaseConfigured ? createClient(url as string, key as string) : null
