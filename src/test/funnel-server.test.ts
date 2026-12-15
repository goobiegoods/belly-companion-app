import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  variantFor,
  cleanEmail,
  cleanStage,
  cleanKey,
  checkoutAllowed,
  originAllowed,
} from "../../api/_lib/funnel";
import { EBOOKS } from "../../api/ebook-checkout";

const env = { ...process.env };
beforeEach(() => {
  process.env.FUNNEL_SIGNING_SECRET = "test-secret-test-secret-test-secret-123";
});
afterEach(() => {
  process.env = { ...env };
});

describe("pricing comes from server config only", () => {
  it("unknown variants fall back to the founding $89/yr offer", () => {
    expect(variantFor("zzz").unitAmount).toBe(8900);
    expect(variantFor(undefined).trialDays).toBe(7);
  });
  it("one offer everywhere: 7 days free, then $89 a year (no 14-day offer)", () => {
    const v = variantFor("a");
    expect(v.trialDays).toBe(7);
    expect(v.unitAmount).toBe(8900);
    expect(v.interval).toBe("year");
    expect(JSON.stringify(v)).not.toMatch(/14|bonus/i);
  });
  it("The First 30 is $24 flat: no code needed, and no code changes it", () => {
    expect(EBOOKS.first30.cents).toBe(2400);
    expect(EBOOKS.first30.name).toBe("The First 30");
    expect(EBOOKS.first30.noCodes).toBe(true);
  });
});

describe("live-mode safety switch", () => {
  it("blocks when no key", () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(checkoutAllowed().ok).toBe(false);
  });
  it("allows test keys", () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
    expect(checkoutAllowed().ok).toBe(true);
  });
  it("blocks live keys unless explicitly approved", () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_123";
    delete process.env.FUNNEL_LIVE_APPROVED;
    expect(checkoutAllowed().ok).toBe(false);
    process.env.FUNNEL_LIVE_APPROVED = "true";
    expect(checkoutAllowed().ok).toBe(false);
    process.env.FUNNEL_LIVE_APPROVED = "yes";
    expect(checkoutAllowed().ok).toBe(false); // still refused: not a production deploy
    process.env.VERCEL_ENV = "production";
    expect(checkoutAllowed().ok).toBe(true);
  });
  it("previews prefer STRIPE_SECRET_KEY_PREVIEW and never use a live key", async () => {
    const { resolveStripeSecretKey } = await import("../../api/_lib/stripe");
    process.env.VERCEL_ENV = "preview";
    process.env.STRIPE_SECRET_KEY = "sk_live_shared";
    process.env.STRIPE_SECRET_KEY_PREVIEW = "sk_test_preview";
    expect(resolveStripeSecretKey()).toBe("sk_test_preview");
    expect(checkoutAllowed().ok).toBe(true);
    delete process.env.STRIPE_SECRET_KEY_PREVIEW;
    expect(() => resolveStripeSecretKey()).toThrow(/LIVE/);
    expect(checkoutAllowed().ok).toBe(false);
    process.env.VERCEL_ENV = "production";
    expect(resolveStripeSecretKey()).toBe("sk_live_shared");
  });
});

describe("input hygiene", () => {
  it("emails", () => {
    expect(cleanEmail(" Mama@Example.COM ")).toBe("mama@example.com");
    expect(cleanEmail("nope")).toBeNull();
    expect(cleanEmail("a@b")).toBeNull();
    expect(cleanEmail("<x>@y.com")).toBeNull();
  });
  it("stages + product keys", () => {
    expect(cleanStage("pregnant")).toBe("pregnant");
    expect(cleanStage("hacker")).toBeNull();
    expect(cleanKey("tea_raspberry-leaf")).toBe("tea_raspberry-leaf");
    expect(cleanKey("DROP TABLE")).toBeNull();
  });
  it("origins", () => {
    const r = (o?: string) => new Request("https://x/api", { method: "POST", headers: o ? { origin: o } : {} });
    expect(originAllowed(r("https://meetbelly.com"))).toBe(true);
    expect(originAllowed(r("https://evil.example"))).toBe(false);
    expect(originAllowed(r())).toBe(true);
  });
});
