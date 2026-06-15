/**
 * Smoke test for deployed Supabase Edge Function `ai-test`.
 *
 * Usage:
 *   node scripts/test-ai-test-function.mjs
 *   node scripts/test-ai-test-function.mjs "Сколько я могу потратить сегодня?"
 */

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://mcuvozjlvifdhihqwosh.supabase.co';
const anonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jdXZvempsdmlmZGhpaHF3b3NoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1Nzk4OTUsImV4cCI6MjA5NDE1NTg5NX0.8L_sWDS78NCUg8etXRPytkTDd_3NpsYR_M7Fw-xnYDQ';

const message = process.argv.slice(2).join(' ').trim();

const endpoint = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/ai-test`;

const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${anonKey}`,
    apikey: anonKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(message ? { message } : {}),
});

const text = await response.text();

console.log(`Status: ${response.status}`);
console.log(text);

if (!response.ok) {
  process.exit(1);
}
