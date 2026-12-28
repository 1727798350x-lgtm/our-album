import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, formatDate, daysTogether, nextAnniversary, sha256Hex } from '../js/utils.js';

const d = (y, m, day) => new Date(y, m - 1, day);

test('parseDate 解析合法日期与非法日期', () => {
  const p = parseDate('2023-05-20');
  assert.equal(p.getFullYear(), 2023);
  assert.equal(p.getMonth(), 4);
  assert.equal(p.getDate(), 20);
  assert.equal(parseDate('2023-02-30'), null);
  assert.equal(parseDate(''), null);
  assert.equal(parseDate('abc'), null);
});

test('formatDate 输出 YYYY-MM-DD', () => {
  assert.equal(formatDate(d(2026, 1, 5)), '2026-01-05');
});

test('daysTogether 开始当天为第 1 天', () => {
  assert.equal(daysTogether('2023-05-20', d(2023, 5, 20)), 1);
  assert.equal(daysTogether('2023-05-20', d(2023, 5, 21)), 2);
  assert.equal(daysTogether('2023-05-20', d(2023, 5, 19)), 0);
  assert.equal(daysTogether('bad', d(2023, 5, 20)), null);
});

test('daysTogether 跨闰年', () => {
  assert.equal(daysTogether('2023-05-20', d(2024, 5, 20)), 367);
});

test('nextAnniversary 每年：今年已过取明年', () => {
  const r = nextAnniversary([{ name: '在一起纪念日', date: '2023-05-20', repeat: 'yearly' }], d(2026, 12, 28));
  assert.deepEqual(r, { name: '在一起纪念日', date: '2027-05-20', daysLeft: 143 });
});

test('nextAnniversary 每年：当天返回 0 天', () => {
  const r = nextAnniversary([{ name: '周年', date: '2023-05-20', repeat: 'yearly' }], d(2026, 5, 20));
  assert.equal(r.daysLeft, 0);
  assert.equal(r.date, '2026-05-20');
});

test('nextAnniversary 每年：2 月 29 日在平年按 2 月 28 日', () => {
  const r = nextAnniversary([{ name: '闰日', date: '2024-02-29', repeat: 'yearly' }], d(2026, 1, 1));
  assert.equal(r.date, '2026-02-28');
  assert.equal(r.daysLeft, 58);
});

test('nextAnniversary 每月：当月已过取下月', () => {
  const r = nextAnniversary([{ name: '每月', date: '2023-05-20', repeat: 'monthly' }], d(2026, 12, 28));
  assert.deepEqual(r, { name: '每月', date: '2027-01-20', daysLeft: 23 });
});

test('nextAnniversary 每月：31 号遇小月取月末', () => {
  const r = nextAnniversary([{ name: '月末', date: '2023-01-31', repeat: 'monthly' }], d(2026, 2, 10));
  assert.deepEqual(r, { name: '月末', date: '2026-02-28', daysLeft: 18 });
});

test('nextAnniversary 仅一次：已过忽略、未来生效', () => {
  assert.equal(nextAnniversary([{ name: '过去', date: '2020-01-01', repeat: 'once' }], d(2026, 12, 28)), null);
  const r = nextAnniversary([{ name: '未来', date: '2027-01-01', repeat: 'once' }], d(2026, 12, 28));
  assert.equal(r.daysLeft, 4);
});

test('nextAnniversary 多条取最近，并列取靠前', () => {
  const list = [
    { name: '远', date: '2020-06-01', repeat: 'yearly' },
    { name: '近', date: '2020-01-01', repeat: 'yearly' },
    { name: '并列后', date: '2020-01-01', repeat: 'yearly' },
  ];
  const r = nextAnniversary(list, d(2026, 12, 28));
  assert.equal(r.name, '近');
  assert.equal(r.date, '2027-01-01');
});

test('sha256Hex 与已知哈希一致', async () => {
  assert.equal(await sha256Hex('0520'), '1155b0007068f8e930964e11ee161fe2958854fa8c82746890802b8ec38c9e67');
});
