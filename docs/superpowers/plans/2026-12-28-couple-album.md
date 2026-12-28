# 情侣线上相册「我们的故事」实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个部署在 GitHub Pages 的情侣线上相册（暗号门 + 恋爱计时/纪念日倒数 + 时间线相册 + 胶片灯箱 + 飘落特效 + 音乐播放器 + 彩蛋情书），配套本地 Node 零依赖管理工具（拖拽压缩照片、自动存盘、一键发布）。

**Architecture:** 纯静态站点（原生 HTML/CSS/JS ES Modules，无构建、无依赖），所有内容来自 `data.json`；本地管理工具是 Node 原生 `http` 服务（127.0.0.1:8787），浏览器端 Canvas 压缩图片，服务端写文件/改 data.json/执行 git 发布。

**Tech Stack:** 原生 HTML/CSS/JS（ES Modules）、Node 24 内置模块（`http`/`fs`/`crypto`/`child_process`）、`node --test` 单测、Python Pillow（仅一次性生成占位图）。

**Spec:** `docs/superpowers/specs/2026-12-28-couple-album-design.md`

## Global Constraints

- 网站与 admin 工具 **零 npm 依赖**，不引入外部 CDN（字体/库/图片全部本地）
- 所有网站内资源引用用**相对路径**（`./css/...`、`photos/...`），适配 `https://<user>.github.io/<repo>/` 子路径
- `data.json` 是唯一数据源；日期一律 `YYYY-MM-DD` 本地日期字符串
- 暗号：`passcodeHash = sha256(明文 UTF-8, 无盐)` 小写 hex；`data.json` 里永不存暗号明文
- 管理服务只绑定 `127.0.0.1:8787`；文件 id 必须匹配 `^[a-z0-9_]{1,40}$`；ext 白名单 `webp|jpg|png|mp3`
- `admin/`、`originals/`、`node_modules/` 被 `.gitignore` 排除，不进仓库（因此 Task 11/12 无 git 提交步骤）
- 提交信息用中文，`feat:` / `docs:` 前缀
- 演示种子：names `["小宇","小满"]`，startDate `2023-05-20`，暗号 `0520`（哈希 `1155b0007068f8e930964e11ee161fe2958854fa8c82746890802b8ec38c9e67`），彩蛋密语 `我爱你`
- 本机验证环境：`D:/Desktop/相册`，Node v24.18.0，Python 3.11 + Pillow 10.4.0，Git Bash；本地静态服务用 `python -m http.server 8000`（后台）

---

### Task 1: 工具函数 `js/utils.js` + 单元测试（TDD）

**Files:**
- Create: `js/utils.js`
- Create: `tests/utils.test.js`

**Interfaces:**
- Consumes: 无
- Produces（后续所有任务使用这些精确签名）:
  - `pad2(n: number): string`
  - `parseDate(str: string): Date | null` — 本地零点，非法返回 null
  - `formatDate(date: Date): string` — `'YYYY-MM-DD'`
  - `startOfDay(date: Date): Date`
  - `daysTogether(startDate: string, today?: Date): number | null` — 开始当天 = 1
  - `nextAnniversary(anniversaries: {name,date,repeat}[], today?: Date): { name: string, date: string, daysLeft: number } | null`
  - `sha256Hex(text: string): Promise<string>` — 小写 hex（Node 24 与浏览器通用，用全局 `crypto.subtle`）

- [ ] **Step 1: 写失败的测试** `tests/utils.test.js`

```js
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "D:/Desktop/相册" && node --test tests/`
Expected: FAIL — `Cannot find module '../js/utils.js'`

- [ ] **Step 3: 实现 `js/utils.js`**

```js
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
```

- [ ] **Step 4: 运行测试确认全部通过**

Run: `cd "D:/Desktop/相册" && node --test tests/`
Expected: 12 tests pass, 0 fail

- [ ] **Step 5: 提交**

```bash
cd "D:/Desktop/相册" && git add js/utils.js tests/utils.test.js && git commit -m "feat: 日期计算与哈希工具函数及单测"
```

---

### Task 2: 种子数据 `data.json` + 占位图 + `.nojekyll`

**Files:**
- Create: `data.json`
- Create: `photos/p_demo1.png` … `photos/p_demo6.png`、`photos/thumbs/p_demo1.png` … `thumbs/p_demo6.png`（Pillow 生成）
- Create: `.nojekyll`（空文件）

**Interfaces:**
- Consumes: 无
- Produces: `data.json` 结构（字段名与设计文档 §5 一致：`site{title,names,startDate,passcodeHash,passcodeHint}`, `anniversaries[{id,name,date,repeat}]`, `letter{title,content}`, `easterEgg{word,clicks}`, `music[]`, `photos[{id,src,thumb,date,title,desc,location,hidden}]`）

- [ ] **Step 1: 用 Pillow 生成 6 张渐变占位图（主图 1200×800 + 缩略图 480×320）**

```bash
cd "D:/Desktop/相册" && PYTHONUTF8=1 python - <<'PY'
import os
from PIL import Image, ImageDraw, ImageFont

os.chdir(r'D:/Desktop/相册')
os.makedirs('photos/thumbs', exist_ok=True)

FONT = None
for p in [r'C:/Windows/Fonts/msyh.ttc', r'C:/Windows/Fonts/simhei.ttf', r'C:/Windows/Fonts/simsun.ttc']:
    if os.path.exists(p):
        FONT = p
        break

items = [
    ('p_demo1', (248,165,184), (224,92,110),  '我们在一起啦', '2023-05-20'),
    ('p_demo2', (255,211,165), (253,101,133), '第一次约会',   '2023-06-03'),
    ('p_demo3', (168,216,234), (95,159,214),  '夏天的海',     '2023-08-15'),
    ('p_demo4', (213,184,232), (155,111,192), '第一个情人节', '2024-02-14'),
    ('p_demo5', (255,214,165), (232,162,95),  '两周年',       '2025-05-20'),
    ('p_demo6', (251,194,235), (166,193,238), '待解锁的小惊喜','2024-12-24'),
]
W, H = 1200, 800
for pid, c1, c2, title, date in items:
    grad = Image.new('RGB', (1, H))
    for y in range(H):
        t = y / (H - 1)
        grad.putpixel((0, y), tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    img = grad.resize((W, H))
    d = ImageDraw.Draw(img)
    if FONT:
        f1 = ImageFont.truetype(FONT, 72)
        f2 = ImageFont.truetype(FONT, 40)
    else:
        f1 = f2 = ImageFont.load_default()
    d.text((W / 2, H / 2 - 40), title, font=f1, fill=(255, 255, 255), anchor='mm')
    d.text((W / 2, H / 2 + 50), date, font=f2, fill=(255, 255, 255), anchor='mm')
    d.text((W / 2, H - 60), '示例照片', font=f2, fill=(255, 255, 255), anchor='mm')
    img.save(f'photos/{pid}.png')
    img.resize((480, 320)).save(f'photos/thumbs/{pid}.png')
    print('ok', pid)
PY
ls photos photos/thumbs
```

Expected: 6 个 `ok p_demoN`，两个目录各 6 个 png

- [ ] **Step 2: 写 `data.json`**

```json
{
  "site": {
    "title": "我们的故事",
    "names": ["小宇", "小满"],
    "startDate": "2023-05-20",
    "passcodeHash": "1155b0007068f8e930964e11ee161fe2958854fa8c82746890802b8ec38c9e67",
    "passcodeHint": "在一起的那天（月日 4 位）"
  },
  "anniversaries": [
    { "id": "a1", "name": "在一起纪念日", "date": "2023-05-20", "repeat": "yearly" },
    { "id": "a2", "name": "每月小纪念日", "date": "2023-05-20", "repeat": "monthly" }
  ],
  "letter": {
    "title": "写给最爱的你",
    "content": "见字如面。\n\n看到这封信的你，一定已经发现了藏在爱心后面的小秘密。\n\n谢谢你陪我走过这么多日子，未来的路，我们还要一起慢慢走。\n\n—— 永远爱你的我"
  },
  "easterEgg": { "word": "我爱你", "clicks": 5 },
  "music": [],
  "photos": [
    { "id": "p_demo1", "src": "photos/p_demo1.png", "thumb": "photos/thumbs/p_demo1.png", "date": "2023-05-20", "title": "我们在一起啦", "desc": "从今天开始，故事有了主角", "location": "上海", "hidden": false },
    { "id": "p_demo2", "src": "photos/p_demo2.png", "thumb": "photos/thumbs/p_demo2.png", "date": "2023-06-03", "title": "第一次约会", "desc": "那天的晚霞很好看", "location": "上海·外滩", "hidden": false },
    { "id": "p_demo3", "src": "photos/p_demo3.png", "thumb": "photos/thumbs/p_demo3.png", "date": "2023-08-15", "title": "夏天的海", "desc": "第一次一起看海", "location": "厦门", "hidden": false },
    { "id": "p_demo4", "src": "photos/p_demo4.png", "thumb": "photos/thumbs/p_demo4.png", "date": "2024-02-14", "title": "第一个情人节", "desc": "花和你都很好看", "location": "杭州", "hidden": false },
    { "id": "p_demo5", "src": "photos/p_demo5.png", "thumb": "photos/thumbs/p_demo5.png", "date": "2025-05-20", "title": "两周年", "desc": "730 天，还在继续", "location": "家", "hidden": false },
    { "id": "p_demo6", "src": "photos/p_demo6.png", "thumb": "photos/thumbs/p_demo6.png", "date": "2024-12-24", "title": "待解锁的小惊喜", "desc": "藏在这封信里", "location": "秘密", "hidden": true }
  ]
}
```

