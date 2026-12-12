// 12 décembre 2026 (fil « Parcours et conformité ») : quand la bulle d'aide s'efface parce qu'elle couvrirait un bouton,
// elle reste atteignable au clavier. Constat en production (0328389, téléphone) : le bouton recevait le focus avec une
// opacité de 0, donc un focus invisible. Elle doit redevenir visible tant qu'elle a le focus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

function bubbleDom() {
  const listeners = {}, frames = [];
  const make = tag => {
    const node = { tag, style: {}, attrs: {}, children: [], hidden: false, textContent: '', listeners: {},
      setAttribute(name, value) { node.attrs[name] = String(value); }, getAttribute: name => node.attrs[name] ?? null,
      append(...items) { node.children.push(...items); }, addEventListener(type, fn) { node.listeners[type] = fn; },
      contains(target) { return target === node || node.children.some(child => child.contains?.(target)); }, focus() {},
      getBoundingClientRect: () => ({ left: 330, right: 374, top: 780, bottom: 824, width: 44, height: 44 }) };
    return node;
  };
  const body = make('body');
  // Un bouton de la page toujours sous la bulle.
  const pageButton = { getBoundingClientRect: () => ({ left: 20, right: 370, top: 790, bottom: 838, width: 350, height: 48 }) };
  const document = { documentElement: { lang: 'fr-CA' }, body, activeElement: null, getElementById: () => null, createElement: make,
    addEventListener(type, fn) { listeners[`doc:${type}`] = fn; }, querySelectorAll: () => [pageButton, ...body.children.flatMap(w => w.children)] };
  const context = { document, location: new URL('https://portail.besoinavocat.ca/demande'), URLSearchParams,
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; }, addEventListener: (type, fn) => { listeners[type] = fn; } };
  return { context, document, body, listeners, flush: () => { while (frames.length) frames.shift()(); } };
}

test('the public help bubble stays visible while it has keyboard focus, then steps aside again', async () => {
  const dom = bubbleDom();
  vm.runInNewContext(await read('../public/help-bubble.js'), dom.context);
  dom.flush();
  const wrap = dom.body.children[0];
  const button = wrap.children.find(child => child.tag === 'button');
  assert.ok(button, 'the bubble has its button');
  assert.equal(wrap.style.opacity, '0', 'hidden while a page button is under it');

  dom.document.activeElement = button;
  dom.listeners.focusin();
  dom.flush();
  assert.equal(wrap.style.opacity, '1', 'a focused bubble is never invisible');

  dom.document.activeElement = null;
  dom.listeners.focusout();
  dom.flush();
  assert.equal(wrap.style.opacity, '0', 'once focus leaves, it steps aside again');
  assert.equal(wrap.style.pointerEvents, 'none');
});

test('the portal help dock is not tucked away while its button has keyboard focus', async () => {
  const app = await read('../public/app.js');
  assert.match(app, /if \(!helpMemory\.menuOpen && !guideMemory\.open && document\.activeElement !== fab\) \{/u);
  assert.match(app, /window\.addEventListener\?\.\('focusin', scheduleDockAvoid, true\);/u);
  assert.match(app, /window\.addEventListener\?\.\('focusout', scheduleDockAvoid, true\);/u);
  // Le reste du mécanisme du 8 décembre ne change pas : seule l'opacité bouge.
  assert.match(app, /dock\.classList\.toggle\('is-tucked', covered\)/u);
  const css = await read('../public/styles.css');
  assert.match(css, /\.help-dock\.is-tucked \{ opacity: 0; pointer-events: none; \}/u);
});
