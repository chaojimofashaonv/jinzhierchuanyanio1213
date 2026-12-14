# yanio

**唯一入口：`index.html`。** 桌面、聊天、TA 的手机都在这一页里切换，地址栏不变，根目录没有第二个 HTML。

- 桌面：聊天 / 动态 / 查手机 / 字卡库 / 相册 / 收藏 / 数据 / 设置，底部 Dock：通话 / 短信 / 浏览器 / 相机。
- 通话：通讯录只有聊天里的联系人，可拨号呼叫；语音 / 视频是模拟通话，不能打字，按住说话 + 换表情，联系人用主字卡回话。
- 短信：只和联系人的单线页面，联系人按聊天里的节奏回复。
- 聊天：点桌面「聊天」进入「言 / 序」字卡对话；左上角 `‹ yanio` 回桌面。
- TA 的手机：只从桌面「查手机」进入；右上角 `×` 回桌面。

## 运行

```bash
cd yanio
python -m http.server 4173
# 打开 http://127.0.0.1:4173/
```

直接双击 `index.html` 也能看大部分内容；上传图片 / 手机里的本地图片建议用本地服务器。

提交前跑一遍自检（CI 跑的是同一条命令）：

```bash
python tools/check-site.py
```

## 内测门与公告

- 首次打开页面要输**内测口令**（前端软门槛，口令在 `src/home/notice.js` 的 `CODENAME` 常量；口令由作者私发，禁止二传）。解锁状态记在 `yanio.beta.v1`。
- 解锁后**每次打开页面都会弹出一张纸白内测公告**（对齐序字卡）；关掉后顶栏留「内测公告」胶囊，可随时再打开。
- 公告自带版号检查：公告卡内「检查更新」读取根目录 `version.json`，发现新版本胶囊变「新版」并提示，点「立即更新」带构建号刷新页面拉取。
- 发版要同步改两处：`src/home/notice.js` 顶部 `APP` 常量（version/build/date）与根目录 `version.json`（version/build/date/notes），两边不同步会导致公告更新判定错乱。

## 部署

纯静态，无构建：仓库根目录直接发布到 GitHub Pages（Settings → Pages → Deploy from a branch → `main` / `root`）。
所有资源都是相对路径，项目站点 `https://<user>.github.io/<repo>/` 下可直接用；Pages 自带 HTTPS，手机上相机 / 麦克风才可用。
`_legacy/` 与 `.zcode/` 不进仓库（见 `.gitignore`）。

## 结构（无构建，一功能一文件）

```
index.html              唯一入口：桌面 + 站内路由
views/chat/index.html   聊天视图（内部页，iframe 加载）
views/phone/index.html  TA 的手机视图（内部页）
src/shared/             跨视图共享：config util store art materials
src/home/               桌面：core + 每个面板一个文件
src/chat/               聊天：core status favorites settings
src/phone/              手机外壳/数据 + apps/ 下 9 个应用
src/css/home|chat|phone 样式按功能拆分
assets/                 内置图片
docs/collab-log.md      协作日志（只记变更）
tools/check-site.py     静态自检（资源 / 路径 / JSON / JS 语法 / 存储键）
.github/workflows/      push 即跑的同一套检查
_legacy/                旧版与拆分前快照（不参与运行；本地保留，不进仓库）
AGENTS.md               多 AI 并行协作规则
FILEMAP.md              功能 → 源文件 → 归属
```

改哪个功能就只改对应文件，刷新页面即可；不需要构建。

## 数据

仍保存在浏览器本地：

- `yanio.chat.v1`、`yanio.chat.style.v1`、`yanio.chat.cleared.v1`
- `yanio.glass.home.v1`
- `yanio.phone.v1.<charId>`、`yanio.materials.v1.<charId>`、`yanio.prefs.v1`
- `yanio.reply.v1`（桌面「设置 → 回复设置」，聊天页读取）
- `yanio.beta.v1`（内测解锁状态与公告已读版号）
- IndexedDB `yanio-media`

## 注意

- 聊天和手机是 `index.html` 内的视图（`views/*/index.html` 由 iframe 懒加载），不要做成用户直接访问的第二入口。
- 不要改存储键与数据结构；不要改三个入口 HTML 的脚本/样式顺序。
- 旧的 `chat.html` / `app.html` 构建产物与一次性脚本已归档到 `_legacy/old-build/`（仅本地，不进仓库）。
