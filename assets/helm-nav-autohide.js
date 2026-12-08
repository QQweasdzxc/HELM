(() => {
  'use strict';
  if (window.__helmNavAutohide) return;

  const navSelector = 'aside.tf-nav';
  const toggleSelector = 'button.tf-nav-toggle';
  const delay = 15000;
  const preferenceKey = 'helm.nav-autohide.v1';
  let enabled = true;
  let timer;
  let mousePosition;
  let mouseButtons = 0;

  const navOf = (target) => target instanceof Element ? target.closest(navSelector) : null;
  const desktop = (aside) => aside && window.innerWidth > 980 &&
    getComputedStyle(aside).position !== 'fixed';

  function isEnabled() {
    try {
      enabled = localStorage.getItem(preferenceKey) !== 'off';
    } catch {}
    return enabled;
  }

  function setEnabled(value) {
    enabled = value;
    try {
      localStorage.setItem(preferenceKey, value ? 'on' : 'off');
    } catch {}
    if (!value) {
      cancel();
      return;
    }
    const aside = document.querySelector(navSelector);
    if (desktop(aside) && mousePosition &&
        document.querySelector(toggleSelector)?.getAttribute('aria-expanded') === 'true' &&
        navOf(document.elementFromPoint(...mousePosition)) !== aside) arm();
  }

  window.__helmNavAutohide = { isEnabled, setEnabled };

  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }

  function arm() {
    cancel();
    if (!isEnabled()) return;
    timer = setTimeout(() => {
      timer = undefined;
      const aside = document.querySelector(navSelector);
      const toggle = document.querySelector(toggleSelector);
      if (!isEnabled() || !desktop(aside) || toggle?.getAttribute('aria-expanded') !== 'true') return;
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
        document.querySelector(toggleSelector)?.getAttribute('aria-expanded') === 'true') arm();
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
