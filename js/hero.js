import { daysTogether, nextAnniversary, parseDate } from './utils.js';

export function initHero(data, { onHeartReach } = {}) {
  const site = data.site || {};
  const titleEl = document.getElementById('hero-title');
  if (titleEl) titleEl.textContent = site.title || '';

  const namesEl = document.getElementById('hero-names');
  if (namesEl) {
    namesEl.textContent = '';
    const n = Array.isArray(site.names) ? site.names : [];
    const heart = document.createElement('button');
    heart.id = 'hero-heart';
    heart.type = 'button';
    heart.className = 'hero-heart';
    heart.textContent = '♥';
    heart.setAttribute('aria-label', '爱心');
    namesEl.append(document.createTextNode(n[0] || ''), heart, document.createTextNode(n[1] || ''));

    const target = Math.max(1, Number(data.easterEgg && data.easterEgg.clicks) || 5);
    let clicks = 0;
    let lastAt = 0;
    heart.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastAt > 3000) clicks = 0;
      lastAt = now;
      clicks += 1;
      if (clicks >= target) {
        clicks = 0;
        if (typeof onHeartReach === 'function') onHeartReach();
      }
    });
  }

  const daysEl = document.getElementById('days-together');
  const annivEl = document.getElementById('next-anniv');

  function cnDate(str) {
    const d = parseDate(str);
    return d ? `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日` : str;
  }

  function update() {
    const now = new Date();
    const days = daysTogether(site.startDate, now);
    if (daysEl) daysEl.textContent = days === null ? '-' : String(days);
    if (annivEl) {
      const next = nextAnniversary(data.anniversaries, now);
      if (!next) {
        annivEl.textContent = '';
      } else {
        const tail = next.daysLeft === 0 ? '就是今天 🎉' : `还有 ${next.daysLeft} 天`;
        annivEl.textContent = `下一个纪念日：${next.name} · ${cnDate(next.date)} · ${tail}`;
      }
    }
  }

  update();
  setInterval(update, 30000);
  return { update };
}