- [ ] **Step 3: 创建 `.nojekyll` 并校验 JSON**

```bash
cd "D:/Desktop/相册" && touch .nojekyll && node -e "JSON.parse(require('fs').readFileSync('data.json','utf8')); console.log('json ok')"
```

Expected: `json ok`

- [ ] **Step 4: 提交**

```bash
cd "D:/Desktop/相册" && git add data.json .nojekyll photos && git commit -m "feat: 种子数据与占位示例照片"
```

---

### Task 3: 页面骨架 `index.html` + 全站样式 `css/style.css` + `.gitignore`

**Files:**
- Create: `index.html`
- Create: `css/style.css`
- Create: `.gitignore`

**Interfaces:**
- Consumes: 无
- Produces: DOM 契约（后续所有 JS 模块依赖这些 id/class）：
  - 暗号门：`#gate` `.gate`（含 `#gate-title` `#gate-form` `#gate-input` `#gate-hint` `#gate-error`）、body 初始类 `is-locked`
  - 特效：`#effects-canvas` `#effects-toggle`
  - 主体：`#app`、`#hero`（`#hero-title` `#hero-names` `#days-together` `#next-anniv`）、`#timeline`、`.footer`（`#footer-title` `#secret-btn`）
  - 灯箱：`#lightbox`（`.lb-close` `.lb-prev` `.lb-next` `.lb-img` `#lb-meta` `#lb-title` `#lb-desc`）
  - 情书：`#letter`（`.letter-close` `#letter-title` `#letter-content` `#letter-photos`）
  - 密语弹窗：`#secret-modal` `#secret-form` `#secret-input` `#secret-cancel`
  - 音乐：`#music-player` `.music-panel` `#music-title` `#music-play` `#music-prev` `#music-next` `#music-disc`
  - 通用工具类：`.is-hidden`（隐藏）、`body.no-scroll`（锁滚动）、`body.is-locked #app { display:none }`

- [ ] **Step 1: 写 `index.html`**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>我们的故事</title>
  <link rel="stylesheet" href="./css/style.css">
</head>
<body class="is-locked">

  <!-- 暗号门 -->
  <section id="gate" class="gate is-hidden" aria-label="暗号门">
    <div class="gate-inner">
      <div class="gate-emoji">♥</div>
      <h1 id="gate-title" class="gate-title">我们的故事</h1>
      <p class="gate-subtitle">输入暗号，进入我们的世界</p>
      <form id="gate-form" autocomplete="off">
        <input id="gate-input" type="password" placeholder="暗号" maxlength="32" required>
        <button type="submit">进入</button>
      </form>
      <p id="gate-hint" class="gate-hint"></p>
      <p id="gate-error" class="gate-error" aria-live="polite"></p>
    </div>
  </section>

  <!-- 飘落特效 -->
  <canvas id="effects-canvas" aria-hidden="true"></canvas>

  <!-- 应用主体 -->
  <div id="app" class="app">
    <button id="effects-toggle" class="effects-toggle" title="特效开关" aria-label="特效开关">✦</button>

    <header id="hero" class="hero">
      <h1 id="hero-title" class="hero-title"></h1>
      <p id="hero-names" class="hero-names"></p>
      <p class="hero-days">在一起 <span id="days-together">-</span> 天</p>
      <p id="next-anniv" class="hero-anniv"></p>
    </header>

    <main id="timeline" class="timeline"></main>

    <footer class="footer">
      <span id="footer-title"></span> · Made with ♥
      <button id="secret-btn" class="secret-btn" title="小秘密" aria-label="小秘密">✉</button>
    </footer>
  </div>

  <!-- 灯箱 -->
  <div id="lightbox" class="lightbox is-hidden" role="dialog" aria-modal="true">
    <button class="lb-close" aria-label="关闭">×</button>
    <button class="lb-prev" aria-label="上一张">‹</button>
    <figure class="lb-figure">
      <img class="lb-img" alt="">
      <figcaption class="lb-caption">
        <div class="lb-meta" id="lb-meta"></div>
        <div class="lb-title" id="lb-title"></div>
        <div class="lb-desc" id="lb-desc"></div>
      </figcaption>
    </figure>
    <button class="lb-next" aria-label="下一张">›</button>
  </div>

  <!-- 情书弹层 -->
  <div id="letter" class="letter is-hidden" role="dialog" aria-modal="true">
    <div class="letter-paper">
      <button class="letter-close" aria-label="关闭">×</button>
      <h2 id="letter-title" class="letter-title"></h2>
      <p id="letter-content" class="letter-content"></p>
      <div id="letter-photos" class="letter-photos"></div>
    </div>
  </div>

  <!-- 密语输入小弹窗 -->
  <div id="secret-modal" class="secret-modal is-hidden" role="dialog" aria-modal="true">
    <form id="secret-form" class="secret-box">
      <p class="secret-tip">输入密语，有一封特别的信</p>
      <input id="secret-input" type="text" placeholder="密语" maxlength="32">
      <div class="secret-actions">
        <button type="button" id="secret-cancel">算了</button>
        <button type="submit">打开</button>
      </div>
    </form>
  </div>

  <!-- 音乐播放器 -->
  <div id="music-player" class="music is-hidden">
    <div class="music-panel">
      <span id="music-title" class="music-title"></span>
      <div class="music-controls">
        <button id="music-prev" aria-label="上一首">⏮</button>
        <button id="music-play" aria-label="播放/暂停">▶</button>
        <button id="music-next" aria-label="下一首">⏭</button>
      </div>
    </div>
    <button id="music-disc" class="music-disc" aria-label="音乐">♪</button>
  </div>

  <script type="module" src="./js/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: 写 `css/style.css`**

