export function initEffects() {
  const canvas = document.getElementById('effects-canvas');
  const toggle = document.getElementById('effects-toggle');
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let on = localStorage.getItem('effectsOn');
  if (on === null) on = reduced ? '0' : '1';

  const N = 30;
  const parts = [];
  let W = 0, H = 0, raf = 0, running = false;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(p, initial) {
    p.x = Math.random() * W;
    p.y = initial ? Math.random() * H : -20;
    p.size = 7 + Math.random() * 9;
    p.vy = 0.35 + Math.random() * 0.5;
    p.phase = Math.random() * Math.PI * 2;
    p.sway = 0.4 + Math.random() * 0.8;
    p.alpha = 0.3 + Math.random() * 0.35;
    p.type = Math.random() < 0.6 ? 'heart' : 'star';
    p.color = Math.random() < 0.55 ? '224,92,110' : '217,164,65';
  }

  function drawHeart(cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.3);
    ctx.bezierCurveTo(cx - s, cy - s * 0.4, cx - s * 0.5, cy - s, cx, cy - s * 0.45);
    ctx.bezierCurveTo(cx + s * 0.5, cy - s, cx + s, cy - s * 0.4, cx, cy + s * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  function drawStar(cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.6);
    ctx.quadraticCurveTo(cx, cy, cx + s * 0.6, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + s * 0.6);
    ctx.quadraticCurveTo(cx, cy, cx - s * 0.6, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - s * 0.6);
    ctx.fill();
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.y += p.vy;
      p.phase += 0.012;
      const x = p.x + Math.sin(p.phase) * 18 * p.sway;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = `rgb(${p.color})`;
      if (p.type === 'heart') drawHeart(x, p.y, p.size);
      else drawStar(x, p.y, p.size);
      if (p.y > H + 20) spawn(p, false);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function apply() {
    canvas.style.display = on === '1' ? 'block' : 'none';
    toggle.textContent = on === '1' ? '✦' : '✧';
    const want = on === '1' && !document.hidden;
    if (want && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!want && running) {
      running = false;
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, W, H);
    }
  }

  resize();
  for (let i = 0; i < N; i++) {
    const p = {};
    spawn(p, true);
    parts.push(p);
  }
  window.addEventListener('resize', () => { resize(); });
  document.addEventListener('visibilitychange', apply);
  toggle.addEventListener('click', () => {
    on = on === '1' ? '0' : '1';
    localStorage.setItem('effectsOn', on);
    apply();
  });
  apply();
}
