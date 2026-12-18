import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { parseFiles, parseText } from "./index";

const enc = (s: string) => new TextEncoder().encode(s);

describe("WhatsApp", () => {
  const android = `12/31/23, 9:41 PM - Messages and calls are end-to-end encrypted.
12/31/23, 9:41 PM - Maya: ok but hear me out
12/31/23, 9:42 PM - Maya: what if
we just didn't
12/31/23, 9:50 PM - Theo: k
1/1/24, 12:01 AM - Theo: <Media omitted>
1/1/24, 12:02 AM - Maya: This message was deleted
1/1/24, 12:03 AM - Maya: @Theo happy new year <This message was edited>`;

  it("parses android US format with multiline + placeholders", () => {
    const c = parseText(android);
    expect(c.platform).toBe("whatsapp");
    const people = c.participants.filter((p) => !p.isSystem).map((p) => p.displayName);
    expect(people).toEqual(["Maya", "Theo"]);
    expect(c.messages).toHaveLength(7);
    expect(c.messages[0].kind).toBe("system");
    expect(c.messages[2].text).toBe("what if\nwe just didn't");
    expect(c.messages[4].kind).toBe("media");
    expect(c.messages[5].kind).toBe("deleted");
    expect(c.messages[6].edited).toBe(true);
    expect(c.messages[6].mentions).toEqual([c.participants.find((p) => p.displayName === "Theo")!.id]);
    const d = new Date(c.messages[1].ts!);
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2023, 11, 31, 21, 41]);
  });

  it("parses iOS bracket format with DMY and seconds + voice notes", () => {
    const ios = `[31/12/2023, 21:41:05] Maya: hi
[31/12/2023, 21:42:00] Theo: \u200eaudio omitted
[01/01/2024, 00:00:01] Maya: \u200e<attached: 00000012-AUDIO-2024-01-01.opus>`;
    const c = parseText(ios);
    expect(c.messages.map((m) => m.kind)).toEqual(["text", "voice", "voice"]);
    expect(new Date(c.messages[0].ts!).getDate()).toBe(31);
  });

  it("reads _chat.txt from a zip", () => {
    const zip = zipSync({ "_chat.txt": strToU8("[31/12/2023, 21:41:05] A: x\n[31/12/2023, 21:41:06] B: y\n[31/12/2023, 21:41:07] A: z") });
    const c = parseFiles([{ name: "WhatsApp Chat.zip", bytes: zip }]);
    expect(c.messages).toHaveLength(3);
  });
});

describe("Telegram", () => {
  it("parses entities, replies, reactions, voice", () => {
    const data = {
      name: "The Group",
      type: "private_group",
      messages: [
        { id: 1, type: "message", date: "2024-01-01T10:00:00", date_unixtime: "1704103200", from: "Ari", text: "hello" },
        { id: 2, type: "message", date_unixtime: "1704103260", from: "Bo", text: [{ type: "mention_name", text: "Ari" }, " lol"], reply_to_message_id: 1, reactions: [{ type: "emoji", emoji: "😂", count: 1, recent: [{ from: "Ari" }] }] },
        { id: 3, type: "message", date_unixtime: "1704103300", from: "Bo", text: "", media_type: "voice_message" },
        { id: 4, type: "service", date_unixtime: "1704103400", actor: "Ari", action: "pin_message" },
      ],
    };
    const c = parseFiles([{ name: "result.json", bytes: enc(JSON.stringify(data)) }]);
    expect(c.platform).toBe("telegram");
    expect(c.title).toBe("The Group");
    expect(c.messages[1].replyTo).toBe(0);
    expect(c.messages[1].mentions).toHaveLength(1);
    expect(c.messages[1].reactions?.[0].emoji).toBe("😂");
    expect(c.messages[2].kind).toBe("voice");
    expect(c.messages[3].kind).toBe("system");
    expect(c.capabilities.explicitReplies).toBe(true);
  });
});