```css
/* ---------- 基础 ---------- */
* { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --rose: #e05c6e;
  --rose-deep: #c94a5c;
  --rose-soft: #f6cdd4;
  --cream: #fdf6f0;
  --paper: #fffdf9;
  --ink: #4a3f3a;
  --ink-soft: #8a7b74;
  --gold: #d9a441;
  --radius: 16px;
  --shadow: 0 8px 24px rgba(74, 63, 58, .10);
  --font-title: "STKaiti", "KaiTi", "Kaiti SC", "Noto Serif SC", "SimSun", serif;
  --font-body: -apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
}
html { -webkit-text-size-adjust: 100%; }
body { font-family: var(--font-body); color: var(--ink); background: var(--cream); line-height: 1.6; min-height: 100vh; }
body.no-scroll { overflow: hidden; }
body.is-locked #app { display: none; }
.is-hidden { display: none !important; }
button { font: inherit; color: inherit; background: none; border: none; cursor: pointer; }
img { display: block; max-width: 100%; }

/* ---------- 暗号门 ---------- */
.gate { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; background: linear-gradient(160deg, #fbe9e7 0%, #f8d5d5 45%, #e9c3d8 100%); padding: 24px; }
.gate.is-fading { opacity: 0; pointer-events: none; transition: opacity .45s ease; }
.gate-inner { text-align: center; max-width: 360px; width: 100%; }
.gate-emoji { font-size: 42px; color: var(--rose); margin-bottom: 8px; }
.gate-title { font-family: var(--font-title); font-size: 34px; letter-spacing: 4px; margin-bottom: 6px; }
.gate-subtitle { color: var(--ink-soft); font-size: 14px; margin-bottom: 28px; }
#gate-form { display: flex; gap: 10px; }
#gate-input { flex: 1; min-width: 0; padding: 12px 16px; border: 1px solid var(--rose-soft); border-radius: 999px; font-size: 16px; background: rgba(255, 255, 255, .85); outline: none; }
#gate-input:focus { border-color: var(--rose); }
#gate-form button { padding: 12px 24px; border-radius: 999px; background: var(--rose); color: #fff; font-size: 16px; }
#gate-form button:active { transform: scale(.97); }
.gate-hint { margin-top: 16px; font-size: 13px; color: var(--ink-soft); }
.gate-error { margin-top: 10px; font-size: 13px; color: var(--rose-deep); min-height: 1.4em; }
.gate.shake .gate-inner { animation: shake .35s; }
@keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-8px); } 50% { transform: translateX(8px); } 75% { transform: translateX(-5px); } }

/* ---------- 特效画布 ---------- */
#effects-canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 30; }
.effects-toggle { position: fixed; top: 14px; right: 14px; z-index: 40; width: 38px; height: 38px; border-radius: 50%; background: rgba(255, 255, 255, .8); box-shadow: var(--shadow); color: var(--gold); font-size: 18px; }

/* ---------- 主体布局 ---------- */
.app { max-width: 720px; margin: 0 auto; padding: 0 16px 48px; }
@media (min-width: 1024px) { .app { max-width: 960px; } }

/* ---------- Hero ---------- */
.hero { text-align: center; padding: 72px 0 40px; }
.hero-title { font-family: var(--font-title); font-size: clamp(30px, 6vw, 44px); letter-spacing: 6px; margin-bottom: 14px; }
.hero-names { font-size: 20px; letter-spacing: 2px; margin-bottom: 26px; }
.hero-heart { color: var(--rose); font-size: 22px; padding: 0 10px; transition: transform .15s; }
.hero-heart:active { transform: scale(1.35); }
.hero-days { font-family: var(--font-title); font-size: 22px; margin-bottom: 10px; }
#days-together { color: var(--rose); font-size: 40px; font-weight: 700; padding: 0 6px; }
.hero-anniv { font-size: 14px; color: var(--ink-soft); }

/* ---------- 时间线 ---------- */
.timeline { margin-top: 24px; }
.timeline-empty { text-align: center; color: var(--ink-soft); padding: 60px 0; }
.tl-month { font-family: var(--font-title); font-size: 20px; color: var(--ink-soft); margin: 36px 0 16px 26px; letter-spacing: 2px; }
.tl-item { position: relative; padding-left: 26px; margin-bottom: 24px; }
.tl-item::before { content: ""; position: absolute; left: 6px; top: 0; bottom: -24px; width: 2px; background: var(--rose-soft); }
.tl-item:last-child::before { bottom: 8px; }
.tl-item::after { content: ""; position: absolute; left: 0; top: 10px; width: 14px; height: 14px; border-radius: 50%; background: var(--rose); border: 3px solid var(--cream); box-shadow: 0 0 0 2px var(--rose-soft); }
.tl-card { display: flex; gap: 14px; width: 100%; text-align: left; background: var(--paper); border-radius: var(--radius); box-shadow: var(--shadow); overflow: hidden; transition: transform .2s; }
.tl-card:hover { transform: translateY(-2px); }
.tl-thumb { width: 120px; height: 120px; object-fit: cover; flex: none; background: var(--rose-soft); }
.tl-body { padding: 10px 12px 10px 0; min-width: 0; display: flex; flex-direction: column; gap: 2px; justify-content: center; }
.tl-date { font-size: 12px; color: var(--rose); letter-spacing: 1px; }
.tl-title { font-size: 16px; font-weight: 600; }
.tl-desc { font-size: 13px; color: var(--ink-soft); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.tl-loc { font-size: 12px; color: var(--ink-soft); }

/* ---------- 灯箱 ---------- */
.lightbox { position: fixed; inset: 0; z-index: 60; background: rgba(30, 24, 22, .92); display: flex; align-items: center; justify-content: center; animation: fadeIn .25s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.lb-figure { max-width: 92vw; max-height: 90vh; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.lb-img { max-width: 92vw; max-height: 72vh; border-radius: 8px; box-shadow: 0 12px 40px rgba(0, 0, 0, .5); opacity: 1; transform: scale(1); filter: blur(0); transition: opacity .3s ease, transform .3s ease, filter .3s ease; background: #2a2320; }
.lb-img.is-switching { opacity: 0; transform: scale(.96); filter: blur(3px); }
.lb-caption { color: #f5efe9; text-align: center; max-width: 640px; }
.lb-meta { font-size: 12px; color: rgba(245, 239, 233, .65); letter-spacing: 1px; }
.lb-title { font-size: 17px; margin-top: 2px; }
.lb-desc { font-size: 13px; color: rgba(245, 239, 233, .8); margin-top: 2px; }
.lb-close, .lb-prev, .lb-next { position: absolute; color: #f5efe9; font-size: 34px; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: rgba(255, 255, 255, .1); }
.lb-close { top: 16px; right: 16px; }
.lb-prev { left: 10px; top: 50%; transform: translateY(-50%); }
.lb-next { right: 10px; top: 50%; transform: translateY(-50%); }
@media (max-width: 600px) {
  .lb-prev { left: 4px; }
  .lb-next { right: 4px; }
  .lb-close, .lb-prev, .lb-next { font-size: 26px; width: 40px; height: 40px; }
}

/* ---------- 情书 ---------- */
.letter { position: fixed; inset: 0; z-index: 65; background: rgba(30, 24, 22, .78); display: flex; align-items: center; justify-content: center; padding: 20px; animation: fadeIn .3s ease; }
.letter-paper { position: relative; width: 100%; max-width: 560px; max-height: 86vh; overflow-y: auto; background: var(--paper); border-radius: 12px; padding: 40px 30px 30px; box-shadow: 0 20px 60px rgba(0, 0, 0, .4); background-image: repeating-linear-gradient(transparent, transparent 31px, rgba(224, 92, 110, .12) 32px); }
.letter-close { position: absolute; top: 10px; right: 14px; font-size: 26px; color: var(--ink-soft); }
.letter-title { font-family: var(--font-title); text-align: center; font-size: 24px; margin-bottom: 18px; letter-spacing: 2px; }
.letter-content { white-space: pre-wrap; font-size: 15px; line-height: 32px; min-height: 2em; cursor: pointer; }
.letter-photos { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 24px; }
.letter-photo { background: #fff; padding: 6px 6px 10px; border-radius: 4px; box-shadow: 0 4px 14px rgba(0, 0, 0, .15); transform: rotate(-2deg); transition: transform .2s; max-width: 150px; }
.letter-photo:nth-child(even) { transform: rotate(2deg); }
.letter-photo:hover { transform: rotate(0) scale(1.04); }
.letter-photo img { width: 140px; height: 105px; object-fit: cover; border-radius: 2px; }
.letter-photo span { display: block; text-align: center; font-size: 12px; color: var(--ink-soft); margin-top: 4px; }

/* ---------- 密语弹窗 ---------- */
.secret-modal { position: fixed; inset: 0; z-index: 70; background: rgba(30, 24, 22, .6); display: flex; align-items: center; justify-content: center; padding: 20px; }
.secret-box { background: var(--paper); border-radius: 14px; padding: 22px; width: 100%; max-width: 300px; display: flex; flex-direction: column; gap: 12px; }
.secret-tip { font-size: 14px; color: var(--ink-soft); }
.secret-box input { padding: 10px 14px; border: 1px solid var(--rose-soft); border-radius: 10px; font-size: 15px; outline: none; }
.secret-actions { display: flex; justify-content: flex-end; gap: 10px; }
.secret-actions button { padding: 8px 18px; border-radius: 999px; font-size: 14px; }
.secret-actions button[type="submit"] { background: var(--rose); color: #fff; }

/* ---------- 音乐播放器 ---------- */
.music { position: fixed; right: 16px; bottom: 20px; z-index: 45; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.music-disc { width: 46px; height: 46px; border-radius: 50%; background: var(--rose); color: #fff; font-size: 20px; box-shadow: var(--shadow); display: flex; align-items: center; justify-content: center; }
.music.is-playing .music-disc { animation: spin 6s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.music-panel { display: none; background: var(--paper); border-radius: 14px; box-shadow: var(--shadow); padding: 10px 14px; text-align: right; }
.music.is-open .music-panel { display: block; }
.music-title { font-size: 12px; color: var(--ink-soft); display: block; margin-bottom: 4px; max-width: 180px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.music-controls { display: flex; gap: 8px; justify-content: flex-end; }
.music-controls button { font-size: 15px; padding: 2px 8px; }

/* ---------- 页脚与其他 ---------- */
.footer { text-align: center; margin-top: 60px; font-size: 12px; color: var(--ink-soft); }
.secret-btn { color: var(--ink-soft); font-size: 14px; padding: 0 4px; }
.load-error { text-align: center; padding: 120px 0; color: var(--ink-soft); }

@media (max-width: 480px) {
  .tl-thumb { width: 96px; height: 96px; }
  .hero { padding-top: 56px; }
  .lb-img { max-height: 64vh; }
}
```

- [ ] **Step 3: 写 `.gitignore`**

```gitignore
admin/
originals/
node_modules/
```

- [ ] **Step 4: 骨架自检（此时 main.js 未创建，属预期 404）**

```bash
cd "D:/Desktop/相册" && (python -m http.server 8000 >/dev/null 2>&1 &) ; sleep 1; curl -s -o /dev/null -w "index %{http_code}\n" http://localhost:8000/index.html; curl -s -o /dev/null -w "css %{http_code}\n" http://localhost:8000/css/style.css; curl -s -o /dev/null -w "data %{http_code}\n" http://localhost:8000/data.json
```

Expected: `index 200`、`css 200`、`data 200`（js/main.js 404 属预期，Task 4 创建）

- [ ] **Step 5: 提交**

```bash
cd "D:/Desktop/相册" && git add index.html css/style.css .gitignore && git commit -m "feat: 页面骨架与全站样式"
```

---

### Task 4: 启动流程与暗号门 `js/main.js`

**Files:**
- Create: `js/main.js`

**Interfaces:**
- Consumes: `sha256Hex`（utils.js）；Task 3 的 DOM 契约；后续任务的模块导出 `initHero(data, opts)`、`renderTimeline(photos, onPhotoClick)`、`initLightbox()`、`initEffects()`、`initMusic(tracks)`、`initLetter(data, lightbox)`
- Produces: `main.js` 完整装配（本任务先接入 `initEffects`，其余模块在各自任务完成后按注释接线；为让本任务可独立验证，本任务先把 hero/timeline/lightbox/music/letter 的 import 写成对尚不存在模块的**静态 import 不可行** —— 因此本任务 `main.js` 直接写最终版，但 `enter()` 中先用条件动态 import 兜底：模块不存在时跳过）

> 实现说明：为避免 Task 4–10 之间互相阻塞，main.js 用 `Promise.allSettled` + 动态 `import()` 装配尚未存在的模块；Task 10 完成后这些模块全部存在，效果即完整。

- [ ] **Step 1: 写 `js/main.js`**

```js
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
```

