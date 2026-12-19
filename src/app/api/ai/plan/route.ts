import { PlanReqZ, PlanZ } from "@/lib/ai/schemas";
import { errorResponse, readBody } from "@/lib/ai/guard";
import { structured } from "@/lib/ai/server";
import { PLAN_INSTRUCTIONS, rosterBlock } from "@/lib/ai/prompts";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const b = await readBody(req, PlanReqZ, 20_000);
    const out = await structured(PlanZ, { shared: rosterBlock(b.roster), task: `${PLAN_INSTRUCTIONS}\n\nTODAY: ${b.today ?? new Date().toISOString().slice(0, 10)}\nCHAT RANGE: ${b.chatRange ?? "unknown"}${b.history?.length ? `\nPREVIOUS QUESTIONS:\n${b.history.map((h) => `- ${h}`).join("\n")}` : ""}\n\nQUESTION: ${b.question}`, effort: "low", maxTokens: 2000 });
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
