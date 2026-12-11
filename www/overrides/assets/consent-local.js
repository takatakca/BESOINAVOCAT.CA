// Loaded synchronously after the mirrored CookieAdmin core, in place of its server-dependent Pro transport.
// Keep the core's banner, category controls and cookie interceptor. Never replay a consent ID or submit a choice.
(function () {
  'use strict';
  const key = 'cookieadmin_consent';
  const categories = ['functional', 'analytics', 'marketing'];
  const frames = new Map();
  const gpc = () => window.navigator.globalPrivacyControl === true;
  const denied = () => ({ reject: 'true' });
  const yes = (value) => value === true || value === 'true';
  const allowed = (choice, category) => !!choice && categories.includes(category) && !!(choice.accept || choice[category]);

  // The core treats any nonempty string (even "false") as truthy. Rebuild instead of trusting stored keys.
  function clean(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (yes(value.reject)) return denied();
    if (yes(value.accept)) return { accept: 'true' };
    const result = {};
    for (const category of categories) if (yes(value[category])) result[category] = 'true';
    return Object.keys(result).length ? result : null;
  }

  function read() {
    try { return clean(window.cookieadmin_is_cookie(key)); }
    catch { return null; }
  }

  function persist(choice, days) {
    const seconds = Math.floor(Math.min(Math.max(Number(days) || 365, 1), 365) * 86400);
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    try {
      document.cookie = key + '=' + encodeURIComponent(JSON.stringify(choice)) +
        '; Max-Age=' + seconds + '; Path=/; SameSite=Lax' + secure;
      return JSON.stringify(read()) === JSON.stringify(choice);
    } catch { return false; }
  }

  function setState(choice) {
    window.cookieadmin_is_consent = choice ? { action: choice } : {};
    // Remove only known, nonessential first-party cookies. Leave unrelated storage alone.
    const catalog = window.cookieadmin_policy.categorized_cookies || {};
    for (const name of Object.keys(catalog)) {
      const category = String(catalog[name]?.category || '').toLowerCase();
      if (!categories.includes(category) || allowed(choice, category) || !/^[a-zA-Z0-9_.-]+$/.test(name)) continue;
      try {
        if (document.cookie.split(';').some((pair) => pair.trim().startsWith(name + '='))) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax';
        }
      } catch { /* A browser can disable writes. The in-memory policy still blocks further use. */ }
    }
  }

  function hydrate() {
    const stored = read();
    if (gpc() && stored && !stored.reject) persist(denied(), window.cookieadmin_policy.cookieadmin_days);
    setState(gpc() ? denied() : stored);
  }

  function apply() {
    const choice = window.cookieadmin_is_consent.action;
    for (const [frame, placeholder] of frames) {
      if (allowed(choice, placeholder.dataset.cookieadminCategory) && !gpc()) continue;
      frame.replaceWith(placeholder);
      frames.delete(frame);
    }
    for (const category of categories) {
      const input = document.getElementById('cookieadmin-' + category);
      if (input) {
        input.checked = allowed(choice, category);
        input.disabled = gpc();
      }
    }
    document.querySelectorAll('.cookieadmin_accept_btn').forEach((button) => { button.disabled = gpc(); });
    const details = document.getElementById('cookieadmin_preference');
    const notice = document.getElementById('ba-gpc-notice');
    if (!gpc() && notice) notice.remove();
    if (gpc() && details && !notice) {
      const note = document.createElement('p');
      note.id = 'ba-gpc-notice';
      note.lang = 'fr';
      note.textContent = 'Le signal Global Privacy Control de votre navigateur bloque les témoins facultatifs.';
      details.appendChild(note);
    }
    if (!choice || choice.reject || gpc()) return;
    window.cookieadmin_restore_cookies(choice);
    document.querySelectorAll('.cookieadmin-content-blocker').forEach((wrapper) => {
      if (!allowed(choice, wrapper.dataset.cookieadminCategory)) return;
      const frame = wrapper.querySelector('iframe[data-cookieadmin-src]');
      if (!frame || !frame.dataset.cookieadminSrc) return;
      frames.set(frame, wrapper.cloneNode(true));
      frame.src = frame.dataset.cookieadminSrc;
      frame.removeAttribute('data-cookieadmin-src');
      wrapper.replaceWith(frame);
    });
  }

  // The core dispatches here for Accept, Reject and Save preferences. Fail closed if storage is blocked.
  window.cookieadmin_pro_set_consent = function (preference, days) {
    const choice = gpc() ? denied() : clean(preference) || denied();
    const saved = persist(choice, days);
    setState(saved ? choice : denied());
    apply();
    return saved && !gpc() && !choice.reject;
  };

  if (!window.cookieadmin_policy || typeof window.cookieadmin_restore_cookies !== 'function') return;
  window.cookieadmin_policy.preload = [];
  hydrate();
  document.addEventListener('DOMContentLoaded', function () {
    apply();
    const dialog = document.querySelectorAll('.cookieadmin_cookie_modal')[0];
    if (!dialog) return;
    const close = dialog.querySelector('.cookieadmin_close_pref');
    const again = document.querySelector('.cookieadmin_re_consent');
    document.querySelectorAll('.cookieadmin_re_consent, .cookieadmin_customize_btn').forEach((opener) => {
      opener.addEventListener('click', () => {
        if (close && close.getClientRects().length) close.focus();
        else dialog.focus();
      });
    });
    dialog.addEventListener('click', (event) => {
      const trigger = event.target.closest('.cookieadmin_show_pref_cookies');
      if (trigger) trigger.setAttribute('aria-expanded', String(trigger.classList.contains('dwn')));
      if (!dialog.getClientRects().length && again?.getClientRects().length) again.focus();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && close) {
        event.preventDefault();
        close.click();
      } else if (event.key === 'Tab') {
        const items = Array.from(dialog.querySelectorAll('a[href], button:enabled, input:enabled, [tabindex="0"]'))
          .filter(el => el.getClientRects().length && el.tabIndex >= 0);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }, { once: true });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) { hydrate(); apply(); }
  });
})();
