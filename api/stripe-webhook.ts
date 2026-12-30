export const config = { runtime: 'edge' };

import Stripe from 'stripe';
import { getStripe, dbSelect, dbUpdate, dbUpsert, resolveStripeWebhookSecret } from './_lib/stripe.js';
import { sendEbookEmail } from './_lib/ebook-mail.js';
import { fulfillGift } from './_lib/gifts.js';
import {
  cleanEmail,
  findOrCreateUser,
  magicLinkFor,
  sendEmail,
  signInEmail,
  recoveryEmail,
  metaCapi,
  phCapture,
  phCaptureStrict,
  attrFromMeta,
  stableUuid,
  STAGE_TO_SEASON,
} from './_lib/funnel.js';

// WebCrypto-based signature verification for the edge runtime.
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const ok = () =>
  new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

export default async function handler(req: Request) {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = resolveStripeWebhookSecret();
  if (!secret) {
    console.error('stripe-webhook: STRIPE_WEBHOOK_SECRET is not configured');
    return new Response('Webhook not configured', { status: 500 });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(body, signature, secret, undefined, cryptoProvider);
  } catch (e) {
    console.error('stripe-webhook: signature verification failed:', e);
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session, event);
        break;
      case 'checkout.session.async_payment_succeeded':
        // Delayed payment methods: the session completed earlier as unpaid; deliver now.
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session, event);
        break;
      case 'checkout.session.async_payment_failed':
        await trackPaymentFailed(event.data.object as Stripe.Checkout.Session, event);
        break;
      case 'checkout.session.expired':
        await handleCheckoutExpired(event.data.object as Stripe.Checkout.Session);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.paid':
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_failed':
        console.log('stripe-webhook: payment failed for invoice', (event.data.object as Stripe.Invoice).id);
        break;
      default:
        console.log('stripe-webhook: unhandled event', event.type);
    }
    return ok();
  } catch (e) {
    // Non-2xx so Stripe retries — DB hiccups shouldn't lose the event.
    console.error(`stripe-webhook: handler error for ${event.type}:`, e);
    return new Response('Handler error', { status: 500 });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session, event?: Stripe.Event) {
  // SUBSCRIPTION checkout — sync immediately in case subscription.created
  // raced with (or was delivered after) the success-page polling.
  if (session.mode === 'subscription') {
    if (!session.subscription) return;
    const sub = await getStripe().subscriptions.retrieve(String(session.subscription));
    // The session metadata is the source of truth for userId if the
    // subscription metadata hasn't propagated yet.
    if (!sub.metadata?.userId && session.metadata?.userId) {
      sub.metadata = { ...sub.metadata, userId: session.metadata.userId };
    }
    // Landing-page guest checkout: find/create the account, then sync.
    if (session.metadata?.source === 'funnel') {
      await fulfillFunnel(session, sub);
      return;
    }
    await syncSubscription(sub);
    return;
  }

  // ONE-TIME payment (shop orders)
  if (session.mode !== 'payment') return;
  if (session.payment_status !== 'paid') {
    console.log('stripe-webhook: skipping session, payment_status =', session.payment_status);
    return;
  }
  if (session.metadata?.source === 'ebook' || session.metadata?.source === 'shop' || session.metadata?.source === 'gift') {
    await fulfillOneTime(session, event);
    return;
  }
  const orderId = session.metadata?.orderId;
  if (!orderId) {
    console.log('stripe-webhook: no orderId in checkout session metadata');
    return;
  }

  await dbUpdate(`orders?id=eq.${orderId}`, {
    status: 'paid',
    amount_paid: typeof session.amount_total === 'number' ? session.amount_total / 100 : null,
    paid_at: new Date().toISOString(),
    stripe_session_id: session.id,
  });
  console.log('stripe-webhook: order marked paid:', orderId);
}

async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  if (session.metadata?.source === 'funnel') {
    await recoverFunnelCheckout(session);
    return;
  }
  if (session.mode !== 'payment') return;
  const orderId = session.metadata?.orderId;
  if (!orderId) return;
  await dbUpdate(`orders?id=eq.${orderId}&status=eq.pending_payment`, { status: 'abandoned' });
  console.log('stripe-webhook: order marked abandoned:', orderId);
}

/**
 * Funnel checkout left unfinished (session expired). Mark the order expired and
 * send ONE friendly reminder, unless: no postal address is configured, they
 * opted out, they already started a trial, or they got a reminder this week.
 */
