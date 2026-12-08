/* Account-specific name for the built-in local project. */
(function () {
  const DEFAULT_NAME = '未分類任務';
  const KEY = 'helm.local-project-name:';
  const PREF = 'local-project-name';
  const ROW = 'aside.tf-nav [data-project-row="local"]';
  const SWITCHER = '.header-project-switcher';
  const LOCAL_SWITCHER = SWITCHER + '[data-helm-local-project]';
  const SETTINGS = '.helm-local-settings';
  const SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  function sess() {
    try {
      const s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      const p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof p.sub !== 'string' || !p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }

  let scope;
  function currentScope(session) {
    const uid = session?.u;
    if (scope && scope.uid === uid) return scope;
    let name = '';
    if (uid) {
      try { name = localStorage.getItem(KEY + uid) || ''; } catch {}
    }
    scope = { uid, name, saving: false, saveStarted: false };
    if (uid) void cloudPull(session, scope);
    return scope;
  }

  window.__helmLocalName = function () {
    return currentScope(sess()).name || DEFAULT_NAME;
  };

  function cacheName(uid, name) {
    try {
      if (name) localStorage.setItem(KEY + uid, name);
      else localStorage.removeItem(KEY + uid);
    } catch {}
  }

  async function cloudPull(session, active) {
    try {
      const response = await fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + PREF + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value', {
        headers: { apikey: ANON, Authorization: 'Bearer ' + session.t }
      });
      if (!response.ok) return;
      // A late read must not overwrite a newer save in the cache.
      const remote = (await response.json())[0]?.value?.name;
      if (typeof remote !== 'string' || active !== scope || active.saveStarted || sess()?.u !== active.uid) return;
      const name = remote.trim();
      if (name.length > 120 || name === active.name) return;
      cacheName(active.uid, name);
    } catch {}
  }

  function cloudPush(session, name) {
    return fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + session.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: session.u, pref_key: PREF, value: { name }, updated_at: new Date().toISOString() })
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    ${LOCAL_SWITCHER} { display: flex; align-items: center; gap: 10px; padding-right: 10px; }
    ${LOCAL_SWITCHER} > ${SETTINGS} {
      position: relative; flex: none; width: 24px; height: 20px;
      min-width: 0; min-height: 0; box-sizing: border-box;
      background: none; border: 0; color: inherit; opacity: .6;
      font-size: 16px; line-height: 1; padding: 2px 4px; border-radius: 6px; cursor: pointer;
    }
    ${LOCAL_SWITCHER} > ${SETTINGS}:hover { background: rgba(127,163,178,.18); }
    ${SETTINGS}::after {
      content: ""; position: absolute; left: 50%; top: 50%;
      width: 44px; height: 44px; transform: translate(-50%, -50%);
    }
    #helm-local-settings-menu { position: fixed; right: auto; max-width: calc(100vw - 16px); }
    #helm-local-settings-menu button { overflow-wrap: anywhere; }
    #helm-local-rename-menu { z-index: 2100; }
    #helm-local-rename-backdrop { margin: 0; border: 0; max-width: none; max-height: none; width: auto; height: auto; }
    #helm-local-rename-backdrop::backdrop { background: transparent; }
    #helm-local-rename-hint { color: var(--text-secondary); }
  `;
  document.head.appendChild(style);

  let menu, menuTrigger, backdrop;
  function closeMenu(restoreFocus = true) {
    menu?.remove();
    menu = null;
    if (menuTrigger?.matches(SETTINGS)) menuTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) menuTrigger?.focus({ preventScroll: true });
    menuTrigger = null;
  }

  function openDialog(trigger) {
    closeMenu();
    if (backdrop) return;
    backdrop = document.createElement('dialog');
    backdrop.id = 'helm-local-rename-backdrop';
    backdrop.setAttribute('aria-labelledby', 'helm-local-rename-title');
    backdrop.className = 'delete-backdrop';
    backdrop.innerHTML = `
      <form class="delete-dialog project-create-dialog">
        <h2 id="helm-local-rename-title">重新命名專案</h2>
        <label>專案名稱<input maxlength="120" aria-describedby="helm-local-rename-hint"></label>
        <small id="helm-local-rename-hint">留空會恢復為「未分類任務」</small>
        <p class="project-dialog-error" role="alert" hidden></p>
        <div>
          <button class="button secondary" type="button">取消</button>
          <button class="button primary" type="submit">儲存</button>
        </div>
      </form>`;
    const form = backdrop.querySelector('form');
    const input = form.querySelector('input');
    const error = form.querySelector('[role="alert"]');
    const [cancel, save] = form.querySelectorAll('button');
    input.value = window.__helmLocalName();
    const active = scope;

    function closeDialog() {
      if (active.saving) return;
      backdrop.close();
      backdrop.remove();
      backdrop = null;
      trigger?.focus({ preventScroll: true });
    }

    cancel.addEventListener('click', closeDialog);
    backdrop.addEventListener('pointerdown', (event) => {
      if (event.target === backdrop) closeDialog();
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (active.saving) return;
      const name = input.value.trim();
      const session = sess();
      const fail = () => {
        error.textContent = '儲存失敗，名稱未變';
        error.hidden = false;
      };
      if (name.length > 120 || !session || session.u !== active.uid) {
        fail();
        return;
      }
      active.saveStarted = active.saving = true;
      input.readOnly = cancel.disabled = save.disabled = true;
      error.hidden = true;
      try {
        const response = await cloudPush(session, name);
        if (!response.ok) throw new Error('Preference write failed');
        cacheName(active.uid, name);
        location.reload();
      } catch {
        fail();
        input.readOnly = cancel.disabled = save.disabled = false;
        active.saving = false;
        input.focus();
      }
    });
    // Close here before the app's global Escape shortcuts run.
    backdrop.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
    });
    backdrop.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDialog();
    });
    document.body.appendChild(backdrop);
    backdrop.showModal();
    input.focus();
    input.select();
  }

  document.addEventListener('contextmenu', (event) => {
    const row = event.target.closest(ROW);
    if (!row || backdrop) return;
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
    menu = document.createElement('div');
    menu.id = 'helm-local-rename-menu';
    menu.className = 'task-context-menu project-context-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = '<button class="context-menu-item" type="button" role="menuitem"><span class="context-menu-label">重新命名</span></button>';
    const trigger = row.querySelector('.helm-project-link');
    menuTrigger = trigger;
    const action = menu.querySelector('button');
    action.addEventListener('click', () => openDialog(trigger));
    document.body.appendChild(menu);
    menu.style.left = Math.max(0, Math.min(event.clientX, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(event.clientY, innerHeight - menu.offsetHeight)) + 'px';
    action.focus();
  }, true);
  function openSettings(button) {
    button.focus({ preventScroll: true });
    const wasOpen = menuTrigger === button;
    closeMenu(false);
    if (wasOpen) return;
    menuTrigger = button;
    button.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div');
    menu.id = 'helm-local-settings-menu';
    menu.className = 'helm-col-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', '專案設定');
    const action = document.createElement('button');
    action.type = 'button';
    action.setAttribute('role', 'menuitem');
    action.textContent = '重新命名「' + window.__helmLocalName() + '」…';
    action.addEventListener('click', () => openDialog(button));
    menu.appendChild(action);
    document.body.appendChild(menu);
    const box = button.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(box.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.min(box.bottom + 12, innerHeight - menu.offsetHeight - 8) + 'px';
  }

  document.addEventListener('click', (event) => {
    if (!menu || menu.contains(event.target) || (menuTrigger?.matches(SETTINGS) && menuTrigger.contains(event.target))) return;
    closeMenu(menuTrigger?.matches(SETTINGS));
  }, true);
  window.addEventListener('keydown', (event) => {
    if (!menu) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeMenu();
    } else if (event.target === menuTrigger && menuTrigger.matches(SETTINGS) &&
      (event.key === 'ArrowDown' || (event.key === 'Tab' && !event.shiftKey))) {
      event.preventDefault();
      menu.querySelector('button').focus();
    }
  }, true);

  function syncSettings() {
    if (menuTrigger?.matches(SETTINGS) && (!menuTrigger.isConnected || !menuTrigger.closest(LOCAL_SWITCHER))) closeMenu(false);
    for (const switcher of document.querySelectorAll(SWITCHER)) {
      const button = switcher.querySelector(':scope > ' + SETTINGS);
      if (!switcher.matches(LOCAL_SWITCHER)) {
        button?.remove();
        continue;
      }
      if (button) continue;
      const settings = document.createElement('button');
      settings.type = 'button';
      settings.className = 'helm-local-settings';
      settings.textContent = '⋯';
      settings.title = '專案設定';
      settings.setAttribute('aria-label', '專案設定');
      settings.setAttribute('aria-haspopup', 'menu');
      settings.setAttribute('aria-expanded', 'false');
      settings.addEventListener('click', (event) => {
        event.stopPropagation();
        openSettings(settings);
      });
      switcher.appendChild(settings);
    }
  }

  new MutationObserver(syncSettings).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['data-helm-local-project']
  });
  window.__helmLocalName();
  syncSettings();
})();
