/**
 * Composition root. Owns no business logic — wires independent modules to the DOM.
 */
import temperatureGrid from './data/temperature-grid.js';
import { createTemperatureField } from './core/temperature.js';
import { anomalies, sampleReport } from './data/anomalies.js';
import { mapLinks } from './core/geo.js';
import { createCompareSlider } from './ui/compare.js';
import { createProbe } from './ui/probe.js';
import { createInspector } from './ui/inspector.js';
import { createReportRunner } from './ai/report.js';

const $ = (id) => document.getElementById(id);
const field = createTemperatureField(temperatureGrid);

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
}

/* ---- Hero hotspot ---- */
function initHero() {
  const hotspot = $('heroHotspot');
  const probe = $('heroProbe');
  if (!hotspot || !probe) return;
  const toggle = () => {
    const open = probe.hidden;
    probe.hidden = !open;
    hotspot.classList.toggle('active', open);
  };
  hotspot.addEventListener('click', toggle);
}

/* ---- Compare slider + click-to-probe ---- */
function initCompare() {
  const root = $('compare');
  if (!root) return;
  createCompareSlider({
    root,
    overlay: $('compareOverlay'),
    divider: $('compareDivider'),
    handle: $('compareHandle'),
    sound: { play() {} }
  });
  createProbe({
    stage: root,
    ring: $('probeRing'),
    pill: $('probePill'),
    field,
    sound: { play() {} }
  });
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
    sound: { play() {} }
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
initHero();
initCompare();
initInspector();
initReport();
initNav();
