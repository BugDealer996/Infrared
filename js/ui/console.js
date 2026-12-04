/**
 * Console shell: mode state, rail index, and drawer transitions.
 * Knows nothing about temperature, coordinates or the AI endpoint.
 */

const MODE_META = {
  compare: { kicker: '01 / COMPARE', hint: 'DRAG THE HANDLE · CLICK TO PROBE', command: 'SYSTEM READY' },
  detect:  { kicker: '02 / DETECT',  hint: 'CLICK A MARKER · CLICK FRAME TO PROBE', command: '3 CANDIDATE ZONES' },
  data:    { kicker: '03 / DATA',    hint: 'RADIOMETRIC METADATA · COORDINATES REDACTED', command: 'FRAME DECODED' },
  ai:      { kicker: '04 / ANALYSE', hint: 'STRUCTURED FINDINGS → WRITTEN NOTE', command: 'ANALYSIS RUNNING' }
};

export function createConsole({ rail, panels, views, indicator, kicker, hint, commandText, analysisDrawer, infoDrawer, backdrop, sound }) {
  const buttons = Array.from(rail.querySelectorAll('.rail-btn'));
  let mode = 'compare';
  let previousMode = 'compare';

  function positionIndicator() {
    const active = rail.querySelector('.rail-btn.active');
    if (!active) return;
    const railTop = rail.getBoundingClientRect().top;
    const activeTop = active.getBoundingClientRect().top;
    indicator.style.setProperty('--railY', `${activeTop - railTop}px`);
  }

  function closeDrawers() {
    analysisDrawer.classList.remove('open');
    infoDrawer.classList.remove('open');
    analysisDrawer.setAttribute('aria-hidden', 'true');
    infoDrawer.setAttribute('aria-hidden', 'true');
    backdrop.classList.remove('visible');
  }

  function openDrawer(drawer) {
    closeDrawers();
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    backdrop.classList.add('visible');
  }

  function setMode(next, { fromRail = false } = {}) {
    if (next === 'ai') {
      previousMode = mode === 'ai' ? previousMode : mode;
      if (fromRail) highlight('ai');
      applyMeta('ai');
      openDrawer(analysisDrawer);
      sound.play(520);
      return;
    }

    mode = next;
    previousMode = next;
    highlight(next);
    panels.forEach((panel) => panel.classList.toggle('active', panel.dataset.panel === next));
    views.forEach((view) => view.classList.toggle('active', view.dataset.view === next));
    applyMeta(next);
    closeDrawers();
    sound.play(480);
  }

  function highlight(name) {
    buttons.forEach((button) => button.classList.toggle('active', button.dataset.mode === name));
    positionIndicator();
  }

  function applyMeta(name) {
    kicker.textContent = MODE_META[name].kicker;
    hint.textContent = MODE_META[name].hint;
    commandText.textContent = MODE_META[name].command;
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.mode, { fromRail: true }));
    button.addEventListener('pointermove', (event) => {
      const rect = button.getBoundingClientRect();
      const dx = (event.clientX - rect.left - rect.width / 2) / rect.width * 8;
      const dy = (event.clientY - rect.top - rect.height / 2) / rect.height * 8;
      button.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    button.addEventListener('pointerleave', () => { button.style.transform = ''; });
  });

  window.addEventListener('resize', positionIndicator);
  positionIndicator();

  return {
    setMode,
    openDrawer,
    closeDrawers,
    revertMode: () => setMode(previousMode, { fromRail: true }),
    get mode() { return mode; }
  };
}
