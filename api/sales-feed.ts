export const config = { runtime: 'edge' };

// Read-only sales feed for the GoobieVerse dashboard (money in, refunds). No customer details.
// Auth: Bearer = hex HMAC-SHA256(SUPABASE_SERVICE_ROLE_KEY, "goobieverse-sales-feed"). The dashboard already
// holds Belly's service key, so it can sign. Fallback: x-belly-key verified against Supabase (any key format).
import type Stripe from 'stripe';
import { getStripe } from './_lib/stripe.js';

async function expected(): Promise<string> {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!k) return '';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('goobieverse-sales-feed'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Caller proves it holds a Belly Supabase secret/service key (any format) by Supabase accepting it for an admin-only call. */
let why = '';
async function holdsServiceKey(k: string): Promise<boolean> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  if (!url) { why = 'no-url'; return false; }
  if (!/^(sb_secret_|eyJ)/.test(k)) { why = k ? 'key-format' : 'no-key'; return false; }
  const h: Record<string, string> = { apikey: k };
  if (k.startsWith('eyJ')) h.Authorization = `Bearer ${k}`;
  const r = await fetch(`${url}/auth/v1/admin/users?per_page=1`, { headers: h }).catch(() => null);
  why = 'supabase-' + (r ? r.status : 'fetch-failed');
  return !!r && r.ok;
}

const REFUND_LOOKBACK_DAYS = 60;
const REFUND_CHARGE_LIMIT = 100;

async function readRefundSnapshots(stripe: Stripe, days: number, recent: Stripe.Charge[]) {
  // Scan refunds by their own date, not the charge's date. Include non-settled states
  // for discovery so a pending refund that settles later is picked up by subsequent runs.
  const cutoff = Math.floor(Date.now() / 1000) - Math.max(days, REFUND_LOOKBACK_DAYS) * 86400;
  const candidates = new Set(recent.filter(c => c.amount_refunded > 0 && c.livemode).map(c => c.id));
  for await (const refund of stripe.refunds.list({ created: { gte: cutoff }, limit: 100 })) {
    const id = typeof refund.charge === 'string' ? refund.charge : refund.charge?.id;
    if (!id) throw new Error('Stripe refund missing charge identifier');
    candidates.add(id);
    if (candidates.size > REFUND_CHARGE_LIMIT) throw new Error('Stripe refund candidate limit exceeded');
  }
  if (candidates.size > REFUND_CHARGE_LIMIT) throw new Error('Stripe refund candidate limit exceeded');
  const known = new Map(recent.map(c => [c.id, c]));
  const snapshots = [];
  for (const id of candidates) {
    const charge = known.get(id) ?? await stripe.charges.retrieve(id);
    if (charge.livemode !== true || !charge.paid || charge.status !== 'succeeded') continue;
    const checkedAt = new Date().toISOString();
    let settledAmount = 0;
    for await (const refund of stripe.refunds.list({ charge: id, limit: 100 })) {
      if (refund.status !== 'succeeded') continue;
      if (refund.currency !== charge.currency || !Number.isSafeInteger(refund.amount) || refund.amount < 0) {
        throw new Error('Invalid settled Stripe refund');
      }
      settledAmount += refund.amount;
    }
    if (settledAmount > charge.amount) throw new Error('Settled refund exceeds its charge');
    snapshots.push({ charge, settledAmount, checkedAt });
  }
  return snapshots;
}

const feedCharge = (ch: Stripe.Charge) => ({ id: ch.id, amount: ch.amount, refunded: ch.amount_refunded, currency: ch.currency, created: ch.created,
  description: ch.description || ch.calculated_statement_descriptor || null, livemode: ch.livemode });

export default async function handler(req: Request) {
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const key = req.headers.get('x-belly-key') || '';
  if (!same(got, await expected()) && !(await holdsServiceKey(key))) return json({ error: 'unauthorized', why }, 401);
  const params = new URL(req.url).searchParams;
  const refundRead = params.get('refunds') === '1';
  const days = Math.min(90, Math.max(1, Math.floor(Number(params.get('days'))) || 60));
  const since = Math.floor(Date.now() / 1000) - days * 86400;
  const recent: Stripe.Charge[] = [];
  try {
    const stripe = getStripe();
    for await (const ch of stripe.charges.list({ created: { gte: since }, limit: 100 })) {
      if (!ch.paid || ch.status !== 'succeeded') continue;
      if (recent.length >= 500) {
        if (refundRead) throw new Error('Incomplete Stripe charge listing');
        break;
      }
      recent.push(ch);
    }
    const charges = recent.map(feedCharge);
    if (!refundRead) return json({ charges });
    const refundSnapshots = (await readRefundSnapshots(stripe, days, recent))
      .map(({ charge, settledAmount, checkedAt }) => ({ charge: feedCharge(charge), settledAmount, checkedAt }));
    return json({ charges, refundSnapshots, refundCoverageVersion: 1 });
  } catch (e) {
    console.error('sales-feed', e);
    return json({ error: 'stripe unavailable' }, 502);
  }
}
