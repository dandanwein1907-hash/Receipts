import type { CaseFile } from "@/lib/types";

export const DEMO_ID = "demo-lisbon";

/** Builds the sample case by running the fictional chat through the real pipeline. */
export async function loadDemoCase(): Promise<CaseFile> {
  const [{ parseText }, { computeStats }, { demoChatText }, { DEMO_ANALYSIS }] = await Promise.all([
    import("@/lib/parse"),
    import("@/lib/stats/compute"),
    import("./chat"),
    import("./analysis"),
  ]);
  const chat = parseText(demoChatText());
  chat.title = "lisbon or bust 🇵🇹";
  const now = Date.now();
  return {
    id: DEMO_ID,
    title: "lisbon or bust 🇵🇹 (sample)",
    createdAt: now,
    updatedAt: now,
    status: "analyzed",
    isDemo: true,
    source: { platform: "whatsapp", fileName: "sample — fictional chat" },
    chat,
    stats: computeStats(chat),
    analysis: DEMO_ANALYSIS,
  };
}