async function recoverFunnelCheckout(session: Stripe.Checkout.Session) {
  const id = encodeURIComponent(session.id);
  const rows = await dbSelect<{ email: string; status: string; trial_days: number; recovery_sent_at: string | null }>(
    `funnel_orders?select=email,status,trial_days,recovery_sent_at&stripe_session_id=eq.${id}&limit=1`,
  );
  const order = rows[0];
  if (!order || order.status !== 'pending') return;
  await dbUpdate(`funnel_orders?stripe_session_id=eq.${id}`, { status: 'expired', updated_at: new Date().toISOString() });

  if (!process.env.MAIL_POSTAL_ADDRESS) {
    console.log('stripe-webhook: recovery email skipped (MAIL_POSTAL_ADDRESS not set)');
    return;
  }
  const email = order.email.toLowerCase();
  const e = encodeURIComponent(email);
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
  const [optedOut, converted, recent] = await Promise.all([
    dbSelect(`email_optouts?select=email&email=eq.${e}&limit=1`),
    dbSelect(`funnel_orders?select=stripe_session_id&email=eq.${e}&status=eq.fulfilled&limit=1`),
    dbSelect(`funnel_orders?select=stripe_session_id&email=eq.${e}&recovery_sent_at=gte.${encodeURIComponent(weekAgo)}&limit=1`),
  ]);
  if (optedOut.length || converted.length || recent.length) return;

  const msg = await recoveryEmail(email, order.trial_days);
  await sendEmail(email, msg.subject, msg.html, msg.text);
  await dbUpdate(`funnel_orders?stripe_session_id=eq.${id}`, { recovery_sent_at: new Date().toISOString() });
  console.log('stripe-webhook: recovery email sent for', session.id);
}

/**
 * On newer Stripe API versions the billing period lives on the subscription
 * item, not the subscription — read whichever is present.
 */
function billingPeriod(sub: Stripe.Subscription): { start: string | null; end: string | null } {
  const item = sub.items?.data?.[0] as unknown as Record<string, unknown> | undefined;
  const legacy = sub as unknown as Record<string, unknown>;
  const start = (item?.current_period_start ?? legacy.current_period_start) as number | undefined;
  const end = (item?.current_period_end ?? legacy.current_period_end) as number | undefined;
  return {
    start: start ? new Date(start * 1000).toISOString() : null,
    end: end ? new Date(end * 1000).toISOString() : null,
  };
}

async function resolveUserId(sub: Stripe.Subscription): Promise<string | null> {
  if (sub.metadata?.userId) return sub.metadata.userId;
  const rows = await dbSelect<{ user_id: string }>(
    `subscriptions?select=user_id&stripe_subscription_id=eq.${sub.id}&limit=1`,
  );
  return rows[0]?.user_id ?? null;
}

async function syncSubscription(sub: Stripe.Subscription) {
  const userId = await resolveUserId(sub);
  if (!userId) {
    console.error('stripe-webhook: no userId for subscription', sub.id);
    return;
  }

  const item = sub.items?.data?.[0];
  const period = billingPeriod(sub);
  const now = new Date().toISOString();

  await dbUpsert(
    'subscriptions',
    {
      user_id: userId,
      stripe_subscription_id: sub.id,
      stripe_customer_id: String(sub.customer),
      product_id: String(item?.price?.product ?? ''),
      price_id: item?.price?.id ?? '',
      status: sub.status,
      current_period_start: period.start,
      current_period_end: period.end,
      cancel_at_period_end: sub.cancel_at_period_end || false,
      // Stripe's livemode flag is ground truth — live events label rows
      // 'production', test-mode deliveries stay 'sandbox'.
      environment: sub.livemode ? 'production' : 'sandbox',
      updated_at: now,
    },
    'stripe_subscription_id',
  );

  const isActive = sub.status === 'active' || sub.status === 'trialing';
  await dbUpdate(`profiles?user_id=eq.${userId}`, {
    is_premium: isActive,
    ...(isActive ? { premium_since: now } : {}),
    premium_expires_at: period.end,
  });
  console.log(`stripe-webhook: subscription ${sub.id} → ${sub.status}, premium=${isActive} for ${userId}`);
}

