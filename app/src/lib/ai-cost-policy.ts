// AI cost policy. B, 2026-11-21: the AI setup must not run up a bill.
//
// Allowed: free-tier Google Gemini (GOOGLE_API_KEY / GEMINI_API_KEY; its
// Google Cloud project must have no billing account), DeepSeek and, since
// 2026-12-25, OpenAI for recorded-chat transcription only (B: "enable paid
// openai"). DeepSeek and OpenAI run on prepaid credits and stop when the
// credits run out; keep auto-recharge off. Blocked: MiniMax.
// paidProviderKey() returns "" for a blocked provider, so every caller
// behaves as if it is unconfigured, even when its key is set in Vercel.
//
// Every read of a paid provider's key MUST go through paidProviderKey().
// ai-cost-policy.test.ts scans the source and fails on a direct read.
export const PREPAID_AI_ONLY = true;

export const PAID_PROVIDER_KEYS = [
  "DEEPSEEK_API_KEY",
  "MINIMAX_API_KEY",
  "OPENAI_API_KEY",
] as const;

export type PaidProviderKey = (typeof PAID_PROVIDER_KEYS)[number];

// Prepaid, capped by the credit balance: so spend cannot run away.
export const PREPAID_PROVIDER_KEYS: readonly PaidProviderKey[] = [
  "DEEPSEEK_API_KEY",
  "OPENAI_API_KEY",
];

export function paidProviderKey(name: PaidProviderKey): string {
  if (PREPAID_AI_ONLY && !PREPAID_PROVIDER_KEYS.includes(name)) return "";
  return process.env[name]?.trim() ?? "";
}
