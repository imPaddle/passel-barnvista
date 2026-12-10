import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// The values .env.example ships with; treat them as "not configured yet".
const PLACEHOLDERS = new Set([
  "",
  "your_supabase_project_url",
  "your_supabase_anon_key",
]);

/**
 * True when real Supabase credentials are present. The template runs in a
 * zero-config demo mode when this is false: no auth gate, and the feedback
 * tracker (which needs a backend) stays hidden. Set VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY in .env to turn the backend on. See docs/SETUP.md.
 */
export const isSupabaseConfigured =
  !!supabaseUrl &&
  !!supabaseAnonKey &&
  !PLACEHOLDERS.has(supabaseUrl) &&
  !PLACEHOLDERS.has(supabaseAnonKey);

// Always export a real client so imports never crash. When Supabase isn't
// configured we point it at an inert placeholder origin; nothing calls it in
// demo mode (the providers below short-circuit on `isSupabaseConfigured`).
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl! : "https://placeholder.supabase.co",
  isSupabaseConfigured ? supabaseAnonKey! : "public-anon-placeholder-key",
);
