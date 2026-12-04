/**
 * Anomaly marker selection and the detail panel in the inspector.
 * Data and map-link construction are injected.
 */

import { mapLinks } from '../core/geo.js';

export function createInspector({ markers, emptyState, detail, mapButtons, clearButton, anomalies, sound }) {
  const byId = new Map(anomalies.map((item) => [item.id, item]));

  markers.forEach((marker) => {
    marker.addEventListener('click', () => select(marker.dataset.id));
  });

  clearButton.addEventListener('click', clear);

  function select(id) {
    const anomaly = byId.get(id);
    if (!anomaly) return;

    markers.forEach((marker) => marker.classList.toggle('active', marker.dataset.id === id));
    emptyState.hidden = true;
    detail.hidden = false;

    setText('detailId', anomaly.id);
    setText('detailConfidence', anomaly.confidence);
    setText('detailType', anomaly.type);
    setText('detailDesc', anomaly.description);
    setText('detailDelta', anomaly.delta);
    setText('detailFlights', anomaly.stable);
    setText('detailArea', anomaly.area);
    setText('detailShape', anomaly.shape);
    setText('detailCoord', `${anomaly.lat.toFixed(5)}° N, ${anomaly.lng.toFixed(5)}° E`);

    renderMapLinks(anomaly);
    sound.play(820);
  }

  function renderMapLinks(anomaly) {
    mapButtons.replaceChildren();
    mapLinks(anomaly.lng, anomaly.lat, `ThermoSight ${anomaly.id}`).forEach((link) => {
      const anchor = document.createElement('a');
      anchor.className = 'map-btn';
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = `${link.label} ↗`;
      mapButtons.appendChild(anchor);
    });
  }

  function clear() {
    markers.forEach((marker) => marker.classList.remove('active'));
    detail.hidden = true;
    emptyState.hidden = false;
    sound.play(380);
  }

  return { select, clear };
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}
