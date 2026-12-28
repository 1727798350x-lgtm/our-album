export function initMusic(tracks) {
  const el = document.getElementById('music-player');
  const list = (tracks || []).filter((t) => t && t.src);
  if (list.length === 0) {
    el.classList.add('is-hidden');
    return { tryPlay() {} };
  }
  el.classList.remove('is-hidden');

  const audio = new Audio();
  audio.preload = 'metadata';
  const titleEl = document.getElementById('music-title');
  const playBtn = document.getElementById('music-play');
  const disc = document.getElementById('music-disc');
  let idx = 0;
  let started = false;

  function load(i) {
    idx = ((i % list.length) + list.length) % list.length;
    const t = list[idx];
    audio.src = t.src;
    titleEl.textContent = t.title + (t.artist ? ' - ' + t.artist : '');
  }

  function play() {
    audio.play().catch(() => {});
  }

  playBtn.addEventListener('click', () => {
    if (audio.paused) play();
    else audio.pause();
  });
  disc.addEventListener('click', () => el.classList.toggle('is-open'));
  document.getElementById('music-prev').addEventListener('click', () => { load(idx - 1); play(); });
  document.getElementById('music-next').addEventListener('click', () => { load(idx + 1); play(); });
  audio.addEventListener('ended', () => { load(idx + 1); play(); });
  audio.addEventListener('play', () => { playBtn.textContent = '⏸'; el.classList.add('is-playing'); });
  audio.addEventListener('pause', () => { playBtn.textContent = '▶'; el.classList.remove('is-playing'); });

  load(0);
  return {
    tryPlay() {
      if (!started) {
        started = true;
        play();
      }
    },
  };
}
