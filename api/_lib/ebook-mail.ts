// Bella's "your book is here" email. Used on purchase (webhook) and on "send my link again" (ebook-resend).
import type Stripe from 'stripe';
import { layout } from './emails.js';
import { cleanEmail, sendEmail } from './funnel.js';

export const EBOOK_NAMES: Record<string, string> = { first30: 'The First 30', solids: 'Solids in 7 Days', recipes: 'The Belly Recipe Book' };

export async function sendEbookEmail(session: Stripe.Checkout.Session, again = false) {
  const email = cleanEmail(session.customer_details?.email || session.customer_email);
  const product = session.metadata?.product || '';
  const name = EBOOK_NAMES[product];
  if (!email || !name) { console.log('ebook: missing email or product', session.id); return null; }
  const base = (process.env.LANDING_URL || 'https://meetbelly.com').replace(/\/+$/, '');
  const link = `${base}/api/ebook?sid=${encodeURIComponent(session.id)}`;
  const access = product === 'first30' ? 'meetbelly.com/first30/access' : 'meetbelly.com/access';
  const html = layout({
    preheader: again ? `Here's your link to ${name} again.` : `${name} is yours. Open it tonight, mama.`,
    icon: '',
    eyebrow: again ? 'Your link, again' : 'Your book is here',
    headline: again ? `Right where *you left it.*` : `${name}, *yours.*`,
    paragraphs: again
      ? [product === 'recipes' ? "Here's your recipe book again, mama. Dinner's one tap away." : "Here's your book again, mama. Your ticks are saved on the phone you used."]
      : product === 'recipes'
        ? ["Hi mama, I'm Bella. Sixteen warm bowls, one for every season you're in.", 'Find your chapter, pick one recipe for this week, and make it twice. That’s the whole plan.']
        : ["Hi mama, I'm Bella. One page a day, one warm bowl, one tiny win.", 'Open it on your phone and tick your first day tonight. Your moon starts filling.'],
    features: [
      { icon: '', title: 'Save this email', text: 'The button below is your copy, forever. Any phone, any time.' },
      product === 'recipes'
        ? { icon: '', title: 'Print your favourites', text: 'Every page prints on one sheet. Stick tonight’s recipe on the fridge.' }
        : { icon: '', title: 'Keep it like an app', text: 'Open it, tap Share, then Add to Home Screen.' },
      { icon: '', title: 'Want me at 3am too?', text: 'Belly is free for 7 days at app.meetbelly.com.' },
      ...(!again && product === 'first30'
        ? [{ icon: '', title: 'Warm bowls for the month', text: 'The Belly Recipe Book, $19, one-time: meetbelly.com/recipes' }]
        : []),
      ...(!again && product === 'solids'
        ? [{ icon: '', title: 'After day seven', text: 'Bowls baby can share with you. The Belly Recipe Book, $19, one-time: meetbelly.com/recipes' }]
        : []),
    ],
    cta: { label: `Open ${name}`, url: link },
    note: `Receipt: ${name} · one-time purchase · no subscription. Lost this email? Get your link any time at ${access}`,
    signoff: true,
    footer: { reason: `You're getting this because you bought ${name}.` },
  });
  const text = `Hi mama, it's Bella. ${name} is yours.\n\nOpen it: ${link}\n\nKeep this email, that link is your copy forever. Lost it? ${access}\n\n— Bella, Belly`;
  // Automatic delivery retries share a key; explicit customer resends are independent.
  const providerId = await sendEmail(email, again ? `Your link to ${name}` : `${name} is yours, mama`, html, text,
    again ? {} : { idempotencyKey: `belly-ebook-fulfill/${session.id}` });
  if (!providerId) throw new Error('ebook: email provider returned no message ID');
  return { email, product, name, providerId };
}
