/**
 * The Bellaverse lives at /bellaverse/ as plain static files (public/bellaverse).
 * This file is the app's side of it: what a mom carried in from the landing page,
 * her stage, and one shared log so nothing is ever kept twice.
 *
 * Privacy: none of this goes to analytics or ad pixels. Her log, kicks and stage
 * stay in her own rows, behind row-level security.
 */
import { supabase } from "@/integrations/supabase/client";

export type BellaverseSeason = "pregnant" | "trying" | "new" | "little" | "me";

/** Belly's profile seasons, in the game's words. Legacy accounts (no season) are on the pregnancy track. */
export function bellaverseSeason(season?: string | null): BellaverseSeason {
  switch (season ?? "pregnant") {
    case "trying_to_conceive": return "trying";
    case "postpartum": return "new";
    case "raising_little_ones": return "little";
    case "general_wellness": return "me";
    default: return "pregnant";
  }
}

const CARRY = "bellaverse-carry";

/** Call once at app start, before any sign-in redirect. Keeps the lights she found on the landing page. */
export function keepLandingVisit() {
  try {
    const m = window.location.hash.match(/bv=([\w.~]{1,300})/);
    if (m) localStorage.setItem(CARRY, m[1]);
  } catch { /* private mode */ }
}

/** Her landing-page lights, as a starting world for her first visit in the app. */
export function carriedWorld() {
  try {
    const raw = localStorage.getItem(CARRY);
    if (!raw) return null;
    const [n, found, pals] = raw.split("~"), now = Date.now();
    const count = Math.min(40, Math.max(0, parseInt(n, 10) || 0));
    return {
      entered: true, savedAt: now,
      found: (found || "").split(".").filter(Boolean),
      parade: (pals || "").split(".").filter(Boolean),
      lights: Array.from({ length: count }, (_, i) => ({ t: now - (count - i) * 1000, k: "walk" })),
    };
  } catch { return null; }
}

export function forgetCarried() {
  try { localStorage.removeItem(CARRY); } catch { /* private mode */ }
}

// The new tables aren't in the generated types until they're regenerated after the migration.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type World = Record<string, unknown> & { log?: LogEntry[]; kicks?: KickSession[]; lights?: unknown[]; savedAt?: number };
type LogEntry = { t: number; k: string; d?: string };
type KickSession = { a: number; b?: number | null; n: number };
type FeedRow = { id: string; kind: string; side: string | null; amount_ml: number | null; logged_at: string };

const DAY = 864e5, OZ = 29.5735, NEAR = 60_000;
const near = (a: number, list: number[]) => list.some((b) => Math.abs(a - b) < NEAR);

/** The game's "fed" entry, in the feeding tracker's shape. */
function feedFromGame(e: LogEntry, userId: string) {
  const d = (e.d || "").trim();
  if (/^bottle/i.test(d)) {
    const oz = d.match(/([\d.]+)\s*oz/i), ml = d.match(/(\d+)\s*ml/i);
    const amount = ml ? parseInt(ml[1], 10) : oz ? Math.round(parseFloat(oz[1]) * OZ) : null;
    return { user_id: userId, kind: "bottle", amount_ml: amount, logged_at: new Date(e.t).toISOString() };
  }
  const side = /^left/i.test(d) ? "left" : /^right/i.test(d) ? "right" : /both/i.test(d) ? "both" : null;
  return { user_id: userId, kind: "breast", side, logged_at: new Date(e.t).toISOString() };
}

/** A feeding-tracker row, in the game's words. Pumping isn't a feed, so it stays in the tracker. */
function gameFromFeed(r: FeedRow): LogEntry | null {
  const t = Date.parse(r.logged_at);
  if (!Number.isFinite(t)) return null;
  if (r.kind === "bottle") return { t, k: "fed", d: r.amount_ml ? `Bottle, ${Math.round(r.amount_ml / OZ)} oz` : "Bottle" };
  if (r.kind === "breast") return { t, k: "fed", d: r.side === "left" ? "Left" : r.side === "right" ? "Right" : r.side === "both" ? "Both sides" : "" };
  return null;
}

