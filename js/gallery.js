import { parseDate } from './utils.js';

export function initGallery(photos, onPhotoClick) {
  const deck = document.getElementById('deck');
  const prevBtn = document.getElementById('page-prev');
  const nextBtn = document.getElementById('page-next');
  const indicator = document.getElementById('page-indicator');

  const visible = (photos || [])
    .filter((p) => p && !p.hidden)
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  const heroSlide = deck.querySelector('.slide-hero');
  const slides = [heroSlide];

  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    const slide = document.createElement('section');
    slide.className = 'slide slide-photo';

    const wrap = document.createElement('div');
    wrap.className = 'photo-wrap';

    const img = document.createElement('img');
    img.className = 'slide-img';
    img.loading = 'lazy';
    img.src = p.src;
    img.alt = p.title || '';
    img.addEventListener('click', () => { if (onPhotoClick) onPhotoClick(i); });

    const text = document.createElement('div');
    text.className = 'slide-text';

    const dateEl = document.createElement('div');
    dateEl.className = 'slide-date';
    const pd = parseDate(p.date);
    dateEl.textContent = pd ? `${pd.getFullYear()} 年 ${pd.getMonth() + 1} 月 ${pd.getDate()} 日` : (p.date || '');
    text.appendChild(dateEl);

    if (p.title) {
      const t = document.createElement('div');
      t.className = 'slide-title';
      t.textContent = p.title;
      text.appendChild(t);
    }
    if (p.desc) {
      const d = document.createElement('div');
      d.className = 'slide-desc';
      d.textContent = p.desc;
      text.appendChild(d);
    }
    if (p.location) {
      const l = document.createElement('div');
      l.className = 'slide-loc';
      l.textContent = p.location;
      text.appendChild(l);
    }

    wrap.append(img, text);
    slide.appendChild(wrap);
    deck.appendChild(slide);
    slides.push(slide);
  }

  if (visible.length === 0) {
    const empty = document.createElement('section');
    empty.className = 'slide slide-empty';
    const tip = document.createElement('p');
    tip.className = 'deck-empty';
    tip.textContent = '还没有照片，快去记录吧';
    empty.appendChild(tip);
    deck.appendChild(empty);
    slides.push(empty);
  }

  const total = slides.length;
  let current = 0;

  function applyStates() {
    slides.forEach((s, idx) => {
      s.classList.toggle('is-active', idx === current);
      s.classList.toggle('is-above', idx < current);
      s.classList.toggle('is-below', idx > current);
      s.setAttribute('aria-hidden', idx === current ? 'false' : 'true');
    });
    indicator.textContent = `${current + 1} / ${total}`;
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === total - 1;
  }

  function goTo(i) {
    const target = Math.max(0, Math.min(total - 1, i));
    if (target === current) return false;
    current = target;
    applyStates();
    return true;
  }
  const next = () => goTo(current + 1);
  const prev = () => goTo(current - 1);

  function blocked() {
    if (document.body.classList.contains('is-locked')) return true;
    for (const id of ['lightbox', 'letter', 'secret-modal']) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('is-hidden')) return true;
    }
    return false;
  }

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);

  document.addEventListener('keydown', (e) => {
    if (blocked()) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      prev();
    }
  });

  let touchY = 0;
  window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (blocked()) return;
    const dy = e.changedTouches[0].clientY - touchY;
    if (dy < -40) next();
    else if (dy > 40) prev();
  }, { passive: true });

  function textBoxCanScroll(target, dir) {
    const el = target && target.closest ? target.closest('.slide-text') : null;
    if (!el) return false;
    const atTop = el.scrollTop <= 0;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    return dir > 0 ? !atBottom : !atTop;
  }

  let wheelAcc = 0;
  let wheelArmed = true;
  let wheelTimer = 0;
  window.addEventListener('wheel', (e) => {
    if (blocked()) return;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const delta = e.deltaY * unit;
    if (delta === 0) return;
    if (textBoxCanScroll(e.target, delta > 0 ? 1 : -1)) return;
    e.preventDefault();
    clearTimeout(wheelTimer);
    if (!wheelArmed) {
      wheelTimer = setTimeout(() => { wheelArmed = true; wheelAcc = 0; }, 200);
      return;
    }
    wheelAcc += delta;
    if (Math.abs(wheelAcc) >= 50) {
      const dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      if (goTo(current + dir)) {
        wheelArmed = false;
        wheelTimer = setTimeout(() => { wheelArmed = true; }, 300);
      }
    } else {
      wheelTimer = setTimeout(() => { wheelAcc = 0; }, 200);
    }
  }, { passive: false });

  applyStates();
  return visible;
}
