// supabaseClient.js
// Creates the Supabase browser client only if the env vars are present.
// Until VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are configured, the whole
// account/DB layer stays dormant and the app runs on localStorage exactly as
// before. The anon key is safe to expose in the client — RLS protects the data.

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
