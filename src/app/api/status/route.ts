import { connection } from "next/server";
import { AI_MODEL, aiConfigured } from "@/lib/ai/config";

/** Tells the client whether live AI analysis is available. Never returns secrets. */
export async function GET() {
  await connection(); // read env at request time, not at build
  const configured = aiConfigured();
  return Response.json(
    {
      ai: {
        configured,
        model: configured ? AI_MODEL : null,
        help: configured
          ? null
          : "Set ANTHROPIC_API_KEY as a server-side env var (Vercel: Project → Settings → Environment Variables, then redeploy; locally: .env.local). Until then, demo mode uses clearly-labeled sample data.",
      },
      storage: "local", // raw chats live in this browser's IndexedDB only
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