async function handleSubscriptionDeleted(sub: Stripe.Subscription) {
  await dbUpdate(`subscriptions?stripe_subscription_id=eq.${sub.id}`, {
    status: 'canceled',
    updated_at: new Date().toISOString(),
  });
  const userId = await resolveUserId(sub);
  if (userId) {
    await dbUpdate(`profiles?user_id=eq.${userId}`, { is_premium: false });
    console.log('stripe-webhook: premium removed for', userId);
  }
}

// ======================================================================
// Landing funnel fulfillment (meetbelly.com guest checkout)
// Every step is idempotent so Stripe retries resume where they stopped.
// ======================================================================
interface FunnelOrder {
  stripe_session_id: string;
  email: string;
  variant: string;
  offer: string;
  trial_days: number;
  ebook: boolean;
  stage: string | null;
  anon_id: string | null;
  fbp: string | null;
  fbc: string | null;
  client_ip: string | null;
  client_ua: string | null;
  gpc: boolean | null;
  user_id: string | null;
  magic_link_sent_at: string | null;
  capi_sent_at: string | null;
}

async function fulfillFunnel(session: Stripe.Checkout.Session, sub: Stripe.Subscription) {
  const rows = await dbSelect<FunnelOrder>(
    `funnel_orders?select=*&stripe_session_id=eq.${encodeURIComponent(session.id)}&limit=1`,
  );
  const order = rows[0];
  const email = cleanEmail(session.customer_details?.email || session.customer_email || order?.email);
  if (!email) throw new Error(`funnel: no email on session ${session.id}`);

  // 1) Account — reuse the existing one for this email, never duplicate.
  let userId = session.metadata?.userId || order?.user_id || null;
  let created = false;
  if (!userId) {
    const r = await findOrCreateUser(email, { source: 'funnel', qa_account: !session.livemode });
    userId = r.userId;
    created = r.created;
  }
  if (created && order?.stage && STAGE_TO_SEASON[order.stage]) {
    await dbUpdate(`profiles?user_id=eq.${userId}&season=is.null`, { season: STAGE_TO_SEASON[order.stage] });
  }

  // 2) Tie the subscription to the user (future events resolve by metadata).
  if (sub.metadata?.userId !== userId) {
    await getStripe().subscriptions.update(sub.id, { metadata: { ...sub.metadata, userId } });
    sub.metadata = { ...sub.metadata, userId };
  }
  await syncSubscription(sub);

  const record = {
    user_id: userId,
    stripe_subscription_id: sub.id,
    status: 'fulfilled',
    updated_at: new Date().toISOString(),
    ...(created ? { created_user: true } : {}),
  };
  if (order) {
    await dbUpdate(`funnel_orders?stripe_session_id=eq.${encodeURIComponent(session.id)}`, record);
  } else {
    await dbUpsert(
      'funnel_orders',
      {
        stripe_session_id: session.id,
        email,
        variant: session.metadata?.variant || 'a',
        offer: session.metadata?.offer || 'trial',
        trial_days: 0,
        livemode: session.livemode,
        ...record,
      },
      'stripe_session_id',
    );
  }

  // 3) Magic-link welcome email (once).
  if (!order?.magic_link_sent_at) {
    const link = await magicLinkFor(email);
    const price = sub.items?.data?.[0]?.price;
    const m = signInEmail(link, {
      welcome: true,
      trialDays: order?.trial_days || undefined,
      plan: price?.unit_amount
        ? {
            trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
            amount: price.unit_amount / 100,
            interval: price.recurring?.interval || 'year',
          }
        : undefined,
    });
    await sendEmail(email, m.subject, m.html, m.text);
    await dbUpdate(`funnel_orders?stripe_session_id=eq.${encodeURIComponent(session.id)}`, {
      magic_link_sent_at: new Date().toISOString(),
    });
  }

  // 4) Analytics. Meta: allow-listed fields only, no stage/product.
  if (!order?.capi_sent_at) {
    const trial = (order?.trial_days ?? 1) > 0;
    if (!order?.gpc) {
      await metaCapi({
        eventName: trial ? 'StartTrial' : 'Purchase',
        eventId: `trial_${session.id}`,
        email,
        ip: order?.client_ip,
        ua: order?.client_ua,
        fbp: order?.fbp,
        fbc: order?.fbc,
        value: trial ? 0 : (session.amount_total ?? 0) / 100,
        currency: 'USD',
      });
    }
    if (order?.anon_id) {
      await phCapture('$create_alias', userId, { alias: order.anon_id });
    }
    await phCapture('funnel_trial_started', userId, {
      variant: order?.variant,
      offer: order?.offer,
      trial_days: order?.trial_days,
      path: order?.stage,
      livemode: session.livemode,
    });
    await dbUpdate(`funnel_orders?stripe_session_id=eq.${encodeURIComponent(session.id)}`, {
      capi_sent_at: new Date().toISOString(),
    });
  }
  console.log(`stripe-webhook: funnel session ${session.id} fulfilled for ${userId} (created=${created})`);
}

