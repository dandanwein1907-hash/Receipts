import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { salvage } from "./salvage";

const S = z.object({
  title: z.string(),
  items: z.array(z.object({ id: z.number().int(), kind: z.enum(["a", "b"]), note: z.string(), tags: z.array(z.string()) })),
});

describe("salvage", () => {
  it("coerces + drops broken items instead of failing", () => {
    const bad = { title: 5, items: [{ id: "12", kind: "A", note: "ok" }, { id: 3, kind: "zzz", note: "x", tags: [] }, { kind: "a" }, { id: 4.6, kind: "b", note: null, tags: "t" }] };
    expect(S.safeParse(bad).success).toBe(false);
    const r = S.parse(salvage(z.toJSONSchema(S), bad));
    expect(r).toEqual({ title: "5", items: [{ id: 12, kind: "a", note: "ok", tags: [] }, { id: 5, kind: "b", note: "", tags: ["t"] }] });
  });
  it("fills missing top-level arrays", () => {
    expect(S.parse(salvage(z.toJSONSchema(S), { title: "x" }))).toEqual({ title: "x", items: [] });
  });
});
