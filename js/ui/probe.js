/**
 * Click-to-probe interaction: crosshair, rolling readout, ripple feedback.
 * The temperature source is injected; this module never reads raw data itself.
 */

export function createProbe({ stage, layer, pill, ring, ripples, field, sound, isEnabled }) {
  let lastValue = 20;
  let hideTimer = null;

  stage.addEventListener('click', (event) => {
    if (!isEnabled()) return;
    if (event.target.closest('.compare-handle, .marker')) return;

    const rect = stage.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const value = field.at(x, y);

    ring.style.left = `${x * 100}%`;
    ring.style.top = `${y * 100}%`;
    pill.style.left = `${x * 100}%`;
    pill.style.top = `${y * 100}%`;
    pill.textContent = `${lastValue.toFixed(1)} °C`;

    layer.classList.remove('active');
    void layer.offsetWidth; // restart the pop animation
    layer.classList.add('active');
    rollNumber(lastValue, value, pill);
    lastValue = value;

    addRipple(x, y);
    sound.play(700 + Math.round(value * 8));
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => layer.classList.remove('active'), 3200);
  });

  function addRipple(x, y) {
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.left = `${x * 100}%`;
    ripple.style.top = `${y * 100}%`;
    ripples.appendChild(ripple);
    setTimeout(() => ripple.remove(), 750);
  }

  return { hide: () => layer.classList.remove('active') };
}

function rollNumber(from, to, element) {
  const start = performance.now();
  const duration = 320;
  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = `${(from + (to - from) * eased).toFixed(1)} °C`;
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
