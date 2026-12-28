# 情侣线上相册「我们的故事」设计文档

日期：2026-12-28
状态：已确认

## 1. 概述与目标

为我和女朋友做一个线上相册，照片 + 文字记录恋爱过程，通过链接访问。

需求确认结果：

- 访问方式：部署到 GitHub Pages 免费托管
- 内容：照片时间线（日期/标题/描述/地点）+ 文字
- 隐私：暗号门（纯前端验证，挡普通访客）
- 照片维护：本地管理页面 —— 拖拽照片 → 自动压缩 → 自动登记 → 一键发布
- 浪漫互动细节（全部）：
  1. 恋爱计时 + 纪念日倒数
  2. 胶片感动效 + 飘落特效
  3. 背景音乐播放器
  4. 隐藏彩蛋 + 情书

### 非目标（YAGNI）

- 不做后端服务、数据库、登录系统、评论、多用户权限
- 不做 HEIC 自动转换（提示用户先转 JPG/PNG）
- 不做视频支持
- 不做服务端真实访问控制

## 2. 环境事实与约束

- Windows，Git Bash；Node v24.18.0；git 2.45.1；Git Credential Manager 2.5.0（首次推送会弹浏览器登录 GitHub）
- 本机无 gh CLI、无 SSH 密钥
- github.com 直连被阻断；本机代理 `127.0.0.1:7897` 可访问 github.com（200）；`api.github.com` 与 `*.github.io` 可直连
- 结论：浏览器登录 GitHub、创建仓库、首次授权走代理；`git push` 对本仓库配置 `http.proxy=http://127.0.0.1:7897`，发布时需代理软件在运行

## 3. 总体架构

纯静态网站（原生 HTML/CSS/JS，无框架、无构建、零 npm 依赖）+ 数据驱动（`data.json`）+ 本地管理工具（Node 原生 HTTP 服务，零依赖）。

```
管理工具（本地 localhost:8787）
  ├─ 拖照片 → 浏览器 Canvas 压缩（主图 + 缩略图）
  ├─ 写文件到 photos/、photos/thumbs/，原图备份到 originals/
  ├─ 更新 data.json
  └─ 一键发布：git add -A → commit → push
                       ↓
        GitHub 仓库（public）→ GitHub Pages
                       ↓
        访客浏览器：index.html + data.json + 照片
```

## 4. 目录结构与部署

```
D:\Desktop\相册\              ← git 仓库根（推送到 GitHub，Pages 发布根目录）
├── index.html                ← 网站入口（单页）
├── css/style.css
├── js/
│   ├── main.js               ← 启动、加载 data、暗号门
│   ├── hero.js               ← 计时、纪念日倒数、彩蛋入口
│   ├── timeline.js           ← 时间线渲染
│   ├── lightbox.js           ← 胶片灯箱
│   ├── effects.js            ← 飘落粒子
│   ├── music.js              ← 音乐播放器
│   ├── letter.js             ← 情书弹层 + 打字机
│   └── utils.js              ← 纯函数（日期计算等，可被 Node 单测）
├── photos/                   ← 压缩后主图 <id>.webp
│   └── thumbs/               ← 缩略图 <id>.webp
├── assets/music/             ← 音乐 mp3
├── data.json                 ← 内容数据（唯一数据源）
├── tests/utils.test.js       ← node --test 单测（不部署不参与页面）
├── docs/superpowers/specs/   ← 设计文档（随公开仓库一起可见）
├── admin/                    ← 本地管理工具（.gitignore，不推送）
│   ├── server.js
│   ├── admin.html  admin.css  admin.js
│   └── 启动管理.bat
├── originals/                ← 原图备份（.gitignore，不推送）
├── .gitignore
├── .nojekyll                 ← 空文件，跳过 Jekyll 处理
└── README.md                 ← 使用说明 + 上线步骤
```

部署要点：

- 仓库 public；Settings → Pages → Deploy from a branch → `main` → `/ (root)`
- 访问地址 `https://<用户名>.github.io/<仓库名>/`，**所有资源与链接用相对路径**（`./css/...`、`photos/...`），保证子路径可用
- 推送后 1–2 分钟内自动生效
- `.gitignore` 忽略：`admin/`、`originals/`、`node_modules/`

## 5. 数据模型 `data.json`

