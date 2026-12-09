(() => {
  'use strict';
  if (window.__helmNavAutohide) return;

  const navSelector = 'aside.tf-nav';
  const toggleSelector = 'button.tf-nav-toggle';
  const delay = 15000;
  const preferenceKey = 'nav-autohide';
  const SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  const prefs = {
    session() {
      try {
        const stored = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
        if (!stored?.access_token) return null;
        const payload = JSON.parse(atob(stored.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (typeof payload.sub !== 'string' || !payload.sub || !payload.exp || payload.exp * 1000 <= Date.now()) return null;
        return { t: stored.access_token, u: payload.sub };
      } catch { return null; }
    },
    async read(session, key) {
      const response = await fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key) + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value', {
        headers: { apikey: ANON, Authorization: 'Bearer ' + session.t },
      });
      if (!response.ok) throw new Error('Could not read UI preference');
      return (await response.json())[0]?.value;
    },
    write(session, key, value) {
      return fetch(SUPA + '/rest/v1/helm_ui_prefs', {
        method: 'POST',
        headers: {
          apikey: ANON,
          Authorization: 'Bearer ' + session.t,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({ user_id: session.u, pref_key: key, value, updated_at: new Date().toISOString() }),
      });
    },
  };
  const initial = { enabled: true, status: 'pending' };
  const listeners = new Set();
  let state = initial;
  let scope;
  let timer;
  let mousePosition;
  let mouseButtons = 0;

  const navOf = (target) => target instanceof Element ? target.closest(navSelector) : null;
  const desktop = (aside) => aside && window.innerWidth > 980 &&
    getComputedStyle(aside).position !== 'fixed';

  function publish(next) {
    state = next;
    if (!state.enabled) cancel();
    listeners.forEach((listener) => listener());
  }

  function isCurrent(active) {
    return scope === active && prefs?.session()?.u === active.uid;
  }

  async function load(session, active) {
    try {
      const value = await prefs.read(session, preferenceKey);
      if (isCurrent(active)) publish({ enabled: value?.enabled !== false, status: 'ready' });
    } catch {
      if (isCurrent(active)) publish({ enabled: true, status: 'error' });
    }
  }

  function ensureScope(session) {
    if (scope?.uid === session?.u) return;
    scope = { uid: session?.u };
    cancel();
    publish(initial);
    if (session) void load(session, scope);
  }

  function subscribe(listener) {
    listeners.add(listener);
    ensureScope(prefs?.session());
    return () => listeners.delete(listener);
  }

  function armIfOutside() {
    const aside = document.querySelector(navSelector);
    if (desktop(aside) && mousePosition &&
        document.querySelector(toggleSelector)?.getAttribute('aria-expanded') === 'true' &&
        navOf(document.elementFromPoint(...mousePosition)) !== aside) arm();
  }

  async function setEnabled(value) {
    const session = prefs?.session();
    ensureScope(session);
    if (!session || state.status !== 'ready' || state.enabled === value) return;
    const active = scope;
    const previous = state.enabled;
    publish({ enabled: value, status: 'saving' });
    if (value) armIfOutside();
    try {
      const response = await prefs.write(session, preferenceKey, { enabled: value });
      if (!response.ok) throw new Error('Could not save sidebar preference');
      if (isCurrent(active)) publish({ enabled: value, status: 'ready' });
    } catch {
      if (!isCurrent(active)) return;
      publish({ enabled: previous, status: 'ready', saveFailed: true });
      if (previous) armIfOutside();
    }
  }

  window.__helmNavAutohide = { subscribe, getSnapshot: () => state, setEnabled };
  window.addEventListener('tf-auth-ended', () => ensureScope(null));
  window.addEventListener('storage', (event) => {
    if (event.key === 'zhuge_ai_os_google_auth_session_v1' || event.key === null) {
      ensureScope(prefs?.session());
    }
  });

  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }

  function arm() {
    cancel();
    if (!state.enabled) return;
    timer = setTimeout(() => {
      timer = undefined;
      const aside = document.querySelector(navSelector);
      const toggle = document.querySelector(toggleSelector);
      ensureScope(prefs?.session());
      if (!state.enabled || !desktop(aside) || toggle?.getAttribute('aria-expanded') !== 'true') return;
      if (state.status === 'pending' && scope?.uid) {
        arm();
        return;
      }
      if (mousePosition && navOf(document.elementFromPoint(...mousePosition)) === aside) return;

      // The project context menu can sit outside the sidebar.
      const menus = [
        ...aside.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], [popover]:popover-open'),
        ...document.querySelectorAll('[data-project-context-menu]'),
      ];
      if (mouseButtons || aside.querySelector('.helm-nav-dragging') ||
          aside.contains(document.activeElement) || menus.some((menu) => menu.checkVisibility({
            visibilityProperty: true,
          }))) {
        arm();
        return;
      }

      toggle.click();
    }, delay);
  }

  function trackMouse(event) {
    if (event.pointerType !== 'mouse') return;
    mousePosition = [event.clientX, event.clientY];
    mouseButtons = event.buttons;
  }

  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel']) {
    document.addEventListener(type, trackMouse, true);
  }

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    trackMouse(event);
    const aside = navOf(event.target);
    if (aside && aside !== navOf(event.relatedTarget)) cancel();
  }, true);

  document.addEventListener('pointerout', (event) => {
    if (event.pointerType !== 'mouse') return;
    trackMouse(event);
    if (!event.relatedTarget) mousePosition = undefined;
    const aside = navOf(event.target);
    if (desktop(aside) && aside !== navOf(event.relatedTarget) &&
        document.querySelector(toggleSelector)?.getAttribute('aria-expanded') === 'true') {
      ensureScope(prefs?.session());
      arm();
    }
  }, true);

  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest(toggleSelector)) cancel();
  }, true);

  window.addEventListener('resize', () => {
    if (timer !== undefined && !desktop(document.querySelector(navSelector))) cancel();
  });

  window.addEventListener('blur', () => {
    mouseButtons = 0;
    mousePosition = undefined;
    cancel();
  });
})();
