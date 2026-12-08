// Run with Node 24: node --experimental-vm-modules --test tests/ebook-fulfillment.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { SourceTextModule, createContext } from 'node:vm';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const fixtureSources = Object.fromEntries([
  'api/stripe-webhook.ts', 'api/_lib/funnel.ts', 'api/_lib/ebook-mail.ts',
].map(path => [path, read(path)]));

async function fixture(overrides = {}) {
  const state = {
    session: { id: 'cs_test_fixture_123', mode: 'payment', payment_status: 'paid', created: 1700000000, livemode: false,
      amount_total: 2400, currency: 'usd', customer_details: { email: 'qa@example.test' },
      metadata: { source: 'ebook', product: 'first30' } },
    patches: [], sends: [], captures: [], accepted: new Map(), failMarker: false, invalidReceipt: false, ...overrides,
  };
  const context = createContext({
    URL, Request, Response, TextEncoder, crypto, Date, structuredClone, state,
    process: { env: { RESEND_API_KEY: 'fixture', POSTHOG_KEY: 'fixture', POSTHOG_HOST: 'https://posthog.example.test' } },
    console: { log() {}, error() {} },
    async fetch(url, options) {
      if (url === 'https://api.resend.com/emails') {
        const key = options.headers['Idempotency-Key'];
        state.sends.push(key);
        if (state.invalidReceipt) return Response.json({});
        if (key && !state.accepted.has(key)) state.accepted.set(key, 'provider-id');
        return Response.json({ id: key ? state.accepted.get(key) : 'manual-resend-id' });
      }
      if (url === 'https://posthog.example.test/capture/') {
        state.captures.push(JSON.parse(options.body));
        return Response.json({});
      }
      throw Error('Unexpected network destination: ' + url);
    },
  });
  const stubs = {
    stripe: `export default class Stripe { static createSubtleCryptoProvider() {} }`,
    'api/_lib/emails.ts': `export const layout = () => '<html>test</html>'; export const recovery = () => ({});`,
    'api/_lib/stripe.ts': `
      export const resolveStripeWebhookSecret = () => 'fixture';
      export const dbSelect = async () => []; export const dbRpc = async () => {};
      export const dbUpdate = async () => {}; export const dbUpsert = async () => {};
      export const isProductionDeploy = () => false;
      export const getStripe = () => ({
        webhooks: { async constructEventAsync() { return { id: 'evt_fixture', type: 'checkout.session.completed',
          created: 1700000001, data: { object: structuredClone(state.session) } }; } },
        checkout: { sessions: {
          async retrieve() { return structuredClone(state.session); },
          async update(id, {metadata}) {
            state.patches.push(metadata);
            if (metadata.bx_fulfilled && state.failMarker) { state.failMarker = false; throw Error('marker failed'); }
            Object.assign(state.session.metadata, metadata);
          }
        } }
      });`,
  };
  const modules = new Map();
  const get = (id) => {
    if (!modules.has(id)) {
      if (!(id in stubs) && !(id in fixtureSources)) throw Error('Unexpected import ' + id);
      modules.set(id, new SourceTextModule(stubs[id] ?? stripTypeScriptTypes(fixtureSources[id]), { context, identifier: id }));
    }
    return modules.get(id);
  };
  const module = get('api/stripe-webhook.ts');
  await module.link((specifier, owner) => get(specifier === 'stripe' ? specifier :
    new URL(specifier.replace(/\.js$/, '.ts'), 'https://fixture.example/' + owner.identifier).pathname.slice(1)));
  await module.evaluate();
  const trigger = () => module.namespace.default(new Request('https://fixture.example/api/stripe-webhook', {
    method: 'POST', headers: { 'stripe-signature': 'fixture' }, body: '{}',
  }));
  return { state, trigger, sendEbookEmail: get('api/_lib/ebook-mail.ts').namespace.sendEbookEmail };
}

test('paid e-book records provider acceptance and does not send again on retry', async () => {
  const { state, trigger } = await fixture();
  assert.equal((await trigger()).status, 200);
  assert.equal(state.session.metadata.bx_fulfilled, '1');
  assert.equal(state.session.metadata.bx_email_id, 'provider-id');
  assert.equal(state.session.metadata.bx_tracked, '1');
  assert.equal((await trigger()).status, 200);
  assert.equal(state.sends.length, 1);
  assert.equal(state.captures.length, 1);
});
test('missing email and unknown product both leave fulfillment unmarked', async () => {
  for (const mutate of [(s) => { s.customer_details = {}; }, (s) => { s.metadata.product = 'unknown'; }]) {
    const { state, trigger } = await fixture();
    mutate(state.session);
    assert.equal((await trigger()).status, 500);
    assert.equal(state.session.metadata.bx_fulfilled, undefined);
    assert.equal(state.sends.length, 0);
    assert.equal(state.captures.length, 0);
  }
});
test('an OK provider response without a message ID is not fulfillment', async () => {
  const { state, trigger } = await fixture({ invalidReceipt: true });
  assert.equal((await trigger()).status, 500);
  assert.equal(state.session.metadata.bx_fulfilled, undefined);
});
test('confirmation-write failure reuses the same provider idempotency key', async () => {
  const { state, trigger, sendEbookEmail } = await fixture({ failMarker: true });
  assert.equal((await trigger()).status, 500);
  assert.equal((await trigger()).status, 200);
  assert.equal(state.sends.length, 2);
  assert.ok(state.sends[0]);
  assert.equal(state.sends[0], state.sends[1]);
  assert.equal(state.accepted.size, 1);
  assert.equal(state.session.metadata.bx_email_id, 'provider-id');
  await sendEbookEmail(state.session, true);
  assert.equal(state.sends.at(-1), undefined);
});
test('unpaid session does not send or track', async () => {
  const { state, trigger } = await fixture();
  state.session.payment_status = 'unpaid';
  assert.equal((await trigger()).status, 200);
  assert.equal(state.sends.length, 0);
  assert.equal(state.captures.length, 0);
  assert.equal(state.patches.length, 0);
});
