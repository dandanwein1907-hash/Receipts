import { PeopleZ, RankingsZ, RoastsZ, SynthReqZ } from "@/lib/ai/schemas";
import { errorResponse, readBody } from "@/lib/ai/guard";
import { structured } from "@/lib/ai/server";
import { rosterBlock, TASKS, langLine } from "@/lib/ai/prompts";

export const maxDuration = 300;

const SCHEMAS = { people: PeopleZ, rankings: RankingsZ, roasts: RoastsZ } as const;

export async function POST(req: Request) {
  try {
    const b = await readBody(req, SynthReqZ, 700_000);
    // identical prefix across the three tasks → prompt cache hits after the first
    const shared = `${rosterBlock(b.roster)}\n\nSTATS (deterministic, counted from the full chat):\n${b.digest}\n\nEVIDENCE PACK (observations from earlier passes + the real messages they cite):\n${b.pack}`;
    const out = await structured(SCHEMAS[b.task], { shared, task: TASKS[b.task] + langLine(b.lang), effort: "high", maxTokens: 32000 });
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
