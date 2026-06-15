export type AiConfig = {
  provider: string;
  model: string;
  apiKey: string;
  maxInputMessages: number;
  maxOutputTokens: number;
  summaryThreshold: number;
  summaryKeepLast: number;
  dailyLimit: number;
};

export function getAiConfig(): AiConfig {
  return {
    provider: Deno.env.get('AI_PROVIDER') ?? 'deepseek',
    model: Deno.env.get('AI_MODEL') ?? 'deepseek-chat',
    apiKey: Deno.env.get('DEEPSEEK_API_KEY') ?? '',
    maxInputMessages: Number(Deno.env.get('AI_MAX_INPUT_MESSAGES') ?? '10'),
    maxOutputTokens: Number(Deno.env.get('AI_MAX_OUTPUT_TOKENS') ?? '500'),
    summaryThreshold: Number(Deno.env.get('AI_SUMMARY_THRESHOLD') ?? '80'),
    summaryKeepLast: Number(Deno.env.get('AI_SUMMARY_KEEP_LAST') ?? '10'),
    dailyLimit: Number(Deno.env.get('AI_DAILY_LIMIT') ?? '10'),
  };
}
