import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const core = read('site/wp-content/plugins/cookieadmin/assets/js/consent.js');
const adapter = read('overrides/assets/consent-local.js');
const key = 'cookieadmin_consent';

// Run the mirrored cookie interceptor, parser, click dispatcher and category restorer against one simulated browser.
function visit({ cookie = '', gpc = false, blocked = false } = {}) {
  const jar = new Map(cookie ? [[key, cookie]] : []);
  const writes = [], releases = [], controls = new Map(), callbacks = {};
  const accept = {};
  const frame = { dataset: { cookieadminSrc: '/embed' }, removeAttribute() {}, replaceWith: () => releases.push('revoke-frame') };
  const media = {
    dataset: { cookieadminCategory: 'functional' }, querySelector: () => frame,
    cloneNode() { return { dataset: this.dataset }; },
    replaceWith: () => releases.push('frame'),
  };
  const toggles = ['functional', 'analytics', 'marketing'].map((name) => {
    const input = { id: 'cookieadmin-' + name };
    controls.set(input.id, input);
    return { children: [input] };
  });
  class Document {
    get cookie() { return Array.from(jar, ([name, value]) => name + '=' + value).join('; '); }
    set cookie(line) {
      if (blocked) throw new Error('Storage disabled');
      writes.push(line);
      const [name, value] = line.split(';')[0].split('=');
      if (value) jar.set(name, value);
      else jar.delete(name);
    }
    getElementById(id) { return controls.get(id); }
    querySelectorAll(selector) {
      if (selector === '.cookieadmin_toggle') return toggles;
      if (selector === '.cookieadmin_accept_btn') return [accept];
      if (selector === '.cookieadmin-content-blocker') return [media];
      if (selector.startsWith('script[type="text/plain"]')) releases.push(selector.match(/category="([^"]+)"/)[1]);
      return [];
    }
    addEventListener(type, fn) { callbacks[type] = fn; }
  }
  function unexpected() { throw new Error('Consent cannot use the network'); }
  const context = createContext({
    Document, document: new Document(), location: { protocol: 'https:' },
    navigator: { globalPrivacyControl: gpc, sendBeacon: unexpected },
    XMLHttpRequest: unexpected, fetch: unexpected,
    cookieadmin_policy: { cookieadmin_days: '365', categorized_cookies: { metric: { category: 'analytics' } } },
    addEventListener(type, fn) { callbacks[type] = fn; },
  });
  context.window = context;
  runInContext(core, context);
  // Only fire the adapter's readiness hook. The core's full banner renderer needs a browser.
  runInContext(adapter, context);
  callbacks.DOMContentLoaded();
  return {
    jar, writes, releases, accept, controls, context, callbacks,
    save: (choice) => context.cookieadmin_set_consent(choice, '365'),
    cookie: () => jar.get(key), action: () => JSON.parse(JSON.stringify(context.cookieadmin_is_consent.action ?? null)),
  };
}

test('first visit waits for a choice, refuses optional cookies and never sends an identifier', () => {
  const page = visit();
  assert.equal(page.action(), null);
  page.context.document.cookie = 'metric=1';
  assert.equal(page.jar.has('metric'), false);
  assert.deepEqual(page.writes, []);
  assert.deepEqual(page.releases, []);
  page.save({ reject: 'true' });
  assert.deepEqual(JSON.parse(decodeURIComponent(page.cookie())), { reject: 'true' });
  assert.match(page.writes.at(-1), /Max-Age=31536000; Path=\/; SameSite=Lax; Secure$/);
  const next = visit({ cookie: page.cookie() });
  assert.deepEqual(next.action(), { reject: 'true' });
  assert.deepEqual(next.releases, []);
  assert.deepEqual(next.writes, []);
});

test('grant all, reload, then withdraw using the same core handler', () => {
  const page = visit();
  page.save({ accept: 'true' });
  assert.deepEqual(page.releases, ['functional', 'analytics', 'marketing', 'frame']);
  const next = visit({ cookie: page.cookie() });
  assert.deepEqual(next.action(), { accept: 'true' });
  assert.deepEqual(next.releases, page.releases);
  next.context.document.cookie = 'metric=1';
  assert.equal(next.jar.get('metric'), '1');
  next.jar.set('unrelated', 'untouched');
  next.save({ reject: 'true' });
  assert.equal(next.jar.has('metric'), false);
  assert.equal(next.jar.get('unrelated'), 'untouched');
  assert.equal(next.releases.at(-1), 'revoke-frame');
  next.context.document.cookie = 'metric=1';
  assert.equal(next.jar.has('metric'), false);
  assert.deepEqual(visit({ cookie: next.cookie() }).releases, []);
});

test('only explicitly selected categories are restored, including after reload', () => {
  const page = visit();
  page.save({ analytics: true, marketing: 'false', functional: 'false', unknown: true, consent: 'old' });
  assert.deepEqual(page.releases, ['analytics']);
  page.context.document.cookie = 'metric=1';
  assert.equal(page.jar.get('metric'), '1');
  const next = visit({ cookie: page.cookie() });
  assert.deepEqual(next.action(), { analytics: 'true' });
  assert.deepEqual(next.releases, ['analytics']);
  assert.equal(next.controls.get('cookieadmin-marketing').checked, false);
});

test('Global Privacy Control takes priority over a previous grant, a new click and history restore', () => {
  const old = JSON.stringify({ accept: 'true', consent: 'old' });
  const page = visit({ cookie: old, gpc: true });
  assert.equal(page.accept.disabled, true);
  assert.equal(page.controls.get('cookieadmin-analytics').disabled, true);
  assert.deepEqual(page.action(), { reject: 'true' });
  assert.equal(page.save({ accept: 'true' }), false);
  page.jar.set(key, old);
  page.callbacks.pageshow({ persisted: true });
  assert.deepEqual(page.releases, []);
  assert.deepEqual(visit({ cookie: page.cookie() }).action(), { reject: 'true' });
  assert.deepEqual(visit({ gpc: true }).writes, []);
});

test('malformed cookies and denied storage cannot authorize optional content', () => {
  for (const cookie of ['%zz', '[]', '{"accept":"false"}', '{"accept":true,"reject":true}', '{"unknown":"true"}']) {
    assert.deepEqual(visit({ cookie }).releases, []);
  }
  const page = visit({ blocked: true });
  assert.equal(page.save({ accept: true }), false);
  assert.deepEqual(page.action(), { reject: 'true' });
  assert.deepEqual(page.releases, []);
});