async function recentFeeds(userId: string): Promise<FeedRow[]> {
  const { data } = await supabase.from("feed_logs").select("id,kind,side,amount_ml,logged_at")
    .eq("user_id", userId).gte("logged_at", new Date(Date.now() - 7 * DAY).toISOString()).limit(500);
  return (data as FeedRow[]) || [];
}

/** Loading: feeds she logged in the Baby tab show up in the game's log too. */
export async function withAppFeeds(userId: string, world: World | null): Promise<World | null> {
  if (!world) return world;
  const feeds = await recentFeeds(userId).catch(() => []);
  const log = Array.isArray(world.log) ? world.log.slice() : [];
  const have = log.filter((e) => e.k === "fed").map((e) => e.t);
  let added = 0;
  for (const r of feeds) {
    const e = gameFromFeed(r);
    if (e && !near(e.t, have)) { log.push(e); have.push(e.t); added++; }
  }
  if (!added) return world;
  return { ...world, log: log.sort((a, b) => a.t - b.t), savedAt: Math.max(Number(world.savedAt) || 0, Date.now()) };
}

/** Saving: feeds and finished kick counts from the game land in the Baby tab, once each. */
export async function mirrorToApp(userId: string, world: World) {
  const since = Date.now() - 7 * DAY;
  const fed = (Array.isArray(world.log) ? world.log : []).filter((e) => e?.k === "fed" && Number.isFinite(e.t) && e.t > since);
  if (fed.length) {
    const have = (await recentFeeds(userId)).map((r) => Date.parse(r.logged_at));
    const rows = fed.filter((e) => !near(e.t, have)).map((e) => feedFromGame(e, userId));
    if (rows.length) await supabase.from("feed_logs").insert(rows);
  }
  const kicks = (Array.isArray(world.kicks) ? world.kicks : []).filter((k) => k && Number.isFinite(k.b) && (k.b as number) > since && k.n > 0);
  if (kicks.length) {
    const { data } = await supabase.from("kick_counts").select("recorded_at").eq("user_id", userId)
      .gte("recorded_at", new Date(since).toISOString()).limit(1000);
    const have = ((data as { recorded_at: string }[]) || []).map((r) => Date.parse(r.recorded_at));
    const rows = kicks.filter((k) => !near(k.b as number, have))
      .map((k) => ({ user_id: userId, count: k.n, recorded_at: new Date(k.b as number).toISOString() }));
    if (rows.length) await supabase.from("kick_counts").insert(rows);
  }
}

export async function loadWorld(userId: string): Promise<{ state: World | null; ok: boolean }> {
  const { data, error } = await db.from("bellaverse_saves").select("state").eq("user_id", userId).maybeSingle();
  if (error) return { state: null, ok: false };
  return { state: (data?.state as World) ?? null, ok: true };
}

export async function saveWorld(userId: string, state: World) {
  const { error } = await db.from("bellaverse_saves").upsert({ user_id: userId, state, updated_at: new Date().toISOString() });
  return !error;
}

/** How many lights are in her jar, for the Today card. Null until the tables exist or she has played. */
export async function jarCount(userId: string): Promise<number | null> {
  const { state, ok } = await loadWorld(userId).catch(() => ({ state: null, ok: false }));
  if (!ok || !state) return null;
  return Array.isArray(state.lights) ? state.lights.length : 0;
}

export const lanterns = {
  send: async (line: unknown) => (await db.rpc("bellaverse_send_lantern", { p_line: line })).data ?? false,
  next: async () => {
    const r = (await db.rpc("bellaverse_next_lantern")).data?.[0];
    return r ? { line: r.line, at: r.sent_at } : null;
  },
  awake: async () => (await db.rpc("bellaverse_awake_now")).data ?? 0,
};
