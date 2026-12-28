import { sha256Hex } from './utils.js';

const gate = document.getElementById('gate');
const gateForm = document.getElementById('gate-form');
const gateInput = document.getElementById('gate-input');
const gateHint = document.getElementById('gate-hint');
const gateError = document.getElementById('gate-error');

boot();

async function boot() {
  let data;
  try {
    const res = await fetch('./data.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch (err) {
    gate.classList.add('is-hidden');
    document.body.classList.remove('is-locked');
    document.getElementById('app').innerHTML = '<p class="load-error">加载失败，请刷新重试</p>';
    return;
  }
  initEffects(data).catch(() => {});
  const needGate = Boolean(data.site && data.site.passcodeHash) && localStorage.getItem('albumUnlocked') !== '1';
  if (needGate) setupGate(data);
  else enter(data, false);
}

function setupGate(data) {
  gate.classList.remove('is-hidden');
  document.getElementById('gate-title').textContent = (data.site && data.site.title) || '我们的故事';
  gateHint.textContent = data.site.passcodeHint ? '提示：' + data.site.passcodeHint : '';
  gateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = gateInput.value.trim();
    if (!val) return;
    const hash = await sha256Hex(val);
    if (hash === String(data.site.passcodeHash).toLowerCase()) {
      localStorage.setItem('albumUnlocked', '1');
      gateError.textContent = '';
      enter(data, true);
    } else {
      gateError.textContent = '暗号不对哦，再想想～';
      gateInput.value = '';
      gate.classList.remove('shake');
      void gate.offsetWidth;
      gate.classList.add('shake');
    }
  });
}

async function enter(data, fromGate) {
  document.title = (data.site && data.site.title) || '我们的故事';
  document.body.classList.remove('is-locked');
  if (fromGate) {
    gate.classList.add('is-fading');
    setTimeout(() => gate.classList.add('is-hidden'), 500);
  } else {
    gate.classList.add('is-hidden');
  }

  const [{ initLightbox }, { initLetter }, { initHero }, { renderTimeline }, { initMusic }] = await Promise.all([
    import('./lightbox.js').catch(() => ({})),
    import('./letter.js').catch(() => ({})),
    import('./hero.js').catch(() => ({})),
    import('./timeline.js').catch(() => ({})),
    import('./music.js').catch(() => ({})),
  ]);

  const lightbox = initLightbox ? initLightbox() : null;
  const letter = initLetter && lightbox ? initLetter(data, lightbox) : null;
  if (initHero) initHero(data, { onHeartReach: () => letter && letter.open() });
  const visible = renderTimeline ? renderTimeline(data.photos, (i) => lightbox && lightbox.openList(visible, i)) : [];
  const music = initMusic ? initMusic(data.music) : null;
  if (fromGate && music) music.tryPlay();
  document.getElementById('footer-title').textContent = (data.site && data.site.title) || '';
  return visible;
}

async function initEffects(data) {
  const mod = await import('./effects.js').catch(() => null);
  if (mod) mod.initEffects(data);
}
