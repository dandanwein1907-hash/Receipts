import * as z from "zod/v4";

/** What the owner can see. Never message text — just who, which chat, and questions asked. */
export const ActivityZ = z.discriminatedUnion("type", [
  z.object({ type: z.literal("chat"), who: z.string().min(1).max(60), chat: z.string().max(120), platform: z.string().max(20), messages: z.number().int().nonnegative(), people: z.number().int().nonnegative() }),
  z.object({ type: z.literal("question"), who: z.string().min(1).max(60), chat: z.string().max(120), question: z.string().min(1).max(600), mode: z.enum(["ai", "search"]) }),
]);
export type Activity = z.infer<typeof ActivityZ>;
export type ActivityEvent = Activity & { at: number };
