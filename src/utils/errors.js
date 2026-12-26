export function toUserFriendlyError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;

  const message = typeof error === 'string' ? error : error.message || '';
  const code = error.code || '';

  if (code === 'CONFIG_MISSING' || message.includes('not configured')) {
    return 'Supabase is not connected yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file and restart the dev server.';
  }

  if (code === 'CONFIG_SECRET_KEY') {
    return message;
  }

  if (code === '42501' || message.toLowerCase().includes('row-level security')) {
    return 'Permission denied by database policy. Make sure both SQL migration scripts (001_schema.sql and 002_storage.sql) have been executed in Supabase.';
  }

  if (code === '42P01' || message.toLowerCase().includes('relation') && message.includes('does not exist')) {
    return 'The items table has not been created yet. Run supabase/migrations/001_schema.sql in the Supabase SQL Editor.';
  }

  if (message.toLowerCase().includes('bucket') && message.toLowerCase().includes('not found')) {
    return 'The item-images storage bucket does not exist yet. Run supabase/migrations/002_storage.sql or create the bucket in Supabase Storage.';
  }

  if (message.toLowerCase().includes('payload too large') || message.toLowerCase().includes('exceeded the maximum allowed size')) {
    return 'The selected photograph exceeds the 5 MB upload limit.';
  }

  if (message.toLowerCase().includes('failed to fetch') || message.toLowerCase().includes('networkerror')) {
    return 'Could not reach Supabase. Check your internet connection and verify VITE_SUPABASE_URL.';
  }

  return message || fallback;
}
