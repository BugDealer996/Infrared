/**
 * Detect studio — upload a thermal frame, run real pixel analysis, draw
 * YOLO-style labelled boxes, and let the user inspect / export each finding.
 * Owns its DOM subtree; detector is injected.
 */
import { LABELS } from '../core/cold-region-detector.js';

export function createDetectStudio({ root, detector, sound }) {
  const fileInput = root.querySelector('#detectFile');
  const dropzone = root.querySelector('#detectDropzone');
  const stage = root.querySelector('#detectStage');
  const image = root.querySelector('#detectImage');
  const overlay = root.querySelector('#detectOverlay');
  const empty = root.querySelector('#detectEmpty');
  const results = root.querySelector('#detectResults');
  const countEl = root.querySelector('#detectCount');
  const baselineEl = root.querySelector('#detectBaseline');
  const deltaInput = root.querySelector('#detectDelta');
  const deltaValue = root.querySelector('#detectDeltaValue');
  const rerunBtn = root.querySelector('#detectRerun');
  const exportBtn = root.querySelector('#detectExport');
  const statusEl = root.querySelector('#detectStatus');

  let regions = [];
  let activeId = null;
  let lastRgba = null;
  let lastW = 0, lastH = 0;
  let serial = 0;

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadFile(file);
  });

  ['dragenter', 'dragover'].forEach((evt) => dropzone.addEventListener(evt, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropzone.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((evt) => dropzone.addEventListener(evt, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropzone.classList.remove('dragging');
  }));
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });
  dropzone.addEventListener('click', () => fileInput.click());

  deltaInput.addEventListener('input', () => {
    deltaValue.textContent = `${Number(deltaInput.value).toFixed(1)} °C`;
  });
  deltaInput.addEventListener('change', () => runAnalysis());
  rerunBtn.addEventListener('click', () => runAnalysis());
  exportBtn.addEventListener('click', exportFindings);

  function loadFile(file) {
    if (!file.type.startsWith('image/')) {
      setStatus('Please choose an image file.', true);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatus('Image too large — keep it under 20 MB.', true);
      return;
    }
    setStatus('Reading frame…');
    const url = URL.createObjectURL(file);
    image.onload = () => {
      stage.classList.add('has-image');
      empty.hidden = true;
      const canvas = document.createElement('canvas');
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(image.naturalWidth, image.naturalHeight));
      lastW = Math.max(1, Math.round(image.naturalWidth * scale));
      lastH = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.width = lastW;
      canvas.height = lastH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, lastW, lastH);
      lastRgba = ctx.getImageData(0, 0, lastW, lastH).data;
      URL.revokeObjectURL(url);
      runAnalysis();
    };
    image.onerror = () => { URL.revokeObjectURL(url); setStatus('Could not read that image.', true); };
    image.src = url;
  }

  function runAnalysis() {
    if (!lastRgba) return;
    setStatus('Detecting cold zones…');
    const delta = Number(deltaInput.value) || 0.9;
    // yield a frame so the status paints before the CPU-bound scan
    requestAnimationFrame(() => {
      regions = detector(lastRgba, lastW, lastH, { delta });
      activeId = null;
      renderBoxes();
      renderResults();
      countEl.textContent = String(regions.length);
      baselineEl.textContent = regions.length ? `${regions[0].baseline.toFixed(1)} °C` : '—';
      setStatus(regions.length
        ? `${regions.length} region${regions.length > 1 ? 's' : ''} detected from uploaded pixels.`
        : 'No cold region above this threshold — lower the sensitivity.');
      if (sound) sound.play(720);
    });
  }

  function renderBoxes() {
    overlay.replaceChildren();
    regions.forEach((r, idx) => {
      const label = LABELS[r.kind] || LABELS.noise;
      const box = document.createElement('button');
      box.type = 'button';
      box.className = 'detect-box';
      box.dataset.id = r.id;
      box.style.left = `${(r.x / lastW) * 100}%`;
      box.style.top = `${(r.y / lastH) * 100}%`;
      box.style.width = `${(r.w / lastW) * 100}%`;
      box.style.height = `${(r.h / lastH) * 100}%`;
      box.style.setProperty('--box-color', label.color);
      box.style.animationDelay = `${idx * 70}ms`;
      box.setAttribute('aria-label', `${label.cn} ${r.meanTemp.toFixed(1)} degrees`);
      box.innerHTML = `<span class="detect-box-tag"><b>${label.cn}</b><i>${r.meanTemp.toFixed(1)}°C</i></span>`;
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        selectRegion(r.id);
        if (sound) sound.play(560);
      });
      overlay.appendChild(box);
    });
  }

  function renderResults() {
    results.replaceChildren();
    if (!regions.length) {
      const p = document.createElement('p');
      p.className = 'detect-no-result';
      p.textContent = 'No region met the current threshold. Try a smaller delta.';
      results.appendChild(p);
      return;
    }
    regions.forEach((r) => {
      const label = LABELS[r.kind] || LABELS.noise;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'detect-result';
      card.dataset.id = r.id;
      card.style.setProperty('--box-color', label.color);
      card.innerHTML = `
        <span class="detect-result-top"><b>${r.id}</b><em>${label.en}</em></span>
        <span class="detect-result-cn">${label.cn}</span>
        <span class="detect-result-meta">
          <span>MEAN <b>${r.meanTemp.toFixed(1)}°C</b></span>
          <span>Δ <b>−${r.deltaTemp.toFixed(1)}°C</b></span>
          <span>AREA <b>${(r.areaShare * 100).toFixed(1)}%</b></span>
          <span>CONF <b>${r.confidence}%</b></span>
        </span>`;
      card.addEventListener('click', () => selectRegion(r.id));
      results.appendChild(card);
    });
  }

  function selectRegion(id) {
    activeId = activeId === id ? null : id;
    overlay.querySelectorAll('.detect-box').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === activeId);
    });
    results.querySelectorAll('.detect-result').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === activeId);
    });
  }

  function setStatus(text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle('error', isError);
  }

  function getFindingsText() {
    if (!regions.length) return '';
    const lines = regions.map((r) => {
      const label = LABELS[r.kind] || LABELS.noise;
      return `${r.id} ${label.cn}/${label.en}: mean ${r.meanTemp.toFixed(1)}°C, ${r.deltaTemp.toFixed(1)}°C below baseline (${r.baseline.toFixed(1)}°C), area ${(r.areaShare * 100).toFixed(1)}%, confidence ${r.confidence}%.`;
    });
    return `Uploaded-frame detection (${regions.length} regions, palette-derived):\n` + lines.join('\n');
  }

  function exportFindings() {
    if (!regions.length) { setStatus('Nothing to export yet.', true); return; }
    const payload = {
      source: 'uploaded image · palette-derived estimate',
      baseline: regions[0].baseline.toFixed(2),
      deltaThreshold: Number(deltaInput.value),
      disclaimer: 'Heuristic detection on rendered thermal colours. Not radiometric data; engineer verification required.',
      regions: regions.map((r) => ({
        id: r.id,
        label: (LABELS[r.kind] || LABELS.noise).cn,
        type: (LABELS[r.kind] || LABELS.noise).en,
        meanTemp: +r.meanTemp.toFixed(2),
        deltaTemp: +r.deltaTemp.toFixed(2),
        areaShare: +r.areaShare.toFixed(4),
        confidence: r.confidence,
        box: { x: +(r.x / lastW).toFixed(4), y: +(r.y / lastH).toFixed(4), w: +(r.w / lastW).toFixed(4), h: +(r.h / lastH).toFixed(4) }
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'thermosight-detections.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Findings exported as JSON.');
  }

  return Object.freeze({
    getFindingsText,
    hasFindings: () => regions.length > 0
  });
}
