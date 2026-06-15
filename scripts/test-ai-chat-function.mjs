/**
 * Invoke deployed Supabase Edge Function `ai-chat`.
 *
 * Requires a logged-in user access token:
 *   set SUPABASE_ACCESS_TOKEN=eyJ...   (session.access_token from the app)
 *
 * Usage:
 *   node scripts/test-ai-chat-function.mjs "Сколько я могу потратить сегодня?"
 *   node scripts/test-ai-chat-function.mjs "Продолжим" <conversation_id>
 */

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://mcuvozjlvifdhihqwosh.supabase.co';
const anonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jdXZvempsdmlmZGhpaHF3b3NoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1Nzk4OTUsImV4cCI6MjA5NDE1NTg5NX0.8L_sWDS78NCUg8etXRPytkTDd_3NpsYR_M7Fw-xnYDQ';
const accessToken = process.env.SUPABASE_ACCESS_TOKEN;

if (!accessToken) {
  console.error('Set SUPABASE_ACCESS_TOKEN to a valid user session access_token.');
  process.exit(1);
}

const message = process.argv[2]?.trim();
const conversationId = process.argv[3]?.trim();

if (!message) {
  console.error('Usage: node scripts/test-ai-chat-function.mjs "<message>" [conversation_id]');
  process.exit(1);
}

const endpoint = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/ai-chat`;

const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    apikey: anonKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    message,
    stream: false,
    ...(conversationId ? { conversation_id: conversationId } : {}),
  }),
});

const text = await response.text();

console.log(`Status: ${response.status}`);
console.log(text);

if (!response.ok) {
  process.exit(1);
}