- [ ] **Step 2: 浏览器验证暗号门**

确保静态服务在跑（Task 3 已后台启动 `python -m http.server 8000`，如已停则重启）：
打开 `http://localhost:8000/`
Expected:
1. 看到暗号门（标题「我们的故事」、提示语）
2. 输入错误暗号 → 输入框抖动 + 「暗号不对哦，再想想～」
3. 输入 `0520` 回车 → 暗号门淡出，进入主页（此时 hero 还是空壳，属预期）
4. 刷新页面 → 直接进主页，不再要求暗号
5. DevTools Application 里 `localStorage.albumUnlocked = "1"`；删掉它并刷新 → 暗号门重新出现

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/main.js && git commit -m "feat: 启动流程与暗号门"
```

---

### Task 5: Hero 恋爱计时 / 纪念日倒数 / 爱心彩蛋入口 `js/hero.js`

**Files:**
- Create: `js/hero.js`

**Interfaces:**
- Consumes: `daysTogether`, `nextAnniversary`, `parseDate`（utils.js）；DOM `#hero-title` `#hero-names` `#days-together` `#next-anniv`
- Produces: `initHero(data, { onHeartReach?: () => void }): { update: () => void }`；爱心按钮 `#hero-heart`，连点达到 `data.easterEgg.clicks`（间隔 >3s 清零）时调用 `onHeartReach`

- [ ] **Step 1: 写 `js/hero.js`**

```js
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
```

- [ ] **Step 2: 浏览器验证**

刷新 `http://localhost:8000/`（先在 DevTools 清掉 `albumUnlocked` 再过关，或直接已解锁）
Expected（今天 2026-12-28，startDate 2023-05-20）：
- 显示「小宇 ♥ 小满」
- 「在一起 1319 天」——手算核对：2023-05-20 → 2026-12-28 共 1318 天差 +1 = 1319（`node -e` 复算：见 Step 3）
- 「下一个纪念日：每月小纪念日 · 2027 年 1 月 20 日 · 还有 23 天」（每月 20 号早于每年纪念日 5-20，取最近）
- 点爱心 4 次无反应，第 5 次触发 `onHeartReach`（当前 letter 模块未就绪，控制台无报错即可）

- [ ] **Step 3: 复算天数**

```bash
node -e "console.log(Math.round((new Date(2026,11,28)-new Date(2023,4,20))/86400000)+1)"
```

Expected: `1319`

- [ ] **Step 4: 提交**

```bash
cd "D:/Desktop/相册" && git add js/hero.js && git commit -m "feat: 恋爱计时、纪念日倒数与爱心彩蛋入口"
```

---

### Task 6: 时间线相册 `js/timeline.js`

**Files:**
- Create: `js/timeline.js`

**Interfaces:**
- Consumes: `parseDate`（utils.js）；DOM `#timeline`
- Produces: `renderTimeline(photos, onPhotoClick?: (indexInVisibleList: number) => void): Photo[]` — 渲染非 hidden 照片（按 date 升序、按年月分组），返回排序后的可见照片数组（索引即 `onPhotoClick` 回调的 index）

- [ ] **Step 1: 写 `js/timeline.js`**

```js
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
```

- [ ] **Step 2: 浏览器验证**

刷新 `http://localhost:8000/`
Expected:
- 5 张非隐藏照片按时间升序：2023-05、2023-06、2023-08、2024-02、2025-05 五个分组，每组月份标题正确
- 隐藏照片 `p_demo6`（2024-12）**不出现**
- 卡片含缩略图、日期（如「5 月 20 日」）、标题、描述、地点
- 点击卡片目前无反应（lightbox 未接入，属预期）

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/timeline.js && git commit -m "feat: 时间线相册渲染"
```

---

### Task 7: 胶片感灯箱 `js/lightbox.js`

**Files:**
- Create: `js/lightbox.js`

**Interfaces:**
- Consumes: DOM `#lightbox` `.lb-close` `.lb-prev` `.lb-next` `.lb-img` `#lb-meta` `#lb-title` `#lb-desc`
- Produces: `initLightbox(): { openList(photos: Photo[], index?: number): void }` — 供时间线与情书弹层调用

- [ ] **Step 1: 写 `js/lightbox.js`**

```js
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
    document.body.classList.remove('no-scroll');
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
```

- [ ] **Step 2: 浏览器验证**

刷新页面并过暗号门：
Expected:
1. 点第 1 张卡片 → 全屏深色灯箱，大图 + 说明（`2023-05-20 · 上海` / 我们在一起啦 / 从今天开始，故事有了主角）
2. `→` / 右按钮切到下一张，有淡出-淡入过渡；`←` 返回；在最后一张按 `→` 回到第一张
3. `Esc` 或点遮罩空白处或 × 关闭；关闭后页面可滚动
4. 移动模拟（DevTools 手机模式）左右滑动可切换
5. 灯箱只包含 5 张时间线照片，不含隐藏照片

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/lightbox.js && git commit -m "feat: 胶片感灯箱浏览"
```

---

### Task 8: 飘落特效 `js/effects.js`

**Files:**
- Create: `js/effects.js`

**Interfaces:**
- Consumes: DOM `#effects-canvas` `#effects-toggle`；`localStorage.effectsOn`（`"1"`/`"0"`）
- Produces: `initEffects(data?): void` — main.js 调用

- [ ] **Step 1: 写 `js/effects.js`**

```js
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
```

- [ ] **Step 2: 浏览器验证**

刷新页面：
Expected:
1. 页面有爱心/星光粒子缓慢飘落（在卡片上方但不挡点击）
2. 点右上角 ✦ 关闭特效（粒子消失，图标变 ✧）；刷新页面仍保持关闭（`localStorage.effectsOn="0"`）；再点开恢复
3. devtools 手机模式（390×844）粒子正常铺满、无横向滚动条

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/effects.js && git commit -m "feat: 爱心星光飘落特效与开关"
```

---

### Task 9: 音乐播放器 `js/music.js`

**Files:**
- Create: `js/music.js`

**Interfaces:**
- Consumes: DOM `#music-player` `.music-panel` `#music-title` `#music-play` `#music-prev` `#music-next` `#music-disc`；`data.music[]` 元素 `{id, title, artist, src}`
- Produces: `initMusic(tracks): { tryPlay(): void }` — 列表为空时保持隐藏并返回空实现

- [ ] **Step 1: 写 `js/music.js`**

```js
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
```

- [ ] **Step 2: 浏览器验证（空列表场景）**

刷新页面：
Expected: 右下角**没有**音乐播放器（`data.music = []`）。真实 mp3 播放验证放在 Task 12 上传音乐后做。

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/music.js && git commit -m "feat: 背景音乐播放器"
```

---

### Task 10: 情书弹层与彩蛋 `js/letter.js` + 整站联调

**Files:**
- Create: `js/letter.js`

**Interfaces:**
- Consumes: DOM `#letter` `.letter-close` `#letter-title` `#letter-content` `#letter-photos` `#secret-btn` `#secret-modal` `#secret-form` `#secret-input` `#secret-cancel`；`lightbox.openList(photos, index)`；`data.letter{title,content}`、`data.photos[].hidden`、`data.easterEgg.word`
- Produces: `initLetter(data, lightbox): { open(): void }`

- [ ] **Step 1: 写 `js/letter.js`**

```js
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

  /* 密语入口 */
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
    if (isOpen) close();
    else if (!modal.classList.contains('is-hidden')) modal.classList.add('is-hidden');
  });

  return { open };
}
```

- [ ] **Step 2: 整站浏览器联调**

