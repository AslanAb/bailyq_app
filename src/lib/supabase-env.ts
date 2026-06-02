const DEFAULT_SUPABASE_URL = 'https://mcuvozjlvifdhihqwosh.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jdXZvempsdmlmZGhpaHF3b3NoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1Nzk4OTUsImV4cCI6MjA5NDE1NTg5NX0.8L_sWDS78NCUg8etXRPytkTDd_3NpsYR_M7Fw-xnYDQ';

function normalizeSupabaseUrl(value: string) {
  return value.replace(/\/rest\/v1\/?$/, '');
}

export function resolveSupabaseUrl() {
  const raw = process.env.EXPO_PUBLIC_SUPABASE_URL ?? DEFAULT_SUPABASE_URL;

  return normalizeSupabaseUrl(raw);
}

export function resolveSupabaseAnonKey() {
  return process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? DEFAULT_SUPABASE_ANON_KEY;
}
