/* Buttons use the flat Notes dark look (no lens, no blur). This file only adds a very small hover lean on desktop. */
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const MS = 'button.sbtn, button.addb';
  let cur = null;
  const reset = (b) => { if (!b) return; b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const b = e.target.closest && e.target.closest(MS);
    if (b !== cur) { reset(cur); cur = b; }
    if (!b || b.disabled) return;
    if (!b.hasAttribute('data-mag')) b.setAttribute('data-mag', '');
    const r = b.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    b.style.setProperty('--mx', (Math.tanh(dx * .4) * 1).toFixed(2) + 'px');
    b.style.setProperty('--my', (Math.tanh(dy * .4) * 1).toFixed(2) + 'px');
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('mouseleave', () => { reset(cur); cur = null; });
}