刷新 `http://localhost:8000/`：
Expected:
1. 连点名字旁 ♥ 5 次 → 情书弹层：标题「写给最爱的你」，正文逐字出现；中途点击正文 → 立即全文；底部出现 1 张隐藏照片「待解锁的小惊喜」
2. 点隐藏照片 → 灯箱打开（只有这 1 张），Esc 关闭灯箱
3. 关闭情书 → 页面恢复滚动
4. 页脚点 ✉ → 弹出密语框：输入错的 → 占位文字变「不对哦，再想想」；输入「我爱你」→ 打开情书
5. 全部模块联动无控制台报错

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add js/letter.js && git commit -m "feat: 彩蛋情书弹层与密语入口"
```

---

### Task 11: 管理服务端 `admin/server.js`

**Files:**
- Create: `admin/server.js`

**Interfaces:**
- Consumes: 仓库根 `data.json`；Node 内置 `http` `fs` `path` `crypto` `child_process` `url`；Node ≥22 ESM 自动探测（本机 v24）
- Produces（Task 12 前端调用这些 HTTP 接口）:
  - `GET /` `/admin.css` `/admin.js` → admin/ 静态；`GET /preview/*` → 仓库根静态（预览站点）
  - `GET /api/data` → data.json 内容（不存在返回默认骨架）
  - `PUT /api/data` ← 完整 data JSON（可带 `site.passcode` 明文）；→ `{ ok: true, passcodeHash }`；服务端哈希并剥离明文
  - `POST /api/file?kind=photo|thumb|original|music&id=<id>&ext=<ext>` 原始二进制 body ≤50MB → `{ ok: true, path }`
  - `DELETE /api/file?kind=&id=&ext=` → `{ ok: true }`
  - `GET /api/status` → `{ lastCommit, remoteUrl, hasRemote }`
  - `POST /api/publish` → `{ ok, log }`

- [ ] **Step 1: 写 `admin/server.js`**

```js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 8787;
const HOST = '127.0.0.1';
const DATA_FILE = path.join(ROOT, 'data.json');

const DEFAULT_DATA = {
  site: { title: '我们的故事', names: ['', ''], startDate: '', passcodeHash: '', passcodeHint: '' },
  anniversaries: [],
  letter: { title: '', content: '' },
  easterEgg: { word: '', clicks: 5 },
  music: [],
  photos: [],
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const KIND_DIRS = { photo: 'photos', thumb: 'photos/thumbs', original: 'originals', music: 'assets/music' };
const EXTS = new Set(['webp', 'jpg', 'png', 'mp3']);
const ID_RE = /^[a-z0-9_]{1,40}$/;

function readData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('请求体过大'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function safeJoin(base, rel) {
  const target = path.resolve(base, rel);
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

function serveStatic(res, filePath) {
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
}

function stamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = url.pathname;
    const method = req.method;

    if (pathname === '/api/data' && method === 'GET') {
      return sendJson(res, 200, readData());
    }

    if (pathname === '/api/data' && method === 'PUT') {
      const buf = await readBody(req, 10 * 1024 * 1024);
      let body;
      try { body = JSON.parse(buf.toString('utf8')); } catch { return sendJson(res, 400, { ok: false, error: 'JSON 格式错误' }); }
      if (!body || typeof body !== 'object' || !body.site) return sendJson(res, 400, { ok: false, error: '数据缺少 site 字段' });
      const cur = readData();
      const site = body.site;
      if (typeof site.passcode === 'string' && site.passcode.trim() !== '') {
        site.passcodeHash = sha256(site.passcode.trim());
      }
      delete site.passcode;
      if (!site.passcodeHash) site.passcodeHash = (cur.site && cur.site.passcodeHash) || '';
      fs.writeFileSync(DATA_FILE, JSON.stringify(body, null, 2) + '\n', 'utf8');
      return sendJson(res, 200, { ok: true, passcodeHash: site.passcodeHash });
    }

    if (pathname === '/api/file' && method === 'POST') {
      const kind = url.searchParams.get('kind');
      const id = url.searchParams.get('id') || '';
      const ext = (url.searchParams.get('ext') || '').toLowerCase();
      const dir = KIND_DIRS[kind];
      if (!dir || !ID_RE.test(id) || !EXTS.has(ext)) return sendJson(res, 400, { ok: false, error: '参数不合法' });
      const buf = await readBody(req, 50 * 1024 * 1024);
      const dirPath = path.join(ROOT, dir);
      fs.mkdirSync(dirPath, { recursive: true });
      const target = safeJoin(dirPath, `${id}.${ext}`);
      if (!target) return sendJson(res, 400, { ok: false, error: '路径不合法' });
      fs.writeFileSync(target, buf);
      return sendJson(res, 200, { ok: true, path: path.relative(ROOT, target).split(path.sep).join('/') });
    }

    if (pathname === '/api/file' && method === 'DELETE') {
      const kind = url.searchParams.get('kind');
      const id = url.searchParams.get('id') || '';
      const ext = (url.searchParams.get('ext') || '').toLowerCase();
      const dir = KIND_DIRS[kind];
      if (!dir || !ID_RE.test(id) || !EXTS.has(ext)) return sendJson(res, 400, { ok: false, error: '参数不合法' });
      const target = safeJoin(path.join(ROOT, dir), `${id}.${ext}`);
      if (!target) return sendJson(res, 400, { ok: false, error: '路径不合法' });
      try { fs.unlinkSync(target); } catch {}
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/status' && method === 'GET') {
      const last = git(['log', '-1', '--format=%s']);
      const remote = git(['remote', 'get-url', 'origin']);
      const remoteUrl = remote.status === 0 ? remote.stdout.trim() : '';
      return sendJson(res, 200, {
        lastCommit: last.status === 0 ? last.stdout.trim() : '',
        remoteUrl,
        hasRemote: remoteUrl !== '',
      });
    }

    if (pathname === '/api/publish' && method === 'POST') {
      const steps = [];
      const run = (args) => {
        const r = git(args);
        steps.push([r.stdout, r.stderr].filter(Boolean).join(''));
        return r;
      };
      const add = run(['add', '-A']);
      if (add.status !== 0) return sendJson(res, 200, { ok: false, log: steps.join('\n') });
      const staged = git(['diff', '--cached', '--quiet']).status !== 0;
      if (staged) {
        const commit = run(['commit', '-m', `更新相册 ${stamp(new Date())}`]);
        if (commit.status !== 0) return sendJson(res, 200, { ok: false, log: steps.join('\n') });
      }
      const remote = git(['remote', 'get-url', 'origin']);
      if (remote.status !== 0) {
        return sendJson(res, 200, { ok: false, log: steps.join('\n') + '\n尚未配置 GitHub 远程仓库：\n  git remote add origin https://github.com/<用户名>/<仓库名>.git' });
      }
      const push = run(['push']);
      if (push.status !== 0 || push.error) {
        return sendJson(res, 200, { ok: false, log: steps.join('\n') + '\n推送失败。请确认：\n  1. 代理 127.0.0.1:7897 正在运行（仓库已配置 http.proxy）\n  2. 已通过 GitHub 登录授权（首次可手动 git push 一次）' });
      }
      return sendJson(res, 200, { ok: true, log: steps.join('\n') || '已发布' });
    }

    if (method === 'GET') {
      if (pathname === '/' || pathname === '/admin.html') return serveStatic(res, path.join(__dirname, 'admin.html'));
      if (pathname === '/admin.css') return serveStatic(res, path.join(__dirname, 'admin.css'));
      if (pathname === '/admin.js') return serveStatic(res, path.join(__dirname, 'admin.js'));
      if (pathname === '/preview' || pathname === '/preview/') return serveStatic(res, path.join(ROOT, 'index.html'));
      if (pathname.startsWith('/preview/')) {
        let rel = '';
        try { rel = decodeURIComponent(pathname.slice('/preview/'.length)); } catch {}
        const target = safeJoin(ROOT, rel);
        if (target) return serveStatic(res, target);
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Server error: ' + err.message);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`相册管理已启动：http://${HOST}:${PORT}/`);
  console.log(`本地预览地址：http://${HOST}:${PORT}/preview/`);
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', `http://${HOST}:${PORT}/`], { detached: true, stdio: 'ignore' }).unref();
  }
});
```

- [ ] **Step 2: 启动服务并用 curl 验证 API**

```bash
cd "D:/Desktop/相册" && (node admin/server.js > /tmp/album-admin.log 2>&1 &) ; sleep 2
echo "--- GET /api/data ---"; curl -s http://127.0.0.1:8787/api/data | head -c 200; echo
echo "--- GET /api/status ---"; curl -s http://127.0.0.1:8787/api/status
echo; echo "--- preview index ---"; curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/preview/
echo "--- preview data ---"; curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/preview/data.json
echo "--- traversal guard ---"; curl -s -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:8787/preview/..%2f..%2fWindows/win.ini"
echo "--- bad id ---"; curl -s -X POST "http://127.0.0.1:8787/api/file?kind=photo&id=../x&ext=webp" -d "x"
echo; echo "--- PUT passcode hashing ---"
curl -s -X PUT http://127.0.0.1:8787/api/data -H "Content-Type: application/json" --data-binary @data.json
echo; node -e "const d=JSON.parse(require('fs').readFileSync('data.json','utf8')); console.log('hash ok:', d.site.passcodeHash==='1155b0007068f8e930964e11ee161fe2958854fa8c82746890802b8ec38c9e67', 'no plain:', !('passcode' in d.site))"
```

Expected:
- `GET /api/data` 返回 JSON；`/api/status` 返回 `{lastCommit:"feat: ...", remoteUrl:"", hasRemote:false}`
- preview 两个 `200`；traversal 返回 `404`（safeJoin 拦截）；bad id 返回 `{"ok":false,"error":"参数不合法"}`
- PUT 返回 `{"ok":true,"passcodeHash":"1155b000..."}`；`hash ok: true no plain: true`
- 注：data.json 会被重新格式化写回（无实质变化，`git diff` 应无差异或仅格式）

- [ ] **Step 3: 验证文件上传/删除端点**

```bash
cd "D:/Desktop/相册" && printf 'hello' > /tmp/t.bin
curl -s -X POST "http://127.0.0.1:8787/api/file?kind=original&id=test_tmp&ext=jpg" --data-binary @/tmp/t.bin
echo; ls originals/
curl -s -X DELETE "http://127.0.0.1:8787/api/file?kind=original&id=test_tmp&ext=jpg"; echo
ls originals/ ; rm -f /tmp/t.bin
```

Expected: 上传返回 `{"ok":true,"path":"originals/test_tmp.jpg"}`，`originals/` 出现该文件；删除返回 `{"ok":true}` 后文件消失

- [ ] **Step 4: 无 git 提交（admin/ 在 .gitignore 中，按设计不入库）。停止测试服务**

```bash
netstat -ano | grep ":8787" | grep LISTENING | awk '{print $5}' | sort -u | xargs -r -n1 taskkill //F //PID 2>/dev/null; echo stopped
```

---

### Task 12: 管理前端 `admin/admin.html` `admin.css` `admin.js` + `启动管理.bat`

**Files:**
- Create: `admin/admin.html`
- Create: `admin/admin.css`
- Create: `admin/admin.js`
- Create: `admin/启动管理.bat`

**Interfaces:**
- Consumes: Task 11 的 HTTP API（`/api/data` GET/PUT、`/api/file` POST/DELETE、`/api/status`、`/api/publish`、`/preview/`）
- Produces: 三个标签页「照片 / 设置 / 发布」；自动存盘（防抖 600ms）；照片拖拽压缩流程（主图 ≤1920 WebP 0.82 回退 JPEG 0.85；缩略图 ≤480 WebP 0.78 回退 JPEG 0.8；原图进 `originals/`）

- [ ] **Step 1: 写 `admin/admin.html`**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>相册管理</title>
<link rel="stylesheet" href="/admin.css">
</head>
<body>
<header class="topbar">
  <h1>相册管理</h1>
  <nav class="tabs">
    <button class="tab-btn is-active" data-tab="photos">照片</button>
    <button class="tab-btn" data-tab="settings">设置</button>
    <button class="tab-btn" data-tab="publish">发布</button>
  </nav>
  <span id="save-status" class="save-status">加载中…</span>
</header>

<main>
  <section id="tab-photos" class="tab is-active">
    <div id="dropzone" class="dropzone">
      <p>把照片拖到这里，或点击选择（支持 JPG / PNG / WebP，可多选）</p>
      <input id="file-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
    </div>
    <p id="upload-status" class="upload-status"></p>
    <div id="photo-list" class="photo-list"></div>
  </section>

  <section id="tab-settings" class="tab">
    <fieldset><legend>站点</legend>
      <label>标题 <input id="set-title" type="text"></label>
      <label>名字 1 <input id="set-name1" type="text"></label>
      <label>名字 2 <input id="set-name2" type="text"></label>
      <label>在一起开始日期 <input id="set-start" type="date"></label>
    </fieldset>
    <fieldset><legend>暗号</legend>
      <label>暗号（当前：<span id="passcode-state">未设置</span>）<input id="set-passcode" type="password" placeholder="已设置（留空不修改）" autocomplete="new-password"></label>
      <label>提示语 <input id="set-hint" type="text"></label>
    </fieldset>
    <fieldset><legend>纪念日</legend>
      <div id="anniv-list"></div>
      <button id="add-anniv" type="button">+ 添加纪念日</button>
    </fieldset>
    <fieldset><legend>情书</legend>
      <label>标题 <input id="set-letter-title" type="text"></label>
      <label>正文 <textarea id="set-letter-content" rows="6"></textarea></label>
    </fieldset>
    <fieldset><legend>彩蛋</legend>
      <label>密语 <input id="set-egg-word" type="text"></label>
      <label>爱心点击次数 <input id="set-egg-clicks" type="number" min="1" max="20"></label>
    </fieldset>
    <fieldset><legend>音乐</legend>
      <label>上传 mp3 <input id="music-file" type="file" accept=".mp3,audio/mpeg"></label>
      <div id="music-list"></div>
    </fieldset>
  </section>

  <section id="tab-publish" class="tab">
    <p><a href="/preview/" target="_blank" rel="noopener">打开本地预览 ↗</a></p>
    <p class="pub-status">最近提交：<span id="pub-last">-</span></p>
    <p class="pub-status">远程仓库：<span id="pub-remote">-</span></p>
    <button id="publish-btn" class="primary">发布到 GitHub</button>
    <pre id="pub-log" class="pub-log"></pre>
  </section>
</main>
<script type="module" src="/admin.js"></script>
</body>
</html>
```

- [ ] **Step 2: 写 `admin/admin.css`**

```css
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif; color: #3d3531; background: #f6f2ee; line-height: 1.5; }
.topbar { display: flex; align-items: center; gap: 20px; padding: 12px 20px; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .06); position: sticky; top: 0; z-index: 10; }
.topbar h1 { font-size: 18px; }
.tabs { display: flex; gap: 6px; }
.tab-btn { padding: 6px 16px; border-radius: 999px; border: 1px solid #ddd; background: #fff; cursor: pointer; font-size: 14px; }
.tab-btn.is-active { background: #e05c6e; border-color: #e05c6e; color: #fff; }
.save-status { margin-left: auto; font-size: 13px; color: #8a7b74; }
main { max-width: 860px; margin: 0 auto; padding: 20px; }
.tab { display: none; }
.tab.is-active { display: block; }
.dropzone { border: 2px dashed #d9b8b8; border-radius: 12px; padding: 34px 16px; text-align: center; color: #8a7b74; cursor: pointer; background: #fff; transition: .15s; }
.dropzone.is-over { border-color: #e05c6e; background: #fff3f4; }
.upload-status { min-height: 1.6em; font-size: 13px; color: #8a7b74; margin: 8px 2px; }
.photo-list { display: flex; flex-direction: column; gap: 12px; }
.photo-row { display: flex; gap: 14px; background: #fff; border-radius: 12px; padding: 12px; align-items: flex-start; box-shadow: 0 2px 8px rgba(0, 0, 0, .05); }
.photo-thumb { width: 110px; height: 82px; object-fit: cover; border-radius: 8px; flex: none; background: #eee; }
.photo-fields { flex: 1; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; min-width: 0; }
.photo-fields input[type="text"], .photo-fields input[type="date"] { padding: 6px 10px; border: 1px solid #ddd; border-radius: 8px; font-size: 13px; min-width: 0; }
.photo-fields input[type="text"] { flex: 1 1 120px; }
.photo-hidden { display: flex; align-items: center; gap: 4px; font-size: 13px; color: #8a7b74; white-space: nowrap; }
.danger { padding: 6px 12px; border-radius: 8px; border: 1px solid #e8b4b4; color: #c94a5c; background: #fff; cursor: pointer; font-size: 13px; }
.danger:hover { background: #fff3f4; }
fieldset { border: 1px solid #e7ddd6; border-radius: 12px; background: #fff; padding: 14px 16px; margin-bottom: 16px; }
legend { padding: 0 8px; font-weight: 600; font-size: 14px; }
fieldset label { display: block; font-size: 13px; color: #6b5f59; margin-bottom: 10px; }
fieldset label input[type="text"], fieldset label input[type="password"], fieldset label input[type="date"], fieldset label input[type="number"], fieldset label textarea { display: block; width: 100%; margin-top: 4px; padding: 8px 10px; border: 1px solid #ddd; border-radius: 8px; font-size: 14px; font-family: inherit; }
.anniv-row, .music-row { display: flex; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.anniv-row input, .anniv-row select, .music-row input { padding: 6px 10px; border: 1px solid #ddd; border-radius: 8px; font-size: 13px; }
.anniv-row input[type="text"], .music-row input { flex: 1 1 120px; }
#add-anniv { padding: 6px 14px; border-radius: 8px; border: 1px dashed #c9a3a3; background: #fff; color: #e05c6e; cursor: pointer; font-size: 13px; }
.pub-status { font-size: 14px; margin-bottom: 8px; color: #6b5f59; }
.primary { padding: 10px 28px; border-radius: 999px; background: #e05c6e; color: #fff; border: none; font-size: 15px; cursor: pointer; }
.primary:disabled { opacity: .6; cursor: default; }
.pub-log { margin-top: 14px; background: #2d2a28; color: #e8e2dc; padding: 14px; border-radius: 10px; font-size: 12px; white-space: pre-wrap; word-break: break-all; min-height: 60px; max-height: 320px; overflow-y: auto; }
a { color: #c94a5c; }
```

- [ ] **Step 3: 写 `admin/admin.js`**

```js
const $ = (id) => document.getElementById(id);
let data = null;
let saveTimer = 0;

function setStatus(text) { $('save-status').textContent = text; }

async function loadData() {
  const res = await fetch('/api/data');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  data = await res.json();
  data.site = data.site || {};
  data.anniversaries = data.anniversaries || [];
  data.letter = data.letter || { title: '', content: '' };
  data.easterEgg = data.easterEgg || { word: '', clicks: 5 };
  data.music = data.music || [];
  data.photos = data.photos || [];
}

function scheduleSave() {
  setStatus('保存中…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveData, 600);
}

async function saveData() {
  try {
    const res = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const out = await res.json();
    if (out.passcodeHash !== undefined) data.site.passcodeHash = out.passcodeHash;
    delete data.site.passcode;
    $('set-passcode').value = '';
    updatePasscodeState();
    setStatus('已保存 ✓');
  } catch (err) {
    setStatus('保存失败：' + err.message);
  }
}

function updatePasscodeState() {
  $('passcode-state').textContent = data.site.passcodeHash ? '已设置' : '未设置';
}

function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ---------- 选项卡 ---------- */
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-active', t.id === 'tab-' + btn.dataset.tab));
    if (btn.dataset.tab === 'publish') refreshStatus();
  });
});

