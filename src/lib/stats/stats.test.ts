import { describe, expect, it } from "vitest";
import { parseText } from "@/lib/parse";
import { computeStats } from "./compute";
import { extractEmojis, isCaps } from "./text";

const chat = parseText(`1/1/24, 10:00 AM - Maya: ok but hear me out
1/1/24, 10:00 AM - Maya: what if we went to the beach 😂😂
1/1/24, 10:01 AM - Maya: no wait
1/1/24, 10:05 AM - Theo: k
1/1/24, 10:06 AM - Jo: LMAO theo
1/1/24, 10:07 AM - Maya: THEO I WROTE A WHOLE ESSAY
1/1/24, 10:08 AM - Jo: 💀💀
1/1/24, 10:09 AM - Theo: anyone up for food?
1/1/24, 6:00 PM - Jo: <Media omitted>
1/1/24, 6:01 PM - Maya: sorry i was napping
1/2/24, 1:00 AM - Maya: hello?
1/3/24, 9:00 AM - Theo: k`);

describe("text utils", () => {
  it("extracts emoji graphemes incl. ZWJ + skin tones", () => {
    expect(extractEmojis("hi 👍🏽 👨‍👩‍👧 😂")).toEqual(["👍", "👨‍👩‍👧", "😂"]);
  });
  it("detects caps", () => {
    expect(isCaps("THEO I WROTE")).toBe(true);
    expect(isCaps("OK")).toBe(false);
  });
});

describe("computeStats", () => {
  const s = computeStats(chat);
  const by = (name: string) => s.people.find((p) => p.participantId === chat.participants.find((x) => x.displayName === name)!.id)!;

  it("counts messages, bursts, kinds", () => {
    expect(s.totalMessages).toBe(12);
    expect(by("Maya").messages).toBe(6);
    expect(by("Maya").longestBurst).toBe(3);
    expect(s.burstRecord?.count).toBe(3);
    expect(by("Jo").mediaCount).toBe(1);
    expect(s.kinds.media).toBe(1);
  });
  it("segments conversations by silence", () => {
    expect(s.conversations.length).toBe(4);
    expect(s.conversations[0].starterId).toBe(by("Maya").participantId);
  });
  it("credits laughs to the message that caused them", () => {
    expect(by("Theo").signals.laughsCaused).toBe(1); // Jo LMAO after "k"
    expect(by("Maya").signals.laughsCaused).toBe(1); // 💀 after ESSAY
    expect(s.hotMessages[0]).toBeDefined();
  });
  it("tracks ignored questions, caps, apologies, emojis", () => {
    expect(by("Theo").signals.questionsIgnored).toBe(1);
    expect(by("Maya").signals.questionsIgnored).toBe(1);
    expect(by("Maya").capsMessages).toBe(1);
    expect(by("Maya").signals.apologies).toBe(1);
    expect(s.topEmojis.map((e) => e.emoji).sort()).toEqual(["💀", "😂"].sort());
  });
  it("builds reply interactions and streaks", () => {
    const theoToMaya = s.interactions.find((i) => i.from === by("Theo").participantId && i.to === by("Maya").participantId);
    expect(theoToMaya?.replies).toBe(1);
    expect(s.longestStreakDays).toBe(3);
    expect(s.activeDayCount).toBe(3);
  });
  it("is deterministic", () => {
    const a = computeStats(chat),
      b = computeStats(chat);
    expect({ ...a, computedAt: 0 }).toEqual({ ...b, computedAt: 0 });
  });
  it("handles 200k messages", () => {
    const lines: string[] = [];
    for (let i = 0; i < 200_000; i++) lines.push(`1/${(i % 28) + 1}/24, ${(i % 12) + 1}:${String(i % 60).padStart(2, "0")} PM - P${i % 7}: message ${i} lol what? 😂`);
    const big = parseText(lines.join("\n"));
    const t = performance.now();
    const st = computeStats(big);
    expect(st.totalMessages).toBe(200_000);
    expect(performance.now() - t).toBeLessThan(20000);
  }, 60000);
});