describe("Discord", () => {
  it("parses DiscordChatExporter JSON", () => {
    const data = {
      guild: { name: "G" },
      channel: { name: "general" },
      messages: [
        { id: "10", type: "Default", timestamp: "2024-03-01T10:00:00+00:00", content: "yo", author: { id: "1", name: "kai", nickname: "Kai" }, attachments: [], reactions: [] },
        { id: "11", type: "Reply", timestamp: "2024-03-01T10:01:00+00:00", content: "sup", author: { id: "2", name: "zed" }, reference: { messageId: "10" }, reactions: [{ emoji: { name: "🔥" }, count: 2 }], mentions: [{ name: "kai", nickname: "Kai" }] },
      ],
    };
    const c = parseFiles([{ name: "export.json", bytes: enc(JSON.stringify(data)) }]);
    expect(c.platform).toBe("discord");
    expect(c.messages[1].replyTo).toBe(0);
    expect(c.messages[1].reactions).toHaveLength(2);
    expect(c.messages[1].mentions).toHaveLength(1);
  });
  it("parses DiscordChatExporter CSV", () => {
    const csv = `AuthorID,Author,Date,Content,Attachments,Reactions\n1,kai,2024-03-01T10:00:00,"hi, all",,🔥 (2)\n2,zed,2024-03-01T10:01:00,,https://cdn/x.png,`;
    const c = parseFiles([{ name: "x.csv", bytes: enc(csv) }]);
    expect(c.messages[0].text).toBe("hi, all");
    expect(c.messages[0].reactions).toHaveLength(2);
    expect(c.messages[1].kind).toBe("media");
  });
});

describe("Instagram / Messenger", () => {
  it("merges parts, sorts chronologically, fixes mojibake", () => {
    const p1 = { participants: [{ name: "Lou" }, { name: "Rio" }], title: "Squad", thread_path: "inbox/squad_1", messages: [
      { sender_name: "Rio", timestamp_ms: 3000, content: "caf\u00c3\u00a9 \u00f0\u009f\u0098\u0082", reactions: [{ reaction: "\u00e2\u009d\u00a4", actor: "Lou" }] },
      { sender_name: "Lou", timestamp_ms: 2000, content: "hey" },
    ] };
    const p2 = { participants: [{ name: "Lou" }, { name: "Rio" }], title: "Squad", thread_path: "inbox/squad_1", messages: [
      { sender_name: "Lou", timestamp_ms: 1000, audio_files: [{ uri: "a.mp4" }] },
    ] };
    const c = parseFiles([
      { name: "message_1.json", bytes: enc(JSON.stringify(p1)) },
      { name: "message_2.json", bytes: enc(JSON.stringify(p2)) },
    ]);
    expect(c.messages.map((m) => m.ts)).toEqual([1000, 2000, 3000]);
    expect(c.messages[0].kind).toBe("voice");
    expect(c.messages[2].text).toBe("café 😂");
    expect(c.messages[2].reactions?.[0].emoji).toBe("❤");
  });
});

