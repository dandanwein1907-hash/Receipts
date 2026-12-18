import { ExtractReqZ, ExtractZ } from "@/lib/ai/schemas";
import { errorResponse, readBody } from "@/lib/ai/guard";
import { structured } from "@/lib/ai/server";
import { extractInstructions, rosterBlock, langLine } from "@/lib/ai/prompts";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const b = await readBody(req, ExtractReqZ);
    const shared = `${rosterBlock(b.roster)}\n\nSTATS (deterministic, counted from the full chat):\n${b.digest}\n\nTRANSCRIPT EXCERPT:\n${b.chunk}`;
    const out = await structured(ExtractZ, { shared, task: extractInstructions(b.chunkIndex, b.chunkCount) + langLine(b.lang), effort: "medium", maxTokens: 16000 });
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