```json
{
  "site": {
    "title": "我们的故事",
    "names": ["小宇", "小满"],
    "startDate": "2023-05-20",
    "passcodeHash": "<sha256 hex，UTF-8 明文无盐，仅防路人>",
    "passcodeHint": "在一起的那天（月日 4 位）"
  },
  "anniversaries": [
    { "id": "a1", "name": "在一起纪念日", "date": "2023-05-20", "repeat": "yearly" }
  ],
  "letter": { "title": "给最爱的你", "content": "多行文本……" },
  "easterEgg": { "word": "我爱你", "clicks": 5 },
  "music": [
    { "id": "m1", "title": "歌名", "artist": "歌手", "src": "assets/music/m1.mp3" }
  ],
  "photos": [
    {
      "id": "p_1735000000000_a1b2",
      "src": "photos/p_1735000000000_a1b2.webp",
      "thumb": "photos/thumbs/p_1735000000000_a1b2.webp",
      "date": "2023-06-01",
      "title": "第一次约会",
      "desc": "那天的晚霞很好看",
      "location": "上海·外滩",
      "hidden": false
    }
  ]
}
```

约定：

- `anniversaries[].repeat` 取值：`yearly`（每年）/ `monthly`（每月）/ `once`（仅一次）
- `photos[].hidden = true`：不出现在时间线，只在情书弹层里展示（彩蛋照片）
- 日期一律 `YYYY-MM-DD` 字符串（本地日期，不涉及时区换算）
- `data.json` 是唯一数据源；网站只读，管理工具读写
- 无照片时时间线显示空状态文案「还没有照片，快去记录吧」

## 6. 网站功能规格

单页 `index.html`，移动优先（基准视口 390×844），桌面（≥1024px）居中加宽，最大内容宽 960px。

### 6.1 暗号门（Gate）

- 全屏封面：站点标题 + 两个人名字 + 暗号输入框（`type="password"` 可切明文）+ 提示语
- 提交：对输入做 SHA-256（Web Crypto `crypto.subtle.digest`，UTF-8）与 `passcodeHash` 比对
- `passcodeHash` 为空 → 不显示暗号门直接进主页
- 错误：输入框抖动 + 清空 + 文案「暗号不对哦，再想想～」
- 正确：淡出进入主页；写入 `localStorage.albumUnlocked = "1"`，之后再访问跳过暗号门；尝试启动音乐
- 回车提交；点击按钮提交

### 6.2 首页 Hero

- 显示：站点标题、两人名字（中间 ❤）、「在一起 XXX 天」、下一个纪念日（名称 + 日期 + 还有 N 天；当天显示「就是今天 🎉」）
- 计时规则：`在一起天数 = floor((今天本地零点 - startDate本地零点) / 86400000) + 1`（开始当天记为第 1 天）
- 纪念日计算（纯函数，见 `utils.js`）：
  - `yearly`：取今年的 MM-DD，若已过（早于今天）取明年；`02-29` 在平年按 `02-28` 处理
  - `monthly`：取本月同一天，若本月没有该日（如 31 号遇到小月）取当月最后一天；若已过取下一月
  - `once`：日期已过则该条不参与
  - 「还有 N 天」= 本地日历日差，N ≥ 0；多条取最近一条，并列取列表靠前者
- 名字旁的爱心是一个可点击元素（彩蛋入口，见 6.7）

### 6.3 时间线相册

- 照片按 `date` 升序（从最早到现在），按「年-月」分组，每组一个月份标题（如 `2023 年 6 月`）
- 竖向时间线布局：左侧竖线 + 日期节点，右侧照片卡片（移动端卡片占满宽度）
- 卡片内容：缩略图（`loading="lazy"`）、日期、标题、描述、地点（空字段不显示）
- 点击卡片任意位置 → 打开灯箱
- 图片加载失败：隐藏该卡片，不阻塞其他内容（`onerror`）

### 6.4 胶片感灯箱（Lightbox）

- 全屏深色遮罩；大图（`src`），下方说明条：日期 · 标题 / 描述 / 地点
- 切换：左右按钮、键盘 `←` `→`、`Esc` 关闭、触屏左右滑动
- 动效：遮罩淡入 250ms；切图时旧图淡出（缩放 1→1.04 + 轻微模糊），新图淡入（0.96→1），约 300ms
- 只包含时间线照片（非 hidden）；首尾循环
- 打开时锁定背景滚动

### 6.5 飘落特效

- 全屏 `<canvas>` 覆盖层（`pointer-events: none`），约 30 个粒子：爱心 + 星光，从顶部缓慢飘落、带横向摇摆、透明度渐隐
- 开关按钮（固定右上角）：状态存 `localStorage.effectsOn`
- `prefers-reduced-motion: reduce` 时默认关闭
- 页面隐藏（`document.hidden`）时暂停动画

### 6.6 音乐播放器