describe("generic + paste", () => {
  it("parses generic CSV", () => {
    const c = parseFiles([{ name: "c.csv", bytes: enc("sender,message,timestamp\nA,hi,2024-01-01 10:00\nB,yo,2024-01-01 10:05") }]);
    expect(c.platform).toBe("csv");
    expect(c.messages).toHaveLength(2);
  });
  it("parses generic JSON array", () => {
    const c = parseText(JSON.stringify([{ author: "A", content: "x", date: "2024-01-01" }, { author: "B", content: "y" }]));
    expect(c.messages).toHaveLength(2);
    expect(c.capabilities.timestamps).toBe(false);
  });
  it("parses pasted Name: text lines", () => {
    const c = parseText("Maya: ok\nTheo: k\ncontinued line\nMaya: wow");
    expect(c.platform).toBe("paste");
    expect(c.messages[1].text).toBe("k\ncontinued line");
  });
  it("throws helpful errors", () => {
    expect(() => parseText("")).toThrow(/empty/);
    expect(() => parseText("just one sentence with nothing")).toThrow(/Couldn't find messages/);
  });
});

describe("scale", () => {
  it("parses 200k WhatsApp lines quickly", () => {
    const lines: string[] = [];
    for (let i = 0; i < 200_000; i++) lines.push(`1/${(i % 28) + 1}/24, ${(i % 12) + 1}:${String(i % 60).padStart(2, "0")} PM - P${i % 7}: message number ${i} lol`);
    const t = performance.now();
    const c = parseText(lines.join("\n"));
    expect(c.messages).toHaveLength(200_000);
    expect(performance.now() - t).toBeLessThan(5000);
  });
});

describe("hebrew whatsapp", () => {
  it("parses a Hebrew export with RTL marks, Hebrew placeholders and laughter", async () => {
    const { parseText } = await import("./index");
    const { computeStats } = await import("@/lib/stats/compute");
    const txt = [
      "12.3.2024, 21:04 - ‏ההודעות והשיחות מוצפנות מקצה לקצה.",
      "12.3.2024, 21:05 - דנה: מי בא בשבת?",
      "12.3.2024, 21:06 - \u202a+972 50-123-4567\u202c: אני!",
      "12.3.2024, 21:07 - יואב: <המדיה לא נכללה>",
      "12.3.2024, 21:08 - דנה: חחחחח אתה תמיד אומר את זה",
      "12.3.2024, 21:09 - יואב: ‏הודעה זו נמחקה",
      "12.3.2024, 21:10 - יואב: לא נכון <ההודעה נערכה>",
    ].join("\n");
    const chat = parseText(txt);
    const names = chat.participants.filter((p) => !p.isSystem).map((p) => p.displayName).sort();
    expect(names).toEqual(["+972 50-123-4567", "דנה", "יואב"].sort());
    const kinds = chat.messages.map((m) => m.kind);
    expect(kinds).toContain("media");
    expect(kinds).toContain("deleted");
    const last = chat.messages.at(-1)!;
    expect(last.text).toBe("לא נכון");
    expect(last.edited).toBe(true);
    const st = computeStats(chat);
    const dana = st.people.find((p) => chat.participants.find((x) => x.id === p.participantId)?.displayName === "דנה")!;
    expect(dana.signals.laughsGiven).toBe(1);
  });
});

describe("tiktok", () => {
  const json = {
    Profile: { "Profile Info": { ProfileMap: { userName: "me_user" } } },
    "Direct Message": {
      "Direct Messages": {
        ChatHistory: {
          "Chat History with besty:": [
            { Date: "2024-02-01 20:00:00", From: "me_user", Content: "did you see this" },
            { Date: "2024-02-01 20:00:05", From: "me_user", Content: "https://www.tiktokv.com/share/video/123/" },
            { Date: "2024-02-01 20:01:00", From: "besty", Content: "חחחח dead" },
          ],
          "Chat History with randomguy:": [{ Date: "2024-01-01 10:00:00", From: "randomguy", Content: "hey" }],
        },
      },
    },
  };
  const file = (o: unknown, name = "user_data_tiktok.json") => ({ name, bytes: new TextEncoder().encode(JSON.stringify(o)) });

  it("asks which chat when there are several, biggest first", async () => {
    const { parseFiles, ParseError } = await import("./index");
    try {
      parseFiles([file(json)]);
      throw new Error("should have asked");
    } catch (e) {
      expect(e).toBeInstanceOf(ParseError);
      const pe = e as InstanceType<typeof ParseError>;
      expect(pe.code).toBe("PICK_CHAT");
      expect(pe.choices?.map((c) => c.label)).toEqual(["besty", "randomguy"]);
    }
  });

  it("parses the picked chat with timestamps and shared videos as links", async () => {
    const { parseFiles } = await import("./index");
    const chat = parseFiles([file(json)], { pick: "0" });
    expect(chat.platform).toBe("tiktok");
    expect(chat.title).toBe("TikTok · besty");
    expect(chat.messages).toHaveLength(3);
    expect(chat.messages[1].kind).toBe("link");
    expect(chat.messages[0].ts).toBe(Date.UTC(2024, 1, 1, 20, 0, 0));
  });

  it("parses the TXT export", async () => {
    const { parseText } = await import("./index");
    const txt = "Chat History with besty:\nDate: 2024-02-01 20:00:00\nFrom: me_user\nContent: yo\n\nDate: 2024-02-01 20:02:00\nFrom: besty\nContent: hiii\nsecond line\n";
    const chat = parseText(txt);
    expect(chat.platform).toBe("tiktok");
    expect(chat.messages.map((m) => m.text)).toEqual(["yo", "hiii\nsecond line"]);
  });
});