/* ---------- 照片 ---------- */
const dropzone = $('dropzone');
const fileInput = $('file-input');
dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { handleFiles([...fileInput.files]); fileInput.value = ''; });
dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-over'));
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('is-over');
  handleFiles([...e.dataTransfer.files]);
});

function setUploadStatus(t) { $('upload-status').textContent = t; }

function randomId() {
  const s = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let tail = '';
  for (let i = 0; i < 4; i++) tail += s[Math.floor(Math.random() * s.length)];
  return 'p_' + Date.now() + '_' + tail;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('图片编码失败'))), type, quality));
}

async function encode(bmp, maxEdge, quality) {
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  let blob = await canvasToBlob(c, 'image/webp', quality);
  let ext = 'webp';
  if (blob.type !== 'image/webp') { blob = await canvasToBlob(c, 'image/jpeg', quality); ext = 'jpg'; }
  return { blob, ext };
}

async function upload(kind, id, ext, blob) {
  const res = await fetch(`/api/file?kind=${kind}&id=${encodeURIComponent(id)}&ext=${ext}`, { method: 'POST', body: blob });
  if (!res.ok) throw new Error(`上传失败（${kind} ${res.status}）`);
}

async function processOne(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error('无法解码（HEIC 等格式请先转成 JPG/PNG）'); }
  const id = randomId();
  const main = await encode(bmp, 1920, 0.82);
  const thumb = await encode(bmp, 480, 0.78);
  const oext = /\.png$/i.test(file.name) ? 'png' : /\.webp$/i.test(file.name) ? 'webp' : 'jpg';
  await upload('original', id, oext, file);
  await upload('photo', id, main.ext, main.blob);
  await upload('thumb', id, thumb.ext, thumb.blob);
  data.photos.push({
    id,
    src: `photos/${id}.${main.ext}`,
    thumb: `photos/thumbs/${id}.${thumb.ext}`,
    date: todayStr(),
    title: '',
    desc: '',
    location: '',
    hidden: false,
  });
  await saveData();
  renderPhotos();
}

