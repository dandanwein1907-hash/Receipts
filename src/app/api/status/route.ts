import { connection } from "next/server";
import { aiModel, aiProvider } from "@/lib/ai/config";

/** Tells the client whether live AI analysis is available. Never returns secrets. */
export async function GET() {
  await connection(); // read env at request time, not at build
  const provider = aiProvider();
  const configured = provider !== null;
  return Response.json(
    {
      ai: {
        configured,
        provider,
        model: aiModel(provider),
        // Gemini's free tier may use submitted content to improve Google's products
        dataNotice: provider === "gemini" ? "This server uses Google Gemini. On Gemini's free tier, Google may use what's sent to improve its products and humans may review it. Only analyze chats everyone in them would be OK with." : null,
        help: configured
          ? null
          : "Set GEMINI_API_KEY (free tier, aistudio.google.com) or ANTHROPIC_API_KEY as a server-side env var (Vercel: Project → Settings → Environment Variables, then redeploy; locally: .env.local). Until then, demo mode uses clearly-labeled sample data.",
      },
      storage: "local", // raw chats live in this browser's IndexedDB only
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
