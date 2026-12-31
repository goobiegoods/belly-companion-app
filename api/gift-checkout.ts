export const config = { runtime: 'edge' };

// Buy Belly as a gift: one-time payment, no subscription on the gifter's card.
// Price comes from the server catalog; the note, names and delivery day ride in
// the Checkout Session metadata and become a belly_gifts row once Stripe says paid.
import { getStripe } from './_lib/stripe.js';
import { cleanEmail, checkoutAllowed, originAllowed, limited, clientIp, fjson, landingUrl, cleanAttr } from './_lib/funnel.js';
import { GIFTS, isGiftKind, cleanName, cleanNote, cleanDeliverOn, prettyDay, todayPT } from './_lib/gifts.js';

export default async function handler(req: Request) {
  if (req.method !== 'POST') return fjson({ error: 'Method not allowed' }, 405);
  if (!originAllowed(req)) return fjson({ error: 'Forbidden' }, 403);
  if (limited(`gift:${clientIp(req)}`, 10)) return fjson({ error: 'Too many tries. Give it a minute.' }, 429);
  const allowed = checkoutAllowed();
  if (allowed.ok === false) return fjson({ error: 'Checkout is unavailable right now.', code: allowed.reason }, 503);

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isGiftKind(b.gift)) return fjson({ error: 'Choose a gift.', code: 'gift' }, 400);
  const toName = cleanName(b.toName);
  const fromName = cleanName(b.fromName);
  const toEmail = cleanEmail(b.toEmail);
  const fromEmail = cleanEmail(b.fromEmail);
  const note = cleanNote(b.note);
  const deliverOn = cleanDeliverOn(b.deliverOn);
  if (!toName) return fjson({ error: 'Add her name.', code: 'toName' }, 400);
  if (!toEmail) return fjson({ error: 'Add her email.', code: 'toEmail' }, 400);
  if (!fromName) return fjson({ error: 'Add your name.', code: 'fromName' }, 400);
  if (!fromEmail) return fjson({ error: 'Add your email for the receipt.', code: 'fromEmail' }, 400);
  if (!deliverOn) return fjson({ error: 'Pick a date within the next 120 days.', code: 'deliverOn' }, 400);
  if (toEmail === fromEmail) return fjson({ error: 'That’s your email. Add hers instead.', code: 'toEmail' }, 400);

  const item = GIFTS[b.gift];
  const now = deliverOn === todayPT();
  try {
    const base = landingUrl(req);
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          unit_amount: item.cents,
          product_data: {
            name: `Gift: ${item.name}`,
            description: now ? `For ${toName}, emailed today` : `For ${toName}, emailed ${prettyDay(deliverOn)}`,
          },
        },
        quantity: 1,
      }],
      customer_email: fromEmail,
      customer_creation: 'always',
      success_url: `${base}/gift/sent.html?sid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/gift?g=${b.gift}&checkout=cancelled`,
      metadata: {
        source: 'gift', product: `gift_${b.gift}`, gift: b.gift,
        to_name: toName, to_email: toEmail, from_name: fromName, from_email: fromEmail,
        note, deliver_on: deliverOn, ...cleanAttr(b.attr),
      },
      payment_intent_data: { metadata: { source: 'gift', product: `gift_${b.gift}` } },
      custom_text: { submit: { message: item.year
        ? 'One-time payment. Her 12 months start when she opens the gift, and nothing renews on your card.'
        : 'One-time payment. The book is hers to keep.' } },
    });
    return fjson({ url: session.url });
  } catch (e) {
    console.error('gift-checkout error:', e);
    return fjson({ error: 'Checkout is unavailable right now. Please try again.' }, 500);
  }
}