async function handleFiles(files) {
  const imgs = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name));
  const skipped = files.length - imgs.length;
  if (imgs.length === 0) {
    setUploadStatus('没有可用的图片文件' + (skipped ? `（已跳过 ${skipped} 个）` : ''));
    return;
  }
  let done = 0;
  for (let i = 0; i < imgs.length; i++) {
    setUploadStatus(`正在处理 ${i + 1}/${imgs.length}：${imgs[i].name}`);
    try {
      await processOne(imgs[i]);
      done += 1;
    } catch (err) {
      setUploadStatus(`失败：${imgs[i].name} —— ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  setUploadStatus(`完成 ${done}/${imgs.length} 张` + (skipped ? `（跳过 ${skipped} 个非图片文件）` : ''));
}

function extOf(p) {
  const m = /\.([a-z0-9]+)$/i.exec(p || '');
  return m ? m[1].toLowerCase() : '';
}

async function deletePhoto(p) {
  if (!confirm(`删除照片「${p.title || p.id}」？`)) return;
  await fetch(`/api/file?kind=photo&id=${p.id}&ext=${extOf(p.src)}`, { method: 'DELETE' });
  await fetch(`/api/file?kind=thumb&id=${p.id}&ext=${extOf(p.thumb)}`, { method: 'DELETE' });
  data.photos = data.photos.filter((x) => x !== p);
  await saveData();
  renderPhotos();
}

function renderPhotos() {
  const list = $('photo-list');
  list.textContent = '';
  const sorted = [...data.photos].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  if (sorted.length === 0) {
    const p = document.createElement('p');
    p.textContent = '还没有照片';
    list.appendChild(p);
    return;
  }
  for (const p of sorted) {
    const row = document.createElement('div');
    row.className = 'photo-row';
    const img = document.createElement('img');
    img.className = 'photo-thumb';
    img.src = '/preview/' + p.thumb;
    img.alt = '';
    const fields = document.createElement('div');
    fields.className = 'photo-fields';
    const date = document.createElement('input');
    date.type = 'date';
    date.value = p.date || '';
    const title = document.createElement('input');
    title.type = 'text';
    title.value = p.title || '';
    title.placeholder = '标题';
    const desc = document.createElement('input');
    desc.type = 'text';
    desc.value = p.desc || '';
    desc.placeholder = '描述';
    const loc = document.createElement('input');
    loc.type = 'text';
    loc.value = p.location || '';
    loc.placeholder = '地点';
    date.addEventListener('change', () => { p.date = date.value; scheduleSave(); });
    title.addEventListener('change', () => { p.title = title.value.trim(); scheduleSave(); });
    desc.addEventListener('change', () => { p.desc = desc.value.trim(); scheduleSave(); });
    loc.addEventListener('change', () => { p.location = loc.value.trim(); scheduleSave(); });
    const hiddenLab = document.createElement('label');
    hiddenLab.className = 'photo-hidden';
    const hidden = document.createElement('input');
    hidden.type = 'checkbox';
    hidden.checked = !!p.hidden;
    hidden.addEventListener('change', () => { p.hidden = hidden.checked; scheduleSave(); });
    hiddenLab.append(hidden, document.createTextNode('仅彩蛋中显示'));
    fields.append(date, title, desc, loc, hiddenLab);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = '删除';
    del.addEventListener('click', () => deletePhoto(p));
    row.append(img, fields, del);
    list.appendChild(row);
  }
}

/* ---------- 设置 ---------- */
function fillSettings() {
  const s = data.site;
  $('set-title').value = s.title || '';
  $('set-name1').value = (s.names && s.names[0]) || '';
  $('set-name2').value = (s.names && s.names[1]) || '';
  $('set-start').value = s.startDate || '';
  $('set-hint').value = s.passcodeHint || '';
  $('set-letter-title').value = data.letter.title || '';
  $('set-letter-content').value = data.letter.content || '';
  $('set-egg-word').value = data.easterEgg.word || '';
  $('set-egg-clicks').value = data.easterEgg.clicks || 5;
  updatePasscodeState();
  renderAnnivs();
  renderMusic();
}

function bindSettings() {
  $('set-title').addEventListener('input', (e) => { data.site.title = e.target.value; scheduleSave(); });
  const names = () => { data.site.names = [$('set-name1').value, $('set-name2').value]; scheduleSave(); };
  $('set-name1').addEventListener('input', names);
  $('set-name2').addEventListener('input', names);
  $('set-start').addEventListener('change', (e) => { data.site.startDate = e.target.value; scheduleSave(); });
  $('set-passcode').addEventListener('change', (e) => {
    const v = e.target.value.trim();
    if (v) { data.site.passcode = v; scheduleSave(); }
  });
  $('set-hint').addEventListener('input', (e) => { data.site.passcodeHint = e.target.value; scheduleSave(); });
  $('set-letter-title').addEventListener('input', (e) => { data.letter.title = e.target.value; scheduleSave(); });
  $('set-letter-content').addEventListener('input', (e) => { data.letter.content = e.target.value; scheduleSave(); });
  $('set-egg-word').addEventListener('input', (e) => { data.easterEgg.word = e.target.value; scheduleSave(); });
  $('set-egg-clicks').addEventListener('change', (e) => { data.easterEgg.clicks = Math.max(1, Number(e.target.value) || 5); scheduleSave(); });
  $('add-anniv').addEventListener('click', () => {
    data.anniversaries.push({ id: 'a' + Date.now(), name: '', date: todayStr(), repeat: 'yearly' });
    scheduleSave();
    renderAnnivs();
  });
  $('music-file').addEventListener('change', onMusicFile);
  $('publish-btn').addEventListener('click', onPublish);
}

function renderAnnivs() {
  const list = $('anniv-list');
  list.textContent = '';
  data.anniversaries.forEach((a) => {
    const row = document.createElement('div');
    row.className = 'anniv-row';
    const name = document.createElement('input');
    name.type = 'text';
    name.value = a.name || '';
    name.placeholder = '名称';
    const date = document.createElement('input');
    date.type = 'date';
    date.value = a.date || '';
    const repeat = document.createElement('select');
    [['yearly', '每年'], ['monthly', '每月'], ['once', '仅一次']].forEach(([v, label]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      repeat.appendChild(o);
    });
    repeat.value = a.repeat || 'yearly';
    name.addEventListener('change', () => { a.name = name.value.trim(); scheduleSave(); });
    date.addEventListener('change', () => { a.date = date.value; scheduleSave(); });
    repeat.addEventListener('change', () => { a.repeat = repeat.value; scheduleSave(); });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = '删除';
    del.addEventListener('click', () => {
      data.anniversaries = data.anniversaries.filter((x) => x !== a);
      scheduleSave();
      renderAnnivs();
    });
    row.append(name, date, repeat, del);
    list.appendChild(row);
  });
}

function renderMusic() {
  const list = $('music-list');
  list.textContent = '';
  data.music.forEach((m) => {
    const row = document.createElement('div');
    row.className = 'music-row';
    const title = document.createElement('input');
    title.type = 'text';
    title.value = m.title || '';
    title.placeholder = '歌名';
    const artist = document.createElement('input');
    artist.type = 'text';
    artist.value = m.artist || '';
    artist.placeholder = '歌手';
    title.addEventListener('change', () => { m.title = title.value.trim(); scheduleSave(); });
    artist.addEventListener('change', () => { m.artist = artist.value.trim(); scheduleSave(); });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = '删除';
    del.addEventListener('click', async () => {
      if (!confirm(`删除音乐「${m.title || m.id}」？`)) return;
      await fetch(`/api/file?kind=music&id=${m.id}&ext=mp3`, { method: 'DELETE' });
      data.music = data.music.filter((x) => x !== m);
      await saveData();
      renderMusic();
    });
    row.append(title, artist, del);
    list.appendChild(row);
  });
}

async function onMusicFile(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const id = 'm_' + Date.now();
  setStatus('正在上传音乐…');
  try {
    await upload('music', id, 'mp3', file);
    data.music.push({ id, title: file.name.replace(/\.[^.]+$/, ''), artist: '', src: `assets/music/${id}.mp3` });
    await saveData();
    renderMusic();
  } catch (err) {
    setStatus('上传失败：' + err.message);
  }
}

/* ---------- 发布 ---------- */
async function refreshStatus() {
  try {
    const st = await (await fetch('/api/status')).json();
    $('pub-last').textContent = st.lastCommit || '（还没有提交）';
    $('pub-remote').textContent = st.remoteUrl || '（未配置）';
  } catch {}
}

async function onPublish() {
  const btn = $('publish-btn');
  btn.disabled = true;
  btn.textContent = '发布中…';
  $('pub-log').textContent = '';
  try {
    const out = await (await fetch('/api/publish', { method: 'POST' })).json();
    $('pub-log').textContent = (out.ok ? '✔ 成功\n' : '✘ 失败\n') + (out.log || '');
    refreshStatus();
  } catch (err) {
    $('pub-log').textContent = '请求失败：' + err.message;
  }
  btn.disabled = false;
  btn.textContent = '发布到 GitHub';
}

/* ---------- 启动 ---------- */
async function main() {
  try {
    await loadData();
  } catch (err) {
    setStatus('加载失败：' + err.message);
    return;
  }
  fillSettings();
  renderPhotos();
  bindSettings();
  setStatus('就绪');
}

main();
```

- [ ] **Step 4: 写 `admin/启动管理.bat`**

```bat
@echo off
chcp 65001 >nul
cd /d "%~dp0.."
node admin\server.js
pause
```

- [ ] **Step 5: 浏览器验证管理页（先停止 Task 11 的测试服务，若还在跑）**

```bash
cd "D:/Desktop/相册" && (node admin/server.js > /tmp/album-admin.log 2>&1 &) ; sleep 2; curl -s -o /dev/null -w "admin %{http_code}\n" http://127.0.0.1:8787/ ; curl -s -o /dev/null -w "js %{http_code}\n" http://127.0.0.1:8787/admin.js
```

打开 `http://127.0.0.1:8787/`，逐项 Expected：
1. 照片 tab 列出 6 张种子照片（缩略图正常显示，按日期升序）；顶部状态「就绪」
2. 拖入（或点选）一张 jpg/png → 上传状态显示进度 → 列表新增该照片（日期=今天，空标题/描述/地点）→ 状态变「已保存 ✓」；`photos/` 出现新 webp 且长边 ≤1920，`photos/thumbs/` 长边 ≤480，`originals/` 出现原图
3. 修改该照片标题/描述/地点/日期，失焦 → 状态「保存中…」→「已保存 ✓」，`data.json` 对应字段更新
4. 勾选「仅彩蛋中显示」→ 保存；/preview/ 里该照片从时间线消失
5. 点删除 → confirm → 记录消失，`photos/` 与 `thumbs/` 中该 id 文件被删（`originals/` 保留）；把测试照片删掉
6. 设置 tab：改名字 → 自动保存；暗号框输入 `123456` 失焦 → 保存后输入框清空、「当前：已设置」，`data.json` 中 `passcodeHash` 变为 sha256("123456") 且无 `passcode` 字段（验证后把暗号改回 `0520`）；提示语/纪念日增删/情书/密语/点击次数修改均自动保存
7. 音乐：上传一个真实 mp3 → 列表出现（歌名=文件名去后缀）；打开 /preview/ 过暗号门后右下角出现唱片按钮，点开后能播放/切歌/循环；验证完删除该音乐
8. 发布 tab：显示最近提交与远程（未配置）；点「发布到 GitHub」→ 日志显示失败原因「尚未配置 GitHub 远程仓库」（预期，此时本地已自动 commit）
9. 打开本地预览链接正常

- [ ] **Step 6: 无 git 提交（admin/ 不入库）。停止服务**

```bash
netstat -ano | grep ":8787" | grep LISTENING | awk '{print $5}' | sort -u | xargs -r -n1 taskkill //F //PID 2>/dev/null; echo stopped
```

---

### Task 13: `README.md` + 整体验收

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: 全部前面任务的产出
- Produces: 使用说明与上线步骤文档

- [ ] **Step 1: 写 `README.md`**

```markdown
# 我们的故事 · 情侣线上相册

一个静态的恋爱相册网站（部署在 GitHub Pages），配套本地零依赖管理工具。

## 功能

- 暗号门（输入暗号进入，本机记住状态）
- 在一起 XXX 天 + 下一个纪念日倒数
- 照片时间线（按年月分组），点击进入胶片感灯箱（键盘 ← → Esc、触屏滑动）
- 爱心星光飘落特效（右上角 ✦ 可开关）
- 背景音乐播放器（上传 mp3 后出现在右下角）
- 隐藏彩蛋：连点名字旁的 ♥ 5 次，或页脚 ✉ 输入密语 → 情书打字机 + 隐藏照片

## 日常使用

1. 双击 `admin\启动管理.bat`（需要 Node 18+，本机 v24），浏览器自动打开管理页 `http://127.0.0.1:8787/`
2. **照片** tab：把照片拖进框里 → 自动压缩（主图长边 ≤1920、缩略图 ≤480，原图备份在 `originals\`）→ 修改日期/标题/描述/地点（失焦自动保存）
3. **设置** tab：改名字、开始日期、暗号、纪念日、情书、彩蛋、上传音乐（全部自动保存）
4. **发布** tab：点「发布到 GitHub」→ 自动 commit + push，1–2 分钟后线上更新
5. 点「打开本地预览」可先在本地看效果：`http://127.0.0.1:8787/preview/`

## 首次上线（只做一次）

1. 打开代理软件（本机 `127.0.0.1:7897`），浏览器登录 github.com，新建 **public** 空仓库（例如 `our-album`，不要勾选 README）
2. 在 `D:\Desktop\相册` 打开 Git Bash 执行：

   ```bash
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git config --local http.proxy http://127.0.0.1:7897
   git push -u origin main
   ```

   首次推送会弹出浏览器窗口登录 GitHub 授权（Git Credential Manager）
3. 仓库页面 → Settings → Pages → Build and deployment：
   Source 选 `Deploy from a branch`，Branch 选 `main` + `/ (root)`，Save
4. 等 1–2 分钟，访问 `https://<你的用户名>.github.io/<仓库名>/`，输入暗号（默认 `0520`）
5. 手机上打开同一链接确认显示正常

## 常见问题

- **发布失败 / 推送超时**：确认代理软件在运行（`127.0.0.1:7897`），GitHub 已授权（可先在终端手动 `git push` 一次）
- **iPhone 的 HEIC 照片传不上**：管理页提示「无法解码」属正常，先用手机/电脑转成 JPG 再拖入
- **忘记暗号**：在管理页 设置 → 暗号 重新填一个（留空不修改）
- **隐私说明**：仓库是公开的，懂技术的人翻仓库可以绕过暗号门；暗号门只挡普通访客
- **想清空演示数据**：管理页里删除 6 张「示例照片」，换成自己的照片；设置里改名字/日期/暗号/情书
- **测试**：`node --test tests/`
```

- [ ] **Step 2: 最终整体验收（本地预览，桌面 1440×900 + 移动模拟 390×844）**

```bash
cd "D:/Desktop/相册" && node --test tests/ && (node admin/server.js > /tmp/album-admin.log 2>&1 &) ; sleep 2; curl -s -o /dev/null -w "preview %{http_code}\n" http://127.0.0.1:8787/preview/
```

打开 `http://127.0.0.1:8787/preview/` 按清单核对（每项对照设计文档 §10）：
1. 暗号门：错误抖动、`0520` 正确进入淡出、刷新记住、清 localStorage 后重现
2. Hero：天数 1319（2026-12-28）、纪念日倒数 23 天；移动端无横向溢出
3. 时间线：5 组月份、懒加载、点卡片开灯箱、灯箱键盘/按钮/遮罩/滑动、首尾循环
4. 特效开关生效并记住
5. 爱心 5 连点出情书：打字机、点击跳过、隐藏照片、点开灯箱（1 张）、关闭恢复滚动
6. 页脚 ✉ 密语：错误提示、正确「我爱你」打开情书
7. 控制台无报错；`git status` 工作区干净（admin/、originals/ 被忽略）

- [ ] **Step 3: 提交**

```bash
cd "D:/Desktop/相册" && git add README.md data.json && git commit -m "docs: 使用说明与上线步骤"
```

（`data.json` 一并提交是收纳管理页保存后的规范化格式，内容与种子一致）

---

## 设计文档覆盖对照

| 设计文档章节 | 对应任务 |
|---|---|
| §4 目录结构与部署（.nojekyll、.gitignore、相对路径） | Task 2/3 |
| §5 数据模型 | Task 2 |
| §6.1 暗号门 | Task 4 |
| §6.2 Hero 计时/倒数 | Task 5 |
| §6.3 时间线 | Task 6 |
| §6.4 胶片灯箱 | Task 7 |
| §6.5 飘落特效 | Task 8 |
| §6.6 音乐播放器 | Task 9 |
| §6.7 彩蛋+情书+密语 | Task 10 |
| §7 管理工具（API/照片/设置/发布） | Task 11/12 |
| §8 初始数据 | Task 2 |
| §9 上线步骤 | Task 13（README） |
| §10 测试与验收 | Task 1 单测 + Task 4–10、12、13 验收步骤 |
| §2 环境约束（代理、GCM） | Task 11/13（发布提示与 README） |
