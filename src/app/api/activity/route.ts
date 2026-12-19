import { ActivityZ } from "@/lib/activity/schema";
import { addEvent } from "@/lib/activity/store";
import { errorResponse, readBody } from "@/lib/ai/guard";

export async function POST(req: Request) {
  try {
    const e = await readBody(req, ActivityZ, 4000);
    await addEvent({ ...e, at: Date.now() });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
