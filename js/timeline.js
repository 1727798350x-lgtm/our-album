import { parseDate } from './utils.js';

export function renderTimeline(photos, onPhotoClick) {
  const root = document.getElementById('timeline');
  root.textContent = '';
  const visible = (photos || [])
    .filter((p) => p && !p.hidden)
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  if (visible.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'timeline-empty';
    empty.textContent = '还没有照片，快去记录吧';
    root.appendChild(empty);
    return visible;
  }

  const indexOf = new Map(visible.map((p, i) => [p, i]));
  const groups = new Map();
  for (const p of visible) {
    const key = String(p.date || '').slice(0, 7) || '未知时间';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  for (const [key, list] of groups) {
    const sec = document.createElement('section');
    sec.className = 'tl-group';
    const h = document.createElement('h2');
    h.className = 'tl-month';
    const m = /^(\d{4})-(\d{2})$/.exec(key);
    h.textContent = m ? `${m[1]} 年 ${Number(m[2])} 月` : key;
    sec.appendChild(h);

    for (const p of list) {
      const item = document.createElement('article');
      item.className = 'tl-item';
      const btn = document.createElement('button');
      btn.className = 'tl-card';
      btn.type = 'button';

      const img = document.createElement('img');
      img.className = 'tl-thumb';
      img.loading = 'lazy';
      img.alt = p.title || '';
      img.src = p.thumb || p.src;
      img.onerror = () => { item.style.display = 'none'; };

      const body = document.createElement('div');
      body.className = 'tl-body';
      const date = document.createElement('div');
      date.className = 'tl-date';
      const pd = parseDate(p.date);
      date.textContent = pd ? `${pd.getMonth() + 1} 月 ${pd.getDate()} 日` : (p.date || '');
      body.appendChild(date);
      if (p.title) {
        const t = document.createElement('div');
        t.className = 'tl-title';
        t.textContent = p.title;
        body.appendChild(t);
      }
      if (p.desc) {
        const d = document.createElement('div');
        d.className = 'tl-desc';
        d.textContent = p.desc;
        body.appendChild(d);
      }
      if (p.location) {
        const l = document.createElement('div');
        l.className = 'tl-loc';
        l.textContent = p.location;
        body.appendChild(l);
      }

      btn.append(img, body);
      const idx = indexOf.get(p);
      btn.addEventListener('click', () => { if (onPhotoClick) onPhotoClick(idx); });
      item.appendChild(btn);
      sec.appendChild(item);
    }
    root.appendChild(sec);
  }
  return visible;
}