- 右下角悬浮唱片按钮（播放中旋转）；点击展开迷你面板：歌名 - 歌手、上一首 / 播放暂停 / 下一首
- 播放列表来自 `data.music`；列表为空时隐藏整个播放器
- 暗号门通过（用户手势）后尝试 `audio.play()`；被浏览器拦截则保持暂停，等用户点播放
- 播完自动下一首，列表循环
- 不显示进度条/歌词（YAGNI）

### 6.7 隐藏彩蛋 + 情书

两个入口，触发同一个情书弹层：

1. 连点 Hero 里名字旁的爱心 `easterEgg.clicks` 次（默认 5 次，相邻两次间隔超过 3 秒则计数清零）
2. 页脚一个不起眼的小「✉」，点击弹出密码输入框，输入 `easterEgg.word`（明文比对，配置为空则此入口隐藏）

情书弹层：

- 信纸风格全屏遮罩：标题 + 正文打字机逐字显示（约 35ms/字），点击可跳过直接显示全文
- 正文下方展示 `hidden: true` 的彩蛋照片（拍立得样式排列）；点击可打开灯箱（仅这组照片）
- 右上角关闭按钮；可重复打开

### 6.8 页脚

- 小字：站点标题 + 「Made with ❤」+ 密语入口「✉」

### 6.9 错误处理

- `data.json` 加载失败：页面显示「加载失败，请刷新重试」
- 所有图片路径相对

## 7. 管理工具规格（admin/，不部署）

- 启动：双击 `admin/启动管理.bat` → 在仓库根执行 `node admin/server.js` → 监听 `127.0.0.1:8787`（仅本机）→ 自动打开浏览器 `http://127.0.0.1:8787/`
- 服务端只用 Node 内置模块：`http`、`fs`、`path`、`child_process`、`crypto`
- 页面为纯静态 `admin/admin.html + admin.css + admin.js`，顶部三个标签页：**照片 / 设置 / 发布**
- 通用：所有修改自动保存（设置项输入防抖 600ms 自动 PUT；照片字段失焦/变更即保存），界面顶部显示「已保存 ✓」状态

### 7.1 服务端 API

| 方法与路径 | 作用 |
|---|---|
| `GET /` 及 `/admin.css` `/admin.js` | 管理页静态文件 |
| `GET /preview/*` | 预览：静态托管仓库根（网站本体），与线上路径一致 |
| `GET /api/data` | 返回 data.json（不存在时返回内置默认骨架）；**永不返回暗号明文** |
| `PUT /api/data` | 整体覆盖保存 data.json。若 `site.passcode` 字段为非空明文 → 服务端算 SHA-256 写入 `passcodeHash` 并删除明文字段；为空或不存在 → 保留原 `passcodeHash` |
| `POST /api/file?kind=photo\|thumb\|original\|music&id=<id>&ext=webp\|jpg\|png\|mp3` | 请求体为原始二进制，写文件：photo→`photos/<id>.<ext>`，thumb→`photos/thumbs/<id>.<ext>`，original→`originals/<id>.<ext>`，music→`assets/music/<id>.<ext>`；单文件上限 50MB |
| `DELETE /api/file?kind=...&id=...&ext=...` | 删除对应文件（不存在视为成功） |
| `POST /api/publish` | 在仓库根依次执行 `git add -A`、`git commit -m "更新相册 YYYY-MM-DD HH:mm"`、`git push`，返回 `{ ok, log }`；无改动时返回 ok 且提示「没有新改动」 |
| `GET /api/status` | 返回 `{ lastCommit, remoteUrl, hasRemote }`（`git log -1 --format=%s`、`git remote get-url origin`）供发布页展示 |

安全约束：`id` 必须匹配 `^[a-z0-9_]{1,40}$`；`kind`、`ext` 走白名单；目录拼接后校验路径在允许目录内，防路径穿越；服务只绑定 `127.0.0.1`。

### 7.2 照片标签页

- 顶部/空白区为拖拽区（整页可拖入），支持一次多张 jpg/png/webp
- 单张处理流程（浏览器端）：
  1. `createImageBitmap(file)` 解码；失败（如 HEIC）→ 该张报错「不支持 HEIC，请先转成 JPG/PNG」
  2. 生成 `id = "p_" + Date.now() + "_" + 4位随机小写字母数字`
  3. 主图：长边缩到 ≤1920px（不放大），编码 WebP 质量 0.82；浏览器不支持 WebP 编码时回退 JPEG 0.85
  4. 缩略图：长边 ≤480px，WebP 0.78（同上回退 JPEG 0.8）
  5. 依次上传：原图 → `originals/`，主图 → `photos/`，缩略图 → `photos/thumbs/`
  6. 向 data.json 追加照片记录：`date` = 今天，`title/desc/location` 为空，`hidden=false`，随后 PUT 保存
