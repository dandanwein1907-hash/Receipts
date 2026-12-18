import { describe, expect, it } from "vitest";
import { redact } from "./redact";

describe("redact", () => {
  it("masks emails, phones, passwords, addresses", () => {
    expect(redact("mail me at dan.w@example.com")).toBe("mail me at [email]");
    expect(redact("call +1 415 555 0134 now")).toContain("[phone]");
    expect(redact("my number is 054-123-4567")).toContain("[phone]");
    expect(redact("wifi password is hunter22")).toBe("wifi password: [redacted]");
    expect(redact("meet at 221 Baker Street")).toBe("meet at [address]");
    expect(redact("4111 1111 1111 1111")).toBe("[number]");
  });
  it("leaves normal chat alone", () => {
    const s = "lmao 10/10 would yap again at 3am, 2 more days";
    expect(redact(s)).toBe(s);
  });
});
