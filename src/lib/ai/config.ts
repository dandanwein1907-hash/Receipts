import "server-only";

/**
 * AI provider configuration. Server-only: the API key never reaches the
 * browser bundle. The client asks /api/status whether AI is available and
 * falls back to clearly-labeled demo mode when it isn't.
 */
export const AI_MODEL = process.env.RECEIPTS_MODEL || "claude-opus-5-5";

export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
