export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function parseDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, dd = Number(m[3]);
  const date = new Date(y, mo, dd);
  if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== dd) return null;
  return date;
}

export function formatDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

export function daysTogether(startDate, today) {
  const s = parseDate(startDate);
  if (!s) return null;
  const t = startOfDay(today || new Date());
  return Math.round((t - s) / 86400000) + 1;
}

export function nextAnniversary(anniversaries, today) {
  const t = startOfDay(today || new Date());
  let best = null;
  for (const a of anniversaries || []) {
    if (!a) continue;
    const base = parseDate(a.date);
    if (!base) continue;
    let cand = null;
    if (a.repeat === 'once') {
      if (base >= t) cand = base;
    } else if (a.repeat === 'monthly') {
      const mk = (y, m) => new Date(y, m, Math.min(base.getDate(), daysInMonth(y, m)));
      const y = t.getFullYear(), m = t.getMonth();
      cand = mk(y, m);
      if (cand < t) cand = m === 11 ? mk(y + 1, 0) : mk(y, m + 1);
    } else {
      const mk = (y) => {
        const m = base.getMonth();
        const dd = m === 1 && base.getDate() === 29 && !isLeap(y) ? 28 : base.getDate();
        return new Date(y, m, dd);
      };
      const y = t.getFullYear();
      cand = mk(y);
      if (cand < t) cand = mk(y + 1);
    }
    if (!cand || cand < t) continue;
    const daysLeft = Math.round((cand - t) / 86400000);
    if (!best || daysLeft < best.daysLeft) best = { name: a.name || '', date: formatDate(cand), daysLeft };
  }
  return best;
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
