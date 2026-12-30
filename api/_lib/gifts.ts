// Belly gifts: buy The First 30 and/or a year of Belly for a mama, with a note
// and a delivery day. The gifter pays once (no subscription on their card).
// She gets a warm email on the chosen day and opens her gift at /gift/open.
import type Stripe from 'stripe';
import { getStripe, dbSelect, dbInsert, dbUpdate } from './stripe.js';
import { layout, plain, esc } from './emails.js';
import { cleanEmail, sendEmail, findOrCreateUser, magicLinkFor, subscriptionHistory, appUrl } from './funnel.js';

// ------------------------------------------------------------------ catalog
// Prices live on the server only. "both" is simply the two added together.
export type GiftKind = 'first30' | 'year' | 'both';
export const GIFTS: Record<GiftKind, { name: string; cents: number; book: boolean; year: boolean }> = {
  first30: { name: 'The First 30', cents: 2400, book: true, year: false },
  year: { name: 'A year with Bella', cents: 8900, book: false, year: true },
  both: { name: 'The First 30 + a year with Bella', cents: 11300, book: true, year: true },
};
export const isGiftKind = (k: unknown): k is GiftKind => typeof k === 'string' && k in GIFTS;
export const YEAR_DAYS = 365;
export const MAX_DAYS_AHEAD = 120;
export const NOTE_MAX = 280;

