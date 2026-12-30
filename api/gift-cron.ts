export const config = { runtime: 'edge' };

import { dbSelect, dbUpdate, json } from './_lib/stripe.js';
import { sendEmail, subscriptionHistory } from './_lib/funnel.js';
import { deliverGift, renewEmail, todayPT, type GiftRow } from './_lib/gifts.js';

/**
 * Daily, 8am Pacific (vercel.json crons). Vercel sends "Authorization: Bearer $CRON_SECRET".
 *  1. Send gifts whose delivery day has come.
 *  2. Two weeks before a gifted year ends, one "keep me close?" email.
 *  3. When a gifted year ends and she hasn't joined or been gifted more, Belly closes gently.
 */
export default async function handler(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Not found', { status: 404 });
  const out = { delivered: 0, reminded: 0, expired: 0, errors: [] as string[] };
  const err = (id: string, e: unknown) => out.errors.push(`${id}: ${(e as Error).message.slice(0, 160)}`);
  const now = new Date();

  const due = await dbSelect<GiftRow>(`belly_gifts?select=*&status=eq.scheduled&deliver_on=lte.${todayPT(now)}&order=deliver_on.asc&limit=40`);
  for (const g of due) {
    try { await deliverGift(g); out.delivered++; } catch (e) { err(g.id, e); }
  }

  const soon = new Date(now.getTime() + 14 * 86_400_000).toISOString();
  const remind = await dbSelect<GiftRow>(
    `belly_gifts?select=*&premium_until=lte.${soon}&premium_until=gt.${now.toISOString()}&renew_reminder_sent_at=is.null&expired_at=is.null&limit=40`,
  );
  for (const g of remind) {
    try {
      const later = await dbSelect<{ id: string }>(`belly_gifts?select=id&claimed_user_id=eq.${g.claimed_user_id}&premium_until=gt.${encodeURIComponent(g.premium_until || '')}&limit=1`);
      const hist = g.claimed_user_id ? await subscriptionHistory(g.claimed_user_id, g.livemode) : { active: false };
      if (!later.length && !hist.active) {
        const m = renewEmail(g.to_name, g.from_name, new Date(g.premium_until!));
        await sendEmail(g.to_email, m.subject, m.html, m.text, { idempotencyKey: `belly-gift-renew/${g.id}` });
        out.reminded++;
      }
      await dbUpdate(`belly_gifts?id=eq.${g.id}`, { renew_reminder_sent_at: now.toISOString() });
    } catch (e) { err(g.id, e); }
  }

  const ended = await dbSelect<GiftRow>(`belly_gifts?select=*&premium_until=lte.${now.toISOString()}&expired_at=is.null&limit=40`);
  for (const g of ended) {
    try {
      const later = await dbSelect<{ id: string }>(`belly_gifts?select=id&claimed_user_id=eq.${g.claimed_user_id}&premium_until=gt.${now.toISOString()}&limit=1`);
      const hist = g.claimed_user_id ? await subscriptionHistory(g.claimed_user_id, g.livemode) : { active: false };
      if (g.claimed_user_id && !later.length && !hist.active) {
        // Only close if nothing else extended it since (a subscription sync would have moved premium_expires_at).
        await dbUpdate(`profiles?user_id=eq.${g.claimed_user_id}&premium_expires_at=lte.${now.toISOString()}`, { is_premium: false });
        out.expired++;
      }
      await dbUpdate(`belly_gifts?id=eq.${g.id}`, { expired_at: now.toISOString() });
    } catch (e) { err(g.id, e); }
  }

  console.log('gift-cron', JSON.stringify(out));
  return json(out);
}
