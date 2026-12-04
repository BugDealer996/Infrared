/**
 * Composition root. Wires independent modules together and owns no business logic.
 */

import temperatureGrid from './data/temperature-grid.js';
import { createTemperatureField } from './core/temperature.js';
import { createInterfaceSound } from './core/sound.js';
import { anomalies, sampleReport } from './data/anomalies.js';
import { createConsole } from './ui/console.js';
import { createCompareSlider } from './ui/compare.js';
import { createProbe } from './ui/probe.js';
import { createInspector } from './ui/inspector.js';
import { createReportRunner } from './ai/report.js';

const $ = (id) => document.getElementById(id);

const sound = createInterfaceSound($('soundToggle'));

const consoleApi = createConsole({
  rail: $('rail'),
  panels: document.querySelectorAll('.mode-panel'),
  views: document.querySelectorAll('.inspector-view'),
  indicator: $('railIndicator'),
  kicker: $('inspectorKicker'),
  hint: $('stageHint'),
  commandText: $('commandText'),
  analysisDrawer: $('analysisDrawer'),
  infoDrawer: $('infoDrawer'),
  backdrop: $('drawerBackdrop'),
  sound
});

const compareSlider = createCompareSlider({
  root: $('compare'),
  overlay: $('compareOverlay'),
  divider: $('compareDivider'),
  handle: $('compareHandle'),
  sound
});

const temperatureField = createTemperatureField(temperatureGrid);

const probe = createProbe({
  stage: $('stageFrame'),
  layer: $('probeLayer'),
  pill: $('probePill'),
  ring: document.querySelector('.probe-ring'),
  ripples: $('ripples'),
  field: temperatureField,
  sound,
  isEnabled: () => consoleApi.mode !== 'data'
});

const inspector = createInspector({
  markers: document.querySelectorAll('.marker'),
  emptyState: $('detectEmpty'),
  detail: $('detail'),
  mapButtons: $('mapButtons'),
  clearButton: $('clearMarker'),
  anomalies,
  sound
});

createReportRunner({
  apiUrl: window.THERMO_API_URL || 'https://thermosight-api.vercel.app/api/report',
  button: $('generateReport'),
  elements: {
    steps: document.querySelectorAll('.analysis-step'),
    userBubble: $('userBubble'),
    userBubbleBody: $('userBubbleBody'),
    aiBubble: $('aiBubble'),
    thinking: $('thinking'),
    reportBody: $('reportBody'),
    typingCursor: $('typingCursor'),
    status: $('reportStatus'),
    drawerStatus: document.querySelector('.drawer-status')
  },
  anomalies,
  sampleReport,
  consoleApi,
  sound
});

$('infoToggle').addEventListener('click', () => consoleApi.openDrawer($('infoDrawer')));
$('closeInfo').addEventListener('click', () => consoleApi.closeDrawers());
$('closeAnalysis').addEventListener('click', () => consoleApi.revertMode());
$('drawerBackdrop').addEventListener('click', () => {
  if ($('analysisDrawer').classList.contains('open')) consoleApi.revertMode();
  else consoleApi.closeDrawers();
});

$('resetBtn').addEventListener('click', () => {
  compareSlider.setSplit(50);
  inspector.clear();
  probe.hide();
  consoleApi.setMode('compare', { fromRail: true });
  sound.play(300);
});
