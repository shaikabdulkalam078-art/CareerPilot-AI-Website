
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/rest\/v1\/?$/, '');
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Supabase URL or Publishable Key is missing. Check your .env file.');
}

try {
  const urlProject = new URL(supabaseUrl).hostname.split('.')[0];
  const keyPayload = supabaseKey.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
  if (keyPayload) {
    const paddedPayload = keyPayload.padEnd(keyPayload.length + ((4 - (keyPayload.length % 4)) % 4), '=');
    const keyProject = JSON.parse(atob(paddedPayload)).ref;
    if (keyProject && urlProject !== keyProject) {
      throw new Error(
        `Supabase project mismatch: VITE_SUPABASE_URL points to ${urlProject}, but VITE_SUPABASE_ANON_KEY belongs to ${keyProject}.`,
      );
    }
  }
} catch (error) {
  if (error instanceof Error && error.message.startsWith('Supabase project mismatch')) throw error;
  // Non-JWT keys should be validated by Supabase itself.
}

export const supabase = createClient(supabaseUrl, supabaseKey);
