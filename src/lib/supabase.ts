import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isConfigured(url: string, key: string): boolean {
  if (!url || !key) return false;
  if (url.includes('your-project-id') || key.includes('your-supabase-anon-key')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const IS_DEMO_MODE = !isConfigured(rawUrl, rawAnonKey);

export const supabase: SupabaseClient | null = IS_DEMO_MODE
  ? null
  : createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
