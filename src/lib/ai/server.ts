import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";
import { AI_MODEL, aiConfigured, aiProvider } from "./config";
import { AiError } from "./errors";
import { geminiStructured } from "./gemini";
import { SYSTEM } from "./prompts";

let client: Anthropic | null = null;
export function anthropic(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 3, timeout: 5 * 60_000 });
  return client;
}

export { AiError };

type Effort = "low" | "medium" | "high";

/**
 * One structured call. `shared` is the cacheable prefix (roster, stats,
 * evidence) reused across calls; `task` is the per-call instruction.
 */
export async function structured<S extends z.ZodType>(schema: S, opts: { shared: string; task: string; effort?: Effort; maxTokens?: number }): Promise<z.infer<S>> {
  if (!aiConfigured()) throw new AiError("AI isn't configured on this server. Set GEMINI_API_KEY (free tier) or ANTHROPIC_API_KEY.", 503);
  if (aiProvider() === "gemini") return geminiStructured(schema, opts);
  try {
    const res = await anthropic().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(schema) },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: opts.shared, cache_control: { type: "ephemeral" } },
            { type: "text", text: opts.task },
          ],
        },
      ],
    });
    if (res.stop_reason === "refusal") throw new AiError("The model declined this request. Try excluding sensitive messages and run again.", 422);
    if (res.stop_reason === "max_tokens") throw new AiError("The model ran out of room for this step. Try again or analyze a smaller chat.", 502);
    if (!res.parsed_output) throw new AiError("The model returned something unreadable. Try again.", 502);
    return res.parsed_output as z.infer<S>;
  } catch (e) {
    throw toAiError(e);
  }
}

export function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new AiError("The server's AI key was rejected. Check ANTHROPIC_API_KEY.", 503);
  if (e instanceof Anthropic.RateLimitError) return new AiError("The AI is rate-limited right now. Wait a minute and retry.", 429);
  if (e instanceof Anthropic.BadRequestError) return new AiError(`The AI rejected the request: ${e.message}`, 400);
  if (e instanceof Anthropic.APIConnectionError) return new AiError("Couldn't reach the AI provider. Check the server's network.", 502);
  if (e instanceof Anthropic.APIError) return new AiError(`AI provider error (${e.status ?? "?"}).`, 502);
  return new AiError((e as Error)?.message || "Unknown AI error", 500);
}
