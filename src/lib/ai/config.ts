import "server-only";

/**
 * AI provider configuration. Server-only: keys never reach the browser.
 *
 *   ANTHROPIC_API_KEY → Claude (paid)
 *   GEMINI_API_KEY    → Google Gemini (has a free tier)
 *
 * If both are set, RECEIPTS_PROVIDER ("anthropic" | "gemini") picks; default Claude.
 */
export type Provider = "anthropic" | "gemini";

const hasAnthropic = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const hasGemini = () => Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

export function aiProvider(): Provider | null {
  const want = process.env.RECEIPTS_PROVIDER;
  if (want === "gemini" && hasGemini()) return "gemini";
  if (want === "anthropic" && hasAnthropic()) return "anthropic";
  if (hasAnthropic()) return "anthropic";
  if (hasGemini()) return "gemini";
  return null;
}

export function aiModel(p: Provider | null = aiProvider()): string | null {
  if (p === "anthropic") return process.env.RECEIPTS_MODEL || "claude-opus-5-5";
  if (p === "gemini") return process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  return null;
}

/** @deprecated use aiModel(); kept for the Anthropic path */
export const AI_MODEL = process.env.RECEIPTS_MODEL || "claude-opus-5-5";

export function aiConfigured(): boolean {
  return aiProvider() !== null;
}
