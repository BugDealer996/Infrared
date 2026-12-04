/**
 * Composition root. Owns no business logic — wires independent modules to the DOM.
 */
import { anomalies, sampleReport } from './data/anomalies.js';
import { mapLinks } from './core/geo.js';
import { createCompareSlider } from './ui/compare.js';
import { createProbe } from './ui/probe.js';
import { createInspector } from './ui/inspector.js';
import { createImageProbe } from './ui/image-probe.js';
import { createPixelTemperature } from './core/pixel-temperature.js';
import { createReportRunner } from './ai/report.js';

const $ = (id) => document.getElementById(id);
const silent = { play() {} };

/* ---- Scroll reveal ---- */
function initReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((el) => observer.observe(el));

  // Guarantee visibility if the observer never fires (e.g. file:// or reduced motion).
  setTimeout(() => items.forEach((el) => el.classList.add('in')), 1200);
}

/* ---- Pixel probe: real image pixels, palette-derived temperature ---- */
function initProbes() {
  const field = createPixelTemperature('public/images/thermal-original.webp');

  const hero = $('heroStage');
  if (hero) createImageProbe({
    stage: hero,
    crosshair: $('heroCrosshair'),
    bubble: $('heroReadout'),
    valueEl: $('heroReadout').querySelector('b'),
    field,
    sound: silent
  });

  const locate = $('locateStage');
  if (locate) createImageProbe({
    stage: locate,
    crosshair: $('locateCrosshair'),
    bubble: $('locateReadout'),
    valueEl: $('locateReadout').querySelector('b'),
    field,
    sound: silent
  });

  // Compare slider keeps its own probe; share the same pixel-derived field.
  const root = $('compare');
  if (root) {
    createCompareSlider({
      root,
      overlay: $('compareOverlay'),
      divider: $('compareDivider'),
      handle: $('compareHandle'),
      sound: silent
    });
    const ring = $('probeRing');
    const pill = $('probePill');
    root.addEventListener('click', (event) => {
      if (event.target.closest('.compare-handle')) return;
      const rect = root.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      ring.style.left = `${x * 100}%`;
      ring.style.top = `${y * 100}%`;
      pill.style.left = `${x * 100}%`;
      pill.style.top = `${y * 100}%`;
      pill.textContent = `${field.at(x, y).toFixed(1)} °C`;
      root.classList.add('probing');
    });
  }
}

/* ---- Anomaly inspector ---- */
function initInspector() {
  createInspector({
    markers: Array.from(document.querySelectorAll('#locate .marker')),
    emptyState: $('locateEmpty'),
    detail: $('locateDetail'),
    mapButtons: $('mapButtons'),
    anomalies,
    mapLinks
  });
}

/* ---- AI report ---- */
function initReport() {
  const button = $('generateReport');
  if (!button) return;
  createReportRunner({
    apiUrl: window.THERMO_API_URL || '/api/report',
    button,
    elements: {
      steps: Array.from(document.querySelectorAll('.ai-step')),
      userBubble: $('userBubble'),
      userBubbleBody: $('userBubbleBody'),
      aiBubble: $('aiBubble'),
      thinking: $('thinking'),
      reportBody: $('reportBody'),
      typingCursor: $('typingCursor'),
      placeholder: $('chatPlaceholder'),
      status: $('reportStatus'),
      drawerStatus: $('reportStatus')
    },
    anomalies,
    sampleReport,
    consoleApi: { setMode() {} },
    sound: silent
  });
}

/* ---- Mobile menu (scroll to demo) ---- */
function initNav() {
  const menu = $('navMenu');
  if (menu) menu.addEventListener('click', () => {
    document.getElementById('gap').scrollIntoView({ behavior: 'smooth' });
  });
}

initReveal();
initProbes();
initInspector();
initReport();
initNav();