// ------------------------------------------------------------------ input cleaning
/** A first name or "Grandma Rose": letters, spaces and simple punctuation, max 40. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[<>*_`\\{}[\]|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return s.length >= 1 ? s : null;
}
/** The note: plain text, keeps line breaks (max 4), max 280 characters. */
export function cleanNote(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/\r\n?/g, '\n')
    .replace(/<3/g, '')
    .replace(/[<>\u0000-\u0009\u000b-\u001f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n').slice(0, 5).join('\n')
    .trim()
    .slice(0, NOTE_MAX);
}

/** Today's date (YYYY-MM-DD) in Los Angeles, where delivery days are counted. */
export function todayPT(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** 'now' or a day from today to 120 days out. Anything else is refused. */
export function cleanDeliverOn(v: unknown, now = new Date()): string | null {
  const today = todayPT(now);
  if (v === 'now' || v === undefined || v === null || v === '') return today;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  if (v < today || v > addDays(today, MAX_DAYS_AHEAD)) return null;
  return v;
}
export const prettyDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** 32 random bytes, url-safe: the only key to her gift page. */
export function newToken(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const isToken = (t: unknown): t is string => typeof t === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(t);

const base = () => (process.env.LANDING_URL || 'https://meetbelly.com').replace(/\/+$/, '');
export const giftLink = (token: string) => `${base()}/gift/open?g=${encodeURIComponent(token)}`;

// ------------------------------------------------------------------ rows
export interface GiftRow {
  id: string;
  token: string;
  stripe_session_id: string;
  kind: GiftKind;
  amount_cents: number;
  from_name: string;
  from_email: string;
  to_name: string;
  to_email: string;
  note: string;
  deliver_on: string;
  status: 'scheduled' | 'sent' | 'opened' | 'claimed';
  receipt_sent_at: string | null;
  sent_at: string | null;
  opened_at: string | null;
  claimed_at: string | null;
  claimed_user_id: string | null;
  premium_until: string | null;
  credited_customer: string | null;
  renew_reminder_sent_at: string | null;
  expired_at: string | null;
  livemode: boolean;
}
export async function giftByToken(token: string): Promise<GiftRow | null> {
  if (!isToken(token)) return null;
  const rows = await dbSelect<GiftRow>(`belly_gifts?select=*&token=eq.${encodeURIComponent(token)}&limit=1`);
  return rows[0] || null;
}
async function giftBySession(id: string): Promise<GiftRow | null> {
  const rows = await dbSelect<GiftRow>(`belly_gifts?select=*&stripe_session_id=eq.${encodeURIComponent(id)}&limit=1`);
  return rows[0] || null;
}
const patch = (id: string, p: Partial<GiftRow>) => dbUpdate(`belly_gifts?id=eq.${id}`, p);

// ------------------------------------------------------------------ emails
const what = (k: GiftKind) =>
  k === 'both' ? 'The First 30 and a year with Bella' : k === 'year' ? 'a year with Bella' : 'The First 30';

/** To her, on the delivery day. Never shows the price. The note waits inside the gift. */
export function recipientEmail(g: Pick<GiftRow, 'from_name' | 'to_name' | 'token'>) {
  const p = {
    preheader: `${g.from_name} wrapped something for you. Open it somewhere cozy.`,
    icon: '',
    eyebrow: 'A gift for you',
    headline: `${g.from_name} sent you *something.*`,
    paragraphs: [
      `Hi ${g.to_name}, I'm Bella.`,
      `${g.from_name} wrapped a little something for your first months as a mama, with a note just for you.`,
      'Find a quiet minute, maybe with a warm cup, and open it.',
    ],
    cta: { label: 'Open your gift', url: giftLink(g.token) },
    signoff: true,
    footer: { reason: `You're getting this because ${g.from_name} sent you a gift from Belly.` },
  };
  return { subject: `${g.from_name} sent you a gift`, html: layout(p), text: plain(p) };
}

/** To the gifter, right after paying. */
export function gifterEmail(g: Pick<GiftRow, 'from_name' | 'to_name' | 'token' | 'kind' | 'amount_cents' | 'deliver_on' | 'note'>, sendsToday: boolean) {
  const day = prettyDay(g.deliver_on);
  const item = GIFTS[g.kind];
  const p = {
    preheader: sendsToday ? `Your gift is on its way to ${g.to_name}.` : `Your gift reaches ${g.to_name} on ${day}.`,
    icon: '',
    eyebrow: 'Your gift is wrapped',
    headline: `Wrapped and *ready.*`,
    paragraphs: [
      `Thank you, ${g.from_name}.`,
      sendsToday
        ? `${g.to_name} is getting her gift by email right now. When she opens it, your note is the first thing she reads.`
        : `${g.to_name} gets her gift by email on the morning of ${day}. When she opens it, your note is the first thing she reads.`,
    ],
    features: [
      { icon: '', title: 'What she gets', text: item.year ? (item.book ? 'The First 30, plus a full year of Belly with Bella, her doula who is awake at 3am.' : 'A full year of Belly with Bella, her doula who is awake at 3am.') : 'The First 30: one page a day for her first month home, with a warm bowl and a tiny win.' },
      { icon: '', title: 'Rather hand it to her yourself?', text: `Her gift opens at this link. Text it, or open it together: ${giftLink(g.token)}` },
      ...(g.note ? [{ icon: '', title: 'Your note', text: g.note.replace(/\n+/g, ' ') }] : []),
    ],
    note: `Receipt: ${esc(item.name)} · $${(g.amount_cents / 100).toFixed(0)} · one-time payment.${item.year ? ' Her year starts the day she opens it and never renews on your card.' : ''}`,
    signoff: true,
    footer: { reason: `You're getting this because you sent a gift from Belly.` },
  };
  return { subject: sendsToday ? `Your gift is on its way to ${g.to_name}` : `Your gift for ${g.to_name} is wrapped`, html: layout(p), text: plain(p) };
}

/** To her, once she opens a year gift: her sign-in link. */
export function yearBegunEmail(toName: string, fromName: string, link: string, until: Date | null) {
  const p = {
    preheader: `Your year with Bella has begun, from ${fromName}.`,
    icon: '',
    eyebrow: 'Your year begins',
    headline: `Your year with Bella, *begun.*`,
    paragraphs: [
      `Welcome, ${toName}. ${fromName} gave you a full year of Belly, and it starts tonight.`,
      'Tap below to open Belly. No password, no card.',
    ],
    features: [
      { icon: '', title: 'Ask me anything', text: 'Day or night, about you or baby. I answer like a doula would.' },
      { icon: '', title: 'Your week, your glow', text: 'Tell me your due date or baby’s birthday and your days fill in.' },
      { icon: '', title: 'Other mamas', text: 'The Mamas circle is always open, even at 3am.' },
    ],
    cta: { label: 'Open Belly', url: link },
    note: until
      ? `Your gift runs until ${until.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. Nothing renews and no card is on file. This sign-in link works once; for a new one go to ${esc(appUrl())}/auth.`
      : `This sign-in link works once; for a new one go to ${esc(appUrl())}/auth.`,
    signoff: true,
    footer: { reason: `You're getting this because you opened a gift from ${fromName} on Belly.` },
  };
  return { subject: 'Your year with Bella has begun', html: layout(p), text: plain(p) };
}

/** Two weeks before a gifted year ends. */
export function renewEmail(toName: string, fromName: string, until: Date) {
  const day = until.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  const p = {
    preheader: `Your year from ${fromName} ends ${day}. Keep me close?`,
    icon: '',
    eyebrow: 'Your gifted year',
    headline: `Keep me *close?*`,
    paragraphs: [
      `Hi ${toName}. The year of Belly ${fromName} gave you ends on ${day}.`,
      'If you want me to stay, you can keep everything, your chats, your journal and your days, for $89 a year. If not, nothing happens and nothing is charged.',
    ],
    cta: { label: 'Keep Belly', url: `${appUrl()}/me?keep=gift` },
    signoff: true,
    footer: { reason: `You're getting this because you have a gifted year of Belly.` },
  };
  return { subject: `Your year from ${fromName} ends ${day}`, html: layout(p), text: plain(p) };
}

// ------------------------------------------------------------------ webhook fulfilment
/** Paid gift checkout → one row, a receipt to the gifter, and her email if it's due today. Safe to retry. */
export async function fulfillGift(session: Stripe.Checkout.Session): Promise<GiftRow> {
  const md = (session.metadata || {}) as Record<string, string>;
  let g = await giftBySession(session.id);
  if (!g) {
    const kind = isGiftKind(md.gift) ? md.gift : null;
    const fromEmail = cleanEmail(session.customer_details?.email || session.customer_email || md.from_email);
    const toEmail = cleanEmail(md.to_email);
    if (!kind || !fromEmail || !toEmail) throw new Error(`gift: incomplete session ${session.id}`);
    try {
      g = await dbInsert<GiftRow>('belly_gifts', {
        token: newToken(),
        stripe_session_id: session.id,
        kind,
        amount_cents: session.amount_total ?? GIFTS[kind].cents,
        from_name: cleanName(md.from_name) || 'Someone who loves you',
        from_email: fromEmail,
        to_name: cleanName(md.to_name) || 'mama',
        to_email: toEmail,
        note: cleanNote(md.note),
        deliver_on: /^\d{4}-\d{2}-\d{2}$/.test(md.deliver_on || '') ? md.deliver_on : todayPT(),
        livemode: session.livemode,
      });
    } catch (e) {
      // Stripe retried at the same moment: read the row the other delivery wrote.
      g = await giftBySession(session.id);
      if (!g) throw e;
    }
  }
  const sendsToday = g.deliver_on <= todayPT();
  if (!g.receipt_sent_at) {
    const m = gifterEmail(g, sendsToday);
    await sendEmail(g.from_email, m.subject, m.html, m.text, { idempotencyKey: `belly-gift-receipt/${g.id}` });
    await patch(g.id, { receipt_sent_at: new Date().toISOString() });
  }
  if (sendsToday && g.status === 'scheduled') await deliverGift(g);
  return g;
}

/** Sends her the gift email (once). */
export async function deliverGift(g: GiftRow) {
  if (g.status !== 'scheduled') return;
  const m = recipientEmail(g);
  await sendEmail(g.to_email, m.subject, m.html, m.text, { idempotencyKey: `belly-gift-deliver/${g.id}` });
  await patch(g.id, { status: 'sent', sent_at: new Date().toISOString() });
}

// ------------------------------------------------------------------ claiming a year
const DAY = 86_400_000;
/**
 * Starts her year. Account is the email the gift was sent to (never a different one),
 * so a forwarded link can only ever help her. If she already pays for Belly, the gift
 * becomes a credit on her Stripe balance, so her next renewal is covered.
 */
export async function claimYear(g: GiftRow): Promise<{ emailHint: string; already: boolean }> {
  const hint = g.to_email.replace(/^(.)[^@]*(@.*)$/, (_m, a: string, d: string) => `${a}•••${d}`);
  if (!GIFTS[g.kind].year) throw new Error('gift: not a year gift');
  const { userId } = await findOrCreateUser(g.to_email, { source: 'gift', qa_account: !g.livemode });
  if (g.status === 'claimed') {
    const m = yearBegunEmail(g.to_name, g.from_name, await magicLinkFor(g.to_email), g.premium_until ? new Date(g.premium_until) : null);
    await sendEmail(g.to_email, m.subject, m.html, m.text);
    return { emailHint: hint, already: true };
  }

  const now = new Date();
  const hist = await subscriptionHistory(userId, g.livemode);
  let until: Date | null = null;
  let credited: string | null = null;
  if (hist.active && hist.customerId) {
    await getStripe().customers.createBalanceTransaction(
      hist.customerId,
      { amount: -g.amount_cents + (GIFTS[g.kind].book ? GIFTS.first30.cents : 0), currency: 'usd', description: `Gift from ${g.from_name}: a year of Belly` },
      { idempotencyKey: `belly-gift-credit/${g.id}` },
    );
    credited = hist.customerId;
  } else {
    const prof = (await dbSelect<{ is_premium: boolean; premium_expires_at: string | null }>(
      `profiles?select=is_premium,premium_expires_at&user_id=eq.${userId}&limit=1`,
    ))[0];
    const current = prof?.is_premium && prof.premium_expires_at ? new Date(prof.premium_expires_at) : null;
    const start = current && current > now ? current : now;
    until = new Date(start.getTime() + YEAR_DAYS * DAY);
    await dbUpdate(`profiles?user_id=eq.${userId}`, {
      is_premium: true,
      ...(prof?.is_premium ? {} : { premium_since: now.toISOString() }),
      premium_expires_at: until.toISOString(),
    });
  }
  await patch(g.id, {
    status: 'claimed',
    claimed_at: now.toISOString(),
    opened_at: g.opened_at || now.toISOString(),
    claimed_user_id: userId,
    premium_until: until ? until.toISOString() : null,
    credited_customer: credited,
  });
  const m = yearBegunEmail(g.to_name, g.from_name, await magicLinkFor(g.to_email), until);
  await sendEmail(g.to_email, m.subject, m.html, m.text, { idempotencyKey: `belly-gift-claim/${g.id}` });
  return { emailHint: hint, already: false };
}

/** What the gift page may show. No emails, no price. */
export function publicView(g: GiftRow) {
  return {
    from: g.from_name,
    to: g.to_name,
    note: g.note,
    book: GIFTS[g.kind].book,
    year: GIFTS[g.kind].year,
    claimed: g.status === 'claimed',
    early: g.status === 'scheduled',
    what: what(g.kind),
  };
}