- 照片列表（按 date 升序）：缩略图 + 可编辑字段（日期 date 输入、标题、描述、地点、隐藏勾选框「仅彩蛋中显示」）+ 删除按钮（确认后删记录与主图、缩略图两个文件，保留 originals 原图备份）
- 字段改动失焦即保存

### 7.3 设置标签页

- 站点：标题、名字 1、名字 2、开始日期（date）
- 暗号：输入框（占位文字「已设置（留空不修改）」，只显示是否已设置）、提示语
- 纪念日：列表（名称 / 日期 / 重复周期下拉 每年·每月·仅一次 / 删除），「添加纪念日」按钮
- 情书：标题、正文（textarea，多行）
- 彩蛋：密语、点击次数（数字，默认 5）
- 音乐：选择 mp3 文件上传（写入 assets/music/<id>.mp3，id 为 `m_` + 时间戳）、歌名、歌手；已添加音乐列表可删（删记录并删文件）
- 所有项自动保存

### 7.4 发布标签页

- 「打开本地预览」链接（新标签打开 `/preview/`）
- 当前状态：最近一次 commit 信息、远程仓库地址（未配置时提示）
- 「发布到 GitHub」按钮 → `POST /api/publish` → 展示返回日志
- 失败提示：push 失败时显示「请确认代理 127.0.0.1:7897 正在运行、已配置 GitHub 远程仓库」+ git 原始输出

## 8. 初始数据与占位示例

首版自带演示数据，方便立刻看效果，之后由用户在管理页替换：

- `site.title = "我们的故事"`，`names = ["小宇", "小满"]`，`startDate = "2023-05-20"`，暗号 `0520`，提示语「在一起的那天（月日 4 位）」
- 纪念日：在一起纪念日（yearly，2023-05-20）、每月小纪念日（monthly，2023-05-20）
- 情书：一段 4–5 句的示例文字
- 彩蛋：密语「我爱你」，点击 5 次
- 6 张占位照片（程序生成的渐变图，非真实照片），带日期/标题/描述/地点示例，其中 1 张 `hidden: true`
- 音乐列表初始为空（用户自行上传 mp3）

## 9. 首次上线步骤（写进 README）

1. 打开代理软件，浏览器登录 github.com，新建 **public** 空仓库（如 `our-album`，不初始化 README）
2. 本地仓库根执行：
   - `git remote add origin https://github.com/<用户名>/our-album.git`
   - `git config --local http.proxy http://127.0.0.1:7897`
3. `git push -u origin main`（首次推送 Git Credential Manager 会弹出浏览器登录窗口授权）
4. 仓库 Settings → Pages → Build and deployment：Source 选 `Deploy from a branch`，Branch 选 `main` + `/ (root)`，Save
5. 等 1–2 分钟，访问 `https://<用户名>.github.io/our-album/`，输入暗号验证
6. 之后每次更新：双击「启动管理.bat」→ 改内容 → 发布标签页点「发布到 GitHub」

## 10. 测试与验收

- 纯函数单测（`node --test tests/`）：`daysTogether`、`nextAnniversary`（yearly/monthly/once、闰年 02-29、月末截断、当天=0）
- 浏览器实测（本地预览 `/preview/`，桌面 1440×900 + 移动 390×844 视口）：
  - 暗号错误抖动、正确进入、刷新后记住
  - 天数/倒数与手算一致
  - 时间线分组正确、缩略图懒加载、灯箱切换/键盘/滑动/关闭
  - 粒子开关生效并记住
  - 音乐：上传 mp3 后播放/切歌/循环；空列表时播放器隐藏
  - 彩蛋：连点爱心 5 次出情书 + 打字机 + 隐藏照片；页脚密语入口可用
  - 空照片状态显示正常
- 管理工具实测：拖拽 jpg/png 压缩产物尺寸核对（≤1920 / ≤480）、字段自动保存、删除照片、上传音乐、PUT 保存暗号后 data.json 无明文、发布接口本地 commit 成功（push 待远端配好后验证）
- 上线后：真实 URL 打开验证暗号门与资源加载

## 11. 隐私与安全说明

- 仓库为 public：懂技术的人浏览仓库/源码可绕过暗号门看到全部内容；暗号门仅挡普通访客
- 暗号以 SHA-256 无盐哈希存 data.json（不存明文）；`easterEgg.word` 为明文配置（低敏感）
- 管理服务只监听 `127.0.0.1`，不对外网开放
- 管理工具目录 `admin/` 与原图目录 `originals/` 不进仓库
