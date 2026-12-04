import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// 只有同时配置了真实的 URL 和 anon key 才启用云端模式；占位值/未配置时进入本地演示模式
const isPlaceholder = /your-project-ref|your-anon|example\.com/i.test(`${url ?? ''}${anonKey ?? ''}`)
export const isSupabaseConfigured = Boolean(
  url && anonKey && url.startsWith('http') && anonKey.length > 10 && !isPlaceholder,
)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null
