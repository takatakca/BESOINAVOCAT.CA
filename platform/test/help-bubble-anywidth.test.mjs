// 11 décembre 2026 : la bulle publique (#ba-help-bubble) se retire aussi quand la page dessine ses boutons en différé,
// sans attendre un défilement — /invitation charge le dossier puis affiche « Quitter le dossier » sous la bulle
// (constat de la preuve LIVE du 11 décembre, fenêtre de 1107 px).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');

function guestDom() {
  const frames = [];
  let observer = null;
  const make = tag => {
    const node = { tag, style: {}, attrs: {}, children: [], hidden: false, textContent: '', listeners: {},
      setAttribute(name, value) { node.attrs[name] = String(value); }, getAttribute: name => node.attrs[name] ?? null,
      append(...items) { node.children.push(...items); }, addEventListener(type, fn) { node.listeners[type] = fn; },
      contains(target) { return target === node || node.children.some(child => child.contains?.(target)); }, focus() {},
      getBoundingClientRect: () => ({ left: 1045, right: 1089, top: 780, bottom: 824, width: 44, height: 44 }) };
    return node;
  };
  const body = make('body');
  // Le bouton « Quitter le dossier » n'existe pas encore au chargement : invitation.js le dessine après son fetch.
  const lateButton = { closest: () => null, getBoundingClientRect: () => ({ left: 900, right: 1080, top: 790, bottom: 838, width: 180, height: 48 }) };
  const page = { buttons: [] };
  const document = { documentElement: { lang: 'fr-CA' }, body, getElementById: () => null, createElement: make,
    addEventListener() {}, querySelectorAll: () => [...page.buttons, ...body.children.flatMap(w => w.children)] };
  const context = { document, location: new URL('https://portail.besoinavocat.ca/invitation'), URLSearchParams,
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; }, addEventListener() {},
    MutationObserver: class { constructor(fn) { this.fn = fn; observer = this; } observe() {} } };
  return { context, body, page, flush: () => { while (frames.length) frames.shift()(); }, mutate: () => observer?.fn() };
}

test('the public bubble steps aside when a button is rendered later, with no scroll', async () => {
  const script = await read('../public/help-bubble.js');
  const dom = guestDom();
  vm.runInNewContext(script, dom.context);
  dom.flush();
  const wrap = dom.body.children[0];
  assert.equal(wrap.id, 'ba-help-bubble');
  assert.notEqual(wrap.style.opacity, '0', 'nothing under the bubble at load time');
  // invitation.js termine son fetch et affiche « Quitter le dossier » sous la bulle : aucun scroll, aucune resize.
  dom.page.buttons.push({ closest: () => null, getBoundingClientRect: () => ({ left: 900, right: 1080, top: 790, bottom: 838, width: 180, height: 48 }) });
  dom.mutate();
  dom.flush();
  assert.equal(wrap.style.opacity, '0', 'the bubble yields as soon as the page renders the button');
  assert.equal(wrap.style.pointerEvents, 'none');
  // Le dossier quitté : la page remplace ses actions, la place se libère, la bulle revient.
  dom.page.buttons.length = 0;
  dom.mutate();
  dom.flush();
  assert.equal(wrap.style.opacity, '1', 'the bubble returns once the spot is free');
  // La page invitée charge bien le script partagé.
  assert.match(await read('../public/invitation.html'), /<script src="\/help-bubble\.js" defer><\/script>/u);
});
