export const config = { runtime: 'edge' };

// Her gift page talks to this.
//   GET  /api/gift?g=TOKEN            → what to show (names, note, what's inside). No emails, no price.
//   GET  /api/gift?sid=cs_...         → the gifter's thank-you page: her link, once Stripe says paid.
//   POST /api/gift { g, action:'open' }  → marks it opened (the unwrap happened)
//   POST /api/gift { g, action:'claim' } → starts her year, emails her a sign-in link
import { getStripe } from './_lib/stripe.js';
import { fjson, limited, clientIp, originAllowed } from './_lib/funnel.js';
import { giftByToken, publicView, claimYear, fulfillGift, giftLink, GIFTS, prettyDay, todayPT } from './_lib/gifts.js';
import { dbUpdate } from './_lib/stripe.js';

export default async function handler(req: Request) {
  const ip = clientIp(req);
  if (limited(`giftview:${ip}`, 30)) return fjson({ error: 'Too many tries. Give it a minute.' }, 429);
  try {
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const sid = url.searchParams.get('sid') || '';
      if (sid) {
        if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sid)) return fjson({ error: 'bad link' }, 400);
        const s = await getStripe().checkout.sessions.retrieve(sid);
        if (s.metadata?.source !== 'gift') return fjson({ error: 'not found' }, 404);
        if (s.payment_status !== 'paid') return fjson({ pending: true });
        // The webhook usually got here first; if not, this makes the same row (idempotent).
        const g = await fulfillGift(s);
        return fjson({
          to: g.to_name, from: g.from_name, what: GIFTS[g.kind].name,
          today: g.deliver_on <= todayPT(), day: prettyDay(g.deliver_on), link: giftLink(g.token),
        });
      }
      const g = await giftByToken(url.searchParams.get('g') || '');
      if (!g) return fjson({ error: 'We couldn’t find that gift.' }, 404);
      return fjson(publicView(g));
    }
    if (req.method !== 'POST') return fjson({ error: 'Method not allowed' }, 405);
    if (!originAllowed(req)) return fjson({ error: 'Forbidden' }, 403);
    const b = (await req.json().catch(() => ({}))) as { g?: string; action?: string };
    const g = await giftByToken(String(b.g || ''));
    if (!g) return fjson({ error: 'We couldn’t find that gift.' }, 404);
    if (b.action === 'open') {
      if (!g.opened_at && g.status !== 'scheduled') await dbUpdate(`belly_gifts?id=eq.${g.id}`, { opened_at: new Date().toISOString(), status: g.status === 'claimed' ? 'claimed' : 'opened' });
      return fjson({ ok: true });
    }
    if (b.action === 'claim') {
      if (!GIFTS[g.kind].year) return fjson({ error: 'This gift is a book. Tap Open your book.' }, 400);
      if (limited(`giftclaim:${g.id}`, 3, 10 * 60_000)) return fjson({ error: 'I just sent your link. Check your email in a minute.' }, 429);
      const r = await claimYear(g);
      return fjson({ ok: true, ...r });
    }
    return fjson({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('gift error:', e);
    return fjson({ error: 'Something went wrong. Try again in a minute.' }, 500);
  }
}
