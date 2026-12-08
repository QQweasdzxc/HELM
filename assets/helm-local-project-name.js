/* Account-specific name for the built-in local project. */
(function () {
  const DEFAULT_NAME = '未分類任務';
  const KEY = 'helm.local-project-name:';
  const PREF = 'local-project-name';
  const ROW = 'aside.tf-nav [data-project-row="local"]';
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

  function cacheName(active, name) {
    active.name = name;
    try {
      if (name) localStorage.setItem(KEY + active.uid, name);
      else localStorage.removeItem(KEY + active.uid);
    } catch {}
  }

  async function cloudPull(session, active) {
    try {
      const response = await fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + PREF + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value', {
        headers: { apikey: ANON, Authorization: 'Bearer ' + session.t }
      });
      if (!response.ok) return;
      // A read started before a save must never overwrite the visible name.
      const remote = (await response.json())[0]?.value?.name;
      if (typeof remote !== 'string' || active !== scope || active.saveStarted || sess()?.u !== active.uid) return;
      const name = remote.trim();
      if (name.length > 120 || name === active.name) return;
      cacheName(active, name);
      const flag = KEY + active.uid + ':reloaded';
      if (sessionStorage.getItem(flag)) return;
      sessionStorage.setItem(flag, '1');
      location.reload();
    } catch {}
  }

  function cloudPush(session, name) {
    return fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + session.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: session.u, pref_key: PREF, value: { name }, updated_at: new Date().toISOString() })
    });
  }

  // Share the row's columns with the project link without nesting buttons.
  const style = document.createElement('style');
  style.textContent = `
    ${ROW} { display: grid; grid-template-columns: minmax(0, 1fr) 44px auto; }
    ${ROW} > .helm-project-link {
      display: grid; grid-template-columns: subgrid; grid-area: 1 / 1 / 2 / 4;
      column-gap: 0; min-height: 44px;
    }
    ${ROW} > .helm-project-link > small { grid-column: 3; }
    ${ROW} > .helm-local-rename {
      grid-area: 1 / 2; z-index: 1; box-sizing: border-box;
      width: 44px; height: 44px; min-width: 44px; min-height: 44px;
      padding: 0; border: 0; background: transparent; color: #168b9d;
      display: grid; place-items: center; cursor: pointer; opacity: 1;
    }
    #helm-local-rename-menu { z-index: 2100; }
    #helm-local-rename-backdrop { margin: 0; border: 0; max-width: none; max-height: none; width: auto; height: auto; }
    #helm-local-rename-backdrop::backdrop { background: transparent; }
    #helm-local-rename-hint { color: var(--text-secondary); }
  `;
  document.head.appendChild(style);

  let menu, backdrop;
  function closeMenu() {
    menu?.remove();
    menu = null;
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
      trigger?.focus();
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
        cacheName(active, name);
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
    const trigger = row.querySelector('.helm-local-rename');
    const action = menu.querySelector('button');
    action.addEventListener('click', () => openDialog(trigger));
    document.body.appendChild(menu);
    menu.style.left = Math.max(0, Math.min(event.clientX, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(event.clientY, innerHeight - menu.offsetHeight)) + 'px';
    action.focus();
  }, true);
  document.addEventListener('pointerdown', (event) => {
    if (menu && !menu.contains(event.target)) closeMenu();
  }, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  function addButtons() {
    const name = window.__helmLocalName();
    const label = '重新命名 ' + name;
    for (const row of document.querySelectorAll(ROW)) {
      let button = row.querySelector(':scope > .helm-local-rename');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'helm-local-rename';
        button.textContent = '✎';
        button.addEventListener('pointerdown', (event) => event.stopPropagation());
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          openDialog(button);
        });
        row.appendChild(button);
      }
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    }
  }

  new MutationObserver(addButtons).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('storage', addButtons);
  addButtons();
})();
