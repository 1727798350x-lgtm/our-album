export function initLightbox() {
  const lb = document.getElementById('lightbox');
  const img = lb.querySelector('.lb-img');
  const metaEl = document.getElementById('lb-meta');
  const titleEl = document.getElementById('lb-title');
  const descEl = document.getElementById('lb-desc');

  let list = [];
  let idx = 0;
  let isOpen = false;

  function show(i) {
    if (!list.length) return;
    idx = ((i % list.length) + list.length) % list.length;
    const p = list[idx];
    img.classList.add('is-switching');
    const done = () => img.classList.remove('is-switching');
    img.onload = done;
    img.onerror = done;
    img.src = p.src;
    img.alt = p.title || '';
    metaEl.textContent = [p.date, p.location].filter(Boolean).join(' · ');
    titleEl.textContent = p.title || '';
    descEl.textContent = p.desc || '';
  }

  function openList(photos, index) {
    list = photos || [];
    if (!list.length) return;
    isOpen = true;
    lb.classList.remove('is-hidden');
    document.body.classList.add('no-scroll');
    show(index || 0);
  }

  function close() {
    isOpen = false;
    lb.classList.add('is-hidden');
    const letterEl = document.getElementById('letter');
    if (!letterEl || letterEl.classList.contains('is-hidden')) document.body.classList.remove('no-scroll');
  }

  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', (e) => { e.stopPropagation(); show(idx - 1); });
  lb.querySelector('.lb-next').addEventListener('click', (e) => { e.stopPropagation(); show(idx + 1); });
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });

  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
  });

  let touchX = 0;
  lb.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (!isOpen) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) show(dx < 0 ? idx + 1 : idx - 1);
  }, { passive: true });

  return { openList };
}
