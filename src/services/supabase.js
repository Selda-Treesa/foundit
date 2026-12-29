import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function decodeJwtPayload(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function isLikelySecretKey(key) {
  if (!key) return false;
  if (/^sb_secret_/i.test(key)) return true;
  if (/service[_-]?role/i.test(key)) return true;

  const payload = decodeJwtPayload(key);
  if (payload && payload.role && payload.role !== 'anon') {
    return true;
  }
  return false;
}

function validateUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let supabase = null;
let isSupabaseConfigured = false;
let supabaseConfigError = null;
let supabaseConfigCode = null;

if (!rawUrl || !rawAnonKey) {
  supabaseConfigCode = 'CONFIG_MISSING';
  supabaseConfigError =
    'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not set.';
} else if (!validateUrl(rawUrl)) {
  supabaseConfigCode = 'CONFIG_MISSING';
  supabaseConfigError =
    'VITE_SUPABASE_URL does not look like a valid HTTP(S) project URL.';
} else if (isLikelySecretKey(rawAnonKey)) {
  supabaseConfigCode = 'CONFIG_SECRET_KEY';
  supabaseConfigError =
    'Refused to initialize Supabase: VITE_SUPABASE_ANON_KEY appears to be a secret or service_role key. Use only the public anon or publishable key in browser code.';
} else {
  supabase = createClient(rawUrl, rawAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: globalThis.sessionStorage,
      detectSessionInUrl: false,
    },
  });
  isSupabaseConfigured = true;
}

export function assertSupabaseClient() {
  if (!isSupabaseConfigured || !supabase) {
    const err = new Error(supabaseConfigError || 'Supabase is not configured.');
    err.code = supabaseConfigCode || 'CONFIG_MISSING';
    throw err;
  }
  return supabase;
}

export { supabase, isSupabaseConfigured, supabaseConfigError, supabaseConfigCode };
