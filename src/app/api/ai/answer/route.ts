import type Anthropic from "@anthropic-ai/sdk";
import { AnswerReqZ } from "@/lib/ai/schemas";
import { errorResponse, readBody } from "@/lib/ai/guard";
import { anthropic, toAiError, AiError } from "@/lib/ai/server";
import { AI_MODEL, aiConfigured, aiProvider } from "@/lib/ai/config";
import { geminiStream } from "@/lib/ai/gemini";
import { ANSWER_INSTRUCTIONS, rosterBlock, SYSTEM, langLine } from "@/lib/ai/prompts";

export const maxDuration = 300;

/** Streams the investigator's answer as plain text. */
export async function POST(req: Request) {
  try {
    if (!aiConfigured()) throw new AiError("AI isn't configured on this server.", 503);
    const b = await readBody(req, AnswerReqZ, 400_000);
    const context = `${rosterBlock(b.roster)}\n\nSTATS:\n${b.digest}${b.counts ? `\n\nEXACT COUNTS (computed over the WHOLE chat, not just the excerpts):\n${b.counts}` : ""}\n\nEXCERPTS (retrieved from the real chat for this question):\n${b.excerpts}`;
    const enc = new TextEncoder();
    if (aiProvider() === "gemini") {
      const ac = new AbortController();
      const contents = [
        ...b.history.map((h) => ({ role: h.role === "assistant" ? ("model" as const) : ("user" as const), parts: [{ text: h.content }] })),
        { role: "user" as const, parts: [{ text: context }, { text: `${ANSWER_INSTRUCTIONS}${langLine(b.lang)}\n\nQUESTION: ${b.question}` }] },
      ];
      const body = new ReadableStream<Uint8Array>({
        async start(ctrl) {
          try {
            for await (const t of geminiStream(contents, ac.signal, { smart: true })) ctrl.enqueue(enc.encode(t));
          } catch (e) {
            ctrl.enqueue(enc.encode(`\n\n_Error: ${toAiError(e).message}_`));
          } finally {
            ctrl.close();
          }
        },
        cancel() {
          ac.abort();
        },
      });
      return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    }
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      ...b.history.map((h) => ({ role: h.role, content: h.content })),
      {
        role: "user",
        content: [
          { type: "text", text: context },
          { type: "text", text: `${ANSWER_INSTRUCTIONS}${langLine(b.lang)}\n\nQUESTION: ${b.question}` },
        ],
      },
    ];
    const stream = anthropic().beta.messages.stream({
      model: AI_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium" },
      messages,
    });
    const body = new ReadableStream<Uint8Array>({
      async start(ctrl) {
        try {
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") ctrl.enqueue(enc.encode(ev.delta.text));
          }
          const final = await stream.finalMessage();
          if (final.stop_reason === "refusal") ctrl.enqueue(enc.encode("\n\n_The model declined to answer this one._"));
        } catch (e) {
          ctrl.enqueue(enc.encode(`\n\n_Error: ${toAiError(e).message}_`));
        } finally {
          ctrl.close();
        }
      },
      cancel() {
        stream.abort();
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
