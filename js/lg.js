/* Glass lens (liquidglass.dev, MIT) on the planner's static controls, plus the hover lean from the Notes app. */
import { createGlass, engine } from './liquid-glass.js';
const SEL = '.top .mtog, .top .addb, .top .sbtn, .player .sbtn';
const FALLBACK = 'blur(12px) saturate(190%) brightness(1.04)';
const PLAIN = engine !== 'blink' || /[?&]lg=plain/.test(location.search);
const OPT = { refraction: 9, bezel: 0.45, curvature: 3, ior: 1.5, blur: 3, specular: 0, specularWidth: 1 };
const done = new WeakSet();
function radiusOf(el) {
  const w = el.offsetWidth, h = el.offsetHeight, v = getComputedStyle(el).borderTopLeftRadius || '0';
  let r = parseFloat(v) || 0;
  if (/%$/.test(v)) r = r * Math.min(w, h) / 100;
  return Math.max(1, Math.min(r || 999, w / 2, h / 2));
}
function attach(el) {
  if (done.has(el) || !el.offsetWidth) return;
  done.add(el);
  if (PLAIN) { el.style.webkitBackdropFilter = el.style.backdropFilter = FALLBACK; return; }
  try {
    createGlass(el, Object.assign({ mode: 'backdrop', fit: true, radius: radiusOf(el), chroma: 0, fallback: FALLBACK }, OPT));
  } catch (e) { el.style.webkitBackdropFilter = el.style.backdropFilter = FALLBACK; }
}
let q = false;
function scan() { q = false; document.querySelectorAll(SEL).forEach(attach); }
function soon() { if (q) return; q = true; requestAnimationFrame(scan); }
document.documentElement.classList.add(PLAIN ? 'lg-plain' : 'lg-on');
scan();
new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
addEventListener('resize', soon);

/* hover lean */
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const MS = 'button.sbtn, button.addb, .mtog button';
  let cur = null;
  const reset = (b) => { if (!b) return; b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const b = e.target.closest && e.target.closest(MS);
    if (b !== cur) { reset(cur); cur = b; }
    if (!b || b.disabled) return;
    if (!b.hasAttribute('data-mag')) b.setAttribute('data-mag', '');
    const r = b.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    b.style.setProperty('--mx', (Math.tanh(dx * .6) * 2).toFixed(2) + 'px');
    b.style.setProperty('--my', (Math.tanh(dy * .6) * 2).toFixed(2) + 'px');
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('mouseleave', () => { reset(cur); cur = null; });
}