/** First real charge after a funnel trial → Purchase (Meta) + PostHog. */
async function handleInvoicePaid(inv: Stripe.Invoice) {
  if (!inv.amount_paid || inv.amount_paid <= 0) return;
  const raw = inv as unknown as {
    subscription?: string | { id: string } | null;
    parent?: { subscription_details?: { subscription?: string | { id: string } } };
  };
  const subRef = raw.parent?.subscription_details?.subscription ?? raw.subscription;
  const subId = typeof subRef === 'string' ? subRef : subRef?.id;
  if (!subId) return;
  const rows = await dbSelect<FunnelOrder>(
    `funnel_orders?select=*&stripe_subscription_id=eq.${encodeURIComponent(subId)}&limit=1`,
  );
  const order = rows[0];
  if (!order) return; // not a funnel subscription
  if (!order.gpc) {
    await metaCapi({
      eventName: 'Purchase',
      eventId: `purchase_${inv.id}`,
      email: order.email,
      ip: order.client_ip,
      ua: order.client_ua,
      fbp: order.fbp,
      fbc: order.fbc,
      value: inv.amount_paid / 100,
      currency: 'USD',
    });
  }
  if (order.user_id) {
    await phCapture('funnel_subscription_paid', order.user_id, {
      variant: order.variant,
      amount: inv.amount_paid / 100,
      billing_reason: inv.billing_reason,
    });
  }
}


// ======================================================================
// E-book delivery (meetbelly.com/first30 guest checkout)
// ======================================================================
/*
 * One-time orders (e-books, shop). Durable ledger = the Checkout Session's own metadata:
 *   bx_fulfilled=1  email/ship notice accepted    bx_tracked=1  order_paid acknowledged by PostHog
 *   bx_email_id     Resend receipt ID for new e-book deliveries; not proof of inbox delivery
 * The durable markers prevent repeats after confirmation. A stable Resend key also
 * deduplicates concurrent e-book sends or marker failures within its 24-hour window.
 * Older unmarked attempts may require provider reconciliation before replay. If tracking is not
 * acknowledged we throw → webhook returns 500 → Stripe retries for up to 3 days.
 * Unacked orders are also findable later: paid sessions without bx_tracked=1.
 */
async function markSession(id: string, patch: Record<string, string>) {
  await getStripe().checkout.sessions.update(id, { metadata: patch });
}

async function fulfillOneTime(evSession: Stripe.Checkout.Session, event?: Stripe.Event) {
  const session = await getStripe().checkout.sessions.retrieve(evSession.id);
  if (session.payment_status !== 'paid') return;
  const md = (session.metadata || {}) as Record<string, string>;
  // Verified payment-confirmation time: the signed event that reported it paid.
  const paidAt = md.bx_paid_at || new Date((event?.created ?? Math.floor(Date.now() / 1000)) * 1000).toISOString();
  if (!md.bx_paid_at) await markSession(session.id, { bx_paid_at: paidAt });

  if (md.bx_fulfilled !== '1') {
    if (md.source === 'ebook') {
      const emailId = await deliverEbook(session);
      await markSession(session.id, { bx_fulfilled: '1', bx_email_id: emailId });
    } else if (md.source === 'gift') {
      // Row + gifter receipt + her email if it's due today. Each step is idempotent.
      await fulfillGift(session);
      await markSession(session.id, { bx_fulfilled: '1' });
    } else {
      await notifyShopOrder(session);
      await markSession(session.id, { bx_fulfilled: '1' });
    }
  }
  if (md.bx_tracked !== '1') {
    await trackPaidOrder(session, md.source === 'ebook' ? 'ebook' : md.source === 'gift' ? 'gift' : 'shop', paidAt, event?.id);
    await markSession(session.id, { bx_tracked: '1' });
  }
}

