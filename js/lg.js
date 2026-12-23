/* Press effect copied from the Notes app: a tiny pull toward the finger with strong resistance, and a soft release. */
  /* ---------- press effect, ported from the Travel buttons ---------- */
  (function () {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var SEL = 'button', cur = null;
    function shape(e) {
      var r = cur.getBoundingClientRect(); if (!r.width || !r.height) return;
      var fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      cur.style.transformOrigin = ((1 - fx) * 100) + '% ' + ((1 - fy) * 100) + '%';
      var gx = (fx - .5) * 2, gy = (fy - .5) * 2; /* -1..1 */
         /* resistance: the pull grows slower the further you drag, and never moves far */
         var rx = Math.tanh(gx * .9) * .9, ry = Math.tanh(gy * .9) * .7;
         cur.style.transform = 'translate(' + rx.toFixed(2) + 'px,' + ry.toFixed(2) + 'px) scale(1.015)';
    }
    document.addEventListener('pointerdown', function (e) {
      if (e.button) return; var b = e.target.closest(SEL); if (!b || b.disabled ) return;
      document.documentElement.classList.add('btn-hold');
      cur = b; b.style.transition = 'transform .5s cubic-bezier(.22,1,.36,1), background-color .15s'; shape(e);
    }, true);
    document.addEventListener('pointermove', function (e) { if (cur) shape(e); }, true);
    function release() {
      if (!cur) return; var b = cur; cur = null; document.documentElement.classList.remove('btn-hold'); b.style.transform = '';
      setTimeout(function () { b.style.transition = ''; b.style.transformOrigin = ''; if (!b.getAttribute('style')) b.removeAttribute('style'); }, 560);
    }
    document.addEventListener('pointerup', release, true); document.addEventListener('pointercancel', release, true); window.addEventListener('blur', release);
  })();

