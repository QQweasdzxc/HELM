/* Project title settings and the account-specific local project name. */
(function () {
  const DEFAULT_NAME = '未指定專案';
  const LEGACY_DEFAULT_NAME = '未分類任務';
  const KEY = 'helm.local-project-name:';
  const PREF = 'local-project-name';
  const ROW = 'aside.tf-nav [data-project-row="local"]';
  const SWITCHER = '.header-project-switcher';
  const SETTINGS = '.helm-local-settings';
  const PROJECT_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const BUILTIN_PAGE = '[data-helm-invest-open], [data-helm-vendor-open]';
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
    scope = { uid, name, saveStarted: false };
    if (uid) void cloudPull(session, scope);
    return scope;
  }

  window.__helmLocalName = function () {
    const name = currentScope(sess()).name;
    return !name || name === LEGACY_DEFAULT_NAME ? DEFAULT_NAME : name;
  };

  function cacheName(uid, name) {
    try {
      if (name) localStorage.setItem(KEY + uid, name);
      else localStorage.removeItem(KEY + uid);
    } catch {}
  }

  async function readPreference(session, key) {
    const response = await fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key) + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value', {
      headers: { apikey: ANON, Authorization: 'Bearer ' + session.t }
    });
    if (!response.ok) throw new Error('Could not read UI preference');
    return (await response.json())[0]?.value;
  }

  function writePreference(session, key, value) {
    return fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + session.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: session.u, pref_key: key, value, updated_at: new Date().toISOString() })
    });
  }

  window.__helmUiPrefs = { session: sess, read: readPreference, write: writePreference };

  async function cloudPull(session, active) {
    try {
      // A late read must not overwrite a newer save in the cache.
      const remote = (await readPreference(session, PREF))?.name;
      if (typeof remote !== 'string' || active !== scope || active.saveStarted || sess()?.u !== active.uid) return;
      const name = remote.trim();
      if (name.length > 120 || name === active.name) return;
      cacheName(active.uid, name);
    } catch {}
  }

  function cloudPush(session, name) {
    return writePreference(session, PREF, { name });
  }

  const style = document.createElement('style');
  style.textContent = `
    ${SWITCHER}:has(> ${SETTINGS}) { display: flex; align-items: center; gap: 10px; padding-right: 10px; }
    ${SWITCHER} > ${SETTINGS} {
      position: relative; flex: none; width: 24px; height: 20px;
      min-width: 0; min-height: 0; box-sizing: border-box;
      background: none; border: 0; color: inherit; opacity: .6;
      font-size: 16px; line-height: 1; padding: 2px 4px; border-radius: 6px; cursor: pointer;
    }
    ${SWITCHER} > ${SETTINGS}:hover { background: rgba(127,163,178,.18); }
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

  function updateProjectName(id, name) {
    const projectId = CSS.escape(id);
    const row = document.querySelector('aside.tf-nav [data-project-row="' + projectId + '"]');
    const sidebarName = row?.querySelector('.helm-project-link > span');
    if (sidebarName) sidebarName.textContent = name;
    row?.querySelector('.helm-project-grip')?.setAttribute('aria-label', '拖曳排序 ' + name);
    for (const title of document.querySelectorAll(
      SWITCHER + '[data-helm-project-id="' + projectId + '"] .header-project-button .project-name'
    )) title.textContent = name;
  }

  function openDialog(trigger, id = 'local', currentName = window.__helmLocalName()) {
    closeMenu();
    if (backdrop) return;
    const local = id === 'local';
    const active = local ? scope : null;
    let saving = false;
    backdrop = document.createElement('dialog');
    backdrop.id = 'helm-local-rename-backdrop';
    backdrop.setAttribute('aria-labelledby', 'helm-local-rename-title');
    backdrop.className = 'delete-backdrop';
    backdrop.innerHTML = `
      <form class="delete-dialog project-create-dialog">
        <h2 id="helm-local-rename-title">重新命名專案</h2>
        <label>專案名稱<input maxlength="120"${local ? ' aria-describedby="helm-local-rename-hint"' : ''}></label>
        ${local ? '<small id="helm-local-rename-hint">留空會恢復為「未指定專案」</small>' : ''}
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
    input.value = currentName;

    function updateSave() {
      save.disabled = saving || (!local && !input.value.trim());
    }
    input.addEventListener('input', updateSave);
    updateSave();

    function closeDialog() {
      if (saving) return;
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
      if (saving) return;
      const name = input.value.trim();
      const session = sess();
      const fail = (message = '儲存失敗，名稱未變') => {
        error.textContent = message;
        error.hidden = false;
      };
      if (!local && !name) return;
      if (!local && name.length > 120) {
        fail('專案名稱需為 1 到 120 字');
        return;
      }
      if (local && (name.length > 120 || !session || session.u !== active.uid)) {
        fail();
        return;
      }
      saving = true;
      if (local) active.saveStarted = true;
      input.readOnly = cancel.disabled = true;
      updateSave();
      error.hidden = true;
      try {
        const response = local ? await cloudPush(session, name) :
          await fetch('/api/projects/' + encodeURIComponent(id), {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
          });
        if (!response.ok) throw new Error('Project name write failed');
        if (local) cacheName(active.uid, name);
        if (sess()?.u === session?.u) {
          if (local && scope === active) {
            active.name = name;
            // The sidebar also reads the workspace snapshot when it remounts.
            const project = window.__hp?.().find((project) => project.id === 'local');
            if (project) project.name = name || DEFAULT_NAME;
          }
          updateProjectName(id, name || DEFAULT_NAME);
          const reloadWorkspace = window.__helmReloadWorkspace;
          if (typeof reloadWorkspace === 'function') {
            // A background read failure does not undo the confirmed rename.
            void Promise.resolve().then(() => reloadWorkspace({ silent: true })).catch(() => {});
          }
        }
        saving = false;
        closeDialog();
      } catch {
        fail();
        input.readOnly = cancel.disabled = false;
        saving = false;
        updateSave();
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
  function openSettings(button, id, name) {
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
    action.textContent = '重新命名「' + name + '」…';
    action.addEventListener('click', () => openDialog(button, id, name));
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

  function projectId(switcher) {
    if (switcher.closest(BUILTIN_PAGE)) return null;
    const id = new URLSearchParams(location.search).get('project');
    if (id === 'local' && switcher.hasAttribute('data-helm-local-project')) return id;
    return PROJECT_ID.test(id) && switcher.dataset.helmProjectId === id ? id : null;
  }

  function syncSettings() {
    if (menuTrigger?.matches(SETTINGS) && !menuTrigger.isConnected) closeMenu(false);
    for (const switcher of document.querySelectorAll(SWITCHER)) {
      const id = projectId(switcher);
      const button = switcher.querySelector(':scope > ' + SETTINGS);
      if (button && button.dataset.projectId !== id) {
        if (menuTrigger === button) closeMenu(false);
        button.remove();
      } else if (button) {
        continue;
      }
      if (!id) continue;
      const settings = document.createElement('button');
      settings.type = 'button';
      settings.className = 'helm-local-settings';
      settings.dataset.projectId = id;
      settings.textContent = '⋯';
      settings.title = '專案設定';
      settings.setAttribute('aria-label', '專案設定');
      settings.setAttribute('aria-haspopup', 'menu');
      settings.setAttribute('aria-expanded', 'false');
      settings.addEventListener('click', (event) => {
        event.stopPropagation();
        if (projectId(switcher) !== id) return;
        const name = switcher.querySelector('.header-project-button .project-name').textContent;
        openSettings(settings, id, name);
      });
      switcher.appendChild(settings);
    }
  }

  new MutationObserver(syncSettings).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['data-helm-local-project', 'data-helm-project-id', 'data-helm-invest-open', 'data-helm-vendor-open']
  });
  window.addEventListener('popstate', syncSettings);
  window.__helmLocalName();
  syncSettings();
})();
