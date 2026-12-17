import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const url = rawUrl ? rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '') : undefined;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

/** Client Supabase (null => mode démonstration 100 % local). */
export const supabase: SupabaseClient | null =
  url && anonKey && !url.includes('xxxxxxxx')
    ? createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'jeune-sarba-auth' },
      })
    : null;

export const isDemoMode = supabase === null;

export const PHOTO_BUCKET = 'member-photos';