function orderProps(session: Stripe.Checkout.Session) {
  const a = attrFromMeta(session.metadata as Record<string, string>);
  return {
    distinct: a.anon_id || `stripe_${session.id}`,
    props: {
      $process_person_profile: false,
      product: session.metadata?.product || session.metadata?.sku || '',
      stripe_session: session.id,
      livemode: session.livemode,
      is_qa: a.qa === '1',
      attributed: !!(a.utm_source || a.fbclid),
      utm_source: a.utm_source || null, utm_medium: a.utm_medium || null, utm_campaign: a.utm_campaign || null,
      utm_content: a.utm_content || null, utm_term: a.utm_term || null, has_fbclid: !!a.fbclid,
      ref_host: a.ref_host || null, landing: a.landing || null, first_campaign: a.first_campaign || null,
      checkout_created_at: new Date(session.created * 1000).toISOString(),
    },
  };
}

/** Paid order → PostHog, timestamped at verified payment confirmation. Never sent to Meta. */
async function trackPaidOrder(session: Stripe.Checkout.Session, kind: 'ebook' | 'shop' | 'gift', paidAt: string, eventId?: string) {
  const { distinct, props } = orderProps(session);
  await phCaptureStrict('order_paid', distinct, {
    ...props,
    kind,
    revenue: typeof session.amount_total === 'number' ? session.amount_total / 100 : null,
    currency: (session.currency || 'usd').toUpperCase(),
    promo_code: session.metadata?.code || null,
    payment_confirmed_at: paidAt,
    ingested_at: new Date().toISOString(),
    stripe_event: eventId || null,
  }, { uuid: await stableUuid(`order_paid:${session.id}`), timestamp: paidAt });
}

/** Delayed payment failed → non-revenue event. No side effects, so a throw just means Stripe retries. */
async function trackPaymentFailed(session: Stripe.Checkout.Session, event: Stripe.Event) {
  const src = session.metadata?.source;
  if (src !== 'ebook' && src !== 'shop' && src !== 'funnel' && src !== 'gift') return;
  const { distinct, props } = orderProps(session);
  const at = new Date(event.created * 1000).toISOString();
  await phCaptureStrict('order_payment_failed', distinct, {
    ...props, kind: src, revenue: 0, failed_at: at, ingested_at: new Date().toISOString(), stripe_event: event.id,
  }, { uuid: await stableUuid(`order_payment_failed:${session.id}`), timestamp: at });
}

async function deliverEbook(session: Stripe.Checkout.Session) {
  const sent = await sendEbookEmail(session);
  if (!sent) throw new Error('ebook: paid session missing a valid recipient or known product');
  await dbUpsert('funnel_leads', { email: sent.email, kind: 'ebook_purchase', product_key: sent.product, variant: 'a', stage: null, anon_id: null }, 'email,kind,product_key').catch((e) => console.error('ebook lead', e));
  console.log('ebook email accepted', sent.product, session.id);
  return sent.providerId;
}

/** Landing-feed shop order paid → email the owner everything needed to pack and ship it. */
async function notifyShopOrder(session: Stripe.Checkout.Session) {
  const s = session as any;
  const ship = s.collected_information?.shipping_details || s.shipping_details || {};
  const a = ship.address || {};
  const addr = [ship.name, a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(' '), a.country].filter(Boolean).join('\n');
  let lines = session.metadata?.item || session.metadata?.sku || 'item';
  try {
    const li = await getStripe().checkout.sessions.listLineItems(session.id, { limit: 20 });
    lines = li.data.map((l) => `${l.quantity} × ${l.description}`).join('\n') || lines;
  } catch (e) { console.error('shop line items', e); }
  const total = typeof session.amount_total === 'number' ? `$${(session.amount_total / 100).toFixed(2)}` : '';
  const email = session.customer_details?.email || session.customer_email || '';
  const phone = session.customer_details?.phone || '';
  const text = `New Belly shop order ${total}\n\n${lines}\n\nShip to:\n${addr}\n\n${email}${phone ? ' · ' + phone : ''}\nStripe session: ${session.id}`;
  const to = process.env.SHOP_ORDER_NOTIFY || 'orel.shemen@gmail.com';
  await sendEmail(to, `🫖 New Belly order ${total} — ship it`, `<pre style="font:14px/1.5 ui-monospace,monospace">${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</pre>`, text);
  if (email) {
    await dbUpsert('funnel_leads', { email, kind: 'shop_purchase', product_key: session.metadata?.sku || '', variant: 'a', stage: null, anon_id: null }, 'email,kind,product_key')
      .catch((e) => console.error('shop lead', e));
  }
}
