export function initLetter(data, lightbox) {
  const el = document.getElementById('letter');
  const titleEl = document.getElementById('letter-title');
  const contentEl = document.getElementById('letter-content');
  const photosEl = document.getElementById('letter-photos');
  const closeBtn = el.querySelector('.letter-close');
  const letter = data.letter || {};
  const hiddenPhotos = (data.photos || []).filter((p) => p && p.hidden);

  let timer = 0;
  let fullText = '';
  let isOpen = false;

  function buildPhotos() {
    photosEl.textContent = '';
    hiddenPhotos.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'letter-photo';
      const im = document.createElement('img');
      im.src = p.src;
      im.alt = p.title || '';
      im.loading = 'lazy';
      im.onerror = () => b.remove();
      b.appendChild(im);
      if (p.title) {
        const c = document.createElement('span');
        c.textContent = p.title;
        b.appendChild(c);
      }
      b.addEventListener('click', () => { if (lightbox) lightbox.openList(hiddenPhotos, i); });
      photosEl.appendChild(b);
    });
  }

  function finishTyping() {
    clearInterval(timer);
    timer = 0;
    contentEl.textContent = fullText;
  }

  function open() {
    isOpen = true;
    titleEl.textContent = letter.title || '';
    fullText = letter.content || '';
    contentEl.textContent = '';
    buildPhotos();
    el.classList.remove('is-hidden');
    document.body.classList.add('no-scroll');
    clearInterval(timer);
    let i = 0;
    timer = setInterval(() => {
      if (i >= fullText.length) { finishTyping(); return; }
      i += 1;
      contentEl.textContent = fullText.slice(0, i);
    }, 35);
  }

  function close() {
    finishTyping();
    isOpen = false;
    el.classList.add('is-hidden');
    document.body.classList.remove('no-scroll');
  }

  contentEl.addEventListener('click', finishTyping);
  closeBtn.addEventListener('click', close);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });

  const secretBtn = document.getElementById('secret-btn');
  const modal = document.getElementById('secret-modal');
  const secretForm = document.getElementById('secret-form');
  const secretInput = document.getElementById('secret-input');
  const word = (data.easterEgg && data.easterEgg.word) || '';

  if (!word) secretBtn.style.display = 'none';
  secretBtn.addEventListener('click', () => {
    modal.classList.remove('is-hidden');
    secretInput.value = '';
    secretInput.focus();
  });
  document.getElementById('secret-cancel').addEventListener('click', () => modal.classList.add('is-hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('is-hidden'); });
  secretForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (secretInput.value.trim() === word) {
      modal.classList.add('is-hidden');
      open();
    } else {
      secretInput.value = '';
      secretInput.placeholder = '不对哦，再想想';
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const lbEl = document.getElementById('lightbox');
    if (lbEl && !lbEl.classList.contains('is-hidden')) return;
    if (isOpen) close();
    else if (!modal.classList.contains('is-hidden')) modal.classList.add('is-hidden');
  }, true);

  return { open };
}
