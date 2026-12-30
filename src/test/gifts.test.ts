import { describe, it, expect } from "vitest";
import { GIFTS, cleanName, cleanNote, cleanDeliverOn, todayPT, newToken, isToken, recipientEmail, gifterEmail, publicView } from "../../api/_lib/gifts";

describe("gift prices come from the server", () => {
  it("First 30 $24, a year $89, both $113", () => {
    expect(GIFTS.first30.cents).toBe(2400);
    expect(GIFTS.year.cents).toBe(8900);
    expect(GIFTS.both.cents).toBe(GIFTS.first30.cents + GIFTS.year.cents);
  });
});

describe("gift input", () => {
  const now = new Date("2026-12-31T06:30:00Z"); // still Dec 30 in Los Angeles
  it("counts days in Los Angeles", () => expect(todayPT(now)).toBe("2026-12-30"));
  it("delivery day: today up to 120 days out, real dates only", () => {
    expect(cleanDeliverOn("now", now)).toBe("2026-12-30");
    expect(cleanDeliverOn("2027-02-14", now)).toBe("2027-02-14");
    expect(cleanDeliverOn("2026-12-29", now)).toBeNull();
    expect(cleanDeliverOn("2027-06-01", now)).toBeNull();
    expect(cleanDeliverOn("2027-02-30", now)).toBeNull();
  });
  it("names and notes are plain text", () => {
    expect(cleanName("  <b>Aunt*  Rose</b> ")).not.toMatch(/[<>*]/);
    expect(cleanName("")).toBeNull();
    expect(cleanNote("x".repeat(400)).length).toBe(280);
    expect(cleanNote("a\n\n\n\nb")).toBe("a\n\nb");
  });
  it("gift links are long random tokens", () => {
    const t = newToken();
    expect(isToken(t)).toBe(true);
    expect(newToken()).not.toBe(t);
  });
});

describe("gift emails", () => {
  const t = newToken();
  it("her email never shows a price and keeps the note for the unwrap", () => {
    const m = recipientEmail({ from_name: "Aunt Rose", to_name: "Maya", token: t });
    expect(m.html).not.toMatch(/\$\d/);
    expect(m.text).toContain(`/gift/open?g=${t}`);
    expect(m.subject).toBe("Aunt Rose sent you a gift");
  });
  it("the receipt says nothing renews on the gifter's card", () => {
    const m = gifterEmail({ from_name: "A", to_name: "B", token: t, kind: "both", amount_cents: 11300, deliver_on: "2027-02-14", note: "" }, false);
    expect(m.text).toMatch(/never renews on your card/);
    expect(m.text).toContain("$113");
  });
  it("no banned words in any gift copy", () => {
    const all = [recipientEmail({ from_name: "A", to_name: "B", token: t }).text,
      gifterEmail({ from_name: "A", to_name: "B", token: t, kind: "year", amount_cents: 8900, deliver_on: "2027-01-01", note: "" }, true).text].join(" ");
    expect(all).not.toMatch(/\bheld\b|detox|vaccin/i);
  });
  it("the gift page view carries no emails or price", () => {
    const v = publicView({ kind: "year", from_name: "A", to_name: "B", note: "n", status: "sent", to_email: "b@x.com", from_email: "a@x.com", amount_cents: 8900 } as never);
    expect(JSON.stringify(v)).not.toMatch(/@|8900/);
  });
});
