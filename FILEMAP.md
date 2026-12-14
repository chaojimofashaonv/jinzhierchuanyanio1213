# FILEMAP.md — 功能 ↔ 源文件 ↔ 归属

> 改功能前先查这里；冲突以实际文件和 `AGENTS.md` 的分工为准。

## 入口与视图

| 入口 | 内容 | 归属 |
|---|---|---|
| `index.html` | 桌面 + 站内路由（薄壳） | AI-A |
| `views/chat/index.html` | 聊天视图（iframe 内部页） | AI-B |
| `views/phone/index.html` | TA 的手机视图（iframe 内部页） | AI-C |
| `version.json` | 版号清单（`version/build/name/date/notes`）；内测公告与更新检查读取，发版时同步改 `notice.js` 里的 APP | 主线 |

## 桌面（AI-A）

| 功能 | JS | CSS |
|---|---|---|
| 状态/存储/面板路由/注册表 | `src/home/core.js` | `src/css/home/tokens.css` `shell.css` `dock.css` `panel.css` |
| 时钟（顶栏时刻 + 面板状态栏时间） | `src/home/clock.js` | `shell.css` |
| 情侣留言卡（双头像 / @动态昵称 / TA 留言）+ 天气（Open-Meteo 实时 / 城市搜索）+ 纪念日小组件 | `src/home/widgets.js` | `widgets.css` |
| 桌面装修（长按桌面 / 图标 / 小组件：壁纸、组件图片、自定义图标、透明度与颜色） | `src/home/decor.js` | `decor.css` |
| 控制中心（顶栏下拉 / 点横条，12 格：音效 · 来电铃声 · 后台保活 · 通知弹窗 · MiniMax 语音 · 桌面美化 · 手机锁屏 · 信息诊断 · 夜间模式 · 全屏模式 · 免打扰 · 数据；功能页沿用设置纸卡，铃声接通话，新消息桌面横幅，写 `yanio.system.v1`） | `src/home/control.js` | `control.css` |
| 我的锁屏（自己的锁屏：壁纸 / 时钟字体与大小 / 一句话 / 通知与快捷键；全屏预览上滑回桌面，写 `yanio.system.v1` 的 `lock`） | `src/home/lockscreen.js` | `lockscreen.css` |
| 动态（含私密账号、发帖「仅联系人可见」、TA 截图卡片＝TA 手机 POV 原生聊天 UI + 我的美化快照，可再存进 TA 相册；头像/昵称可点进主页，联系人主页与「编辑资料」写 `yanio.x.ui.v1` 的 `handle/banner/bio`） | `src/home/moments.js` | `moments.css` |
| 动态社交（联系人主动发圈 / 点赞评论 / 截图发动态，读动态设置） | `src/home/social.js` | — |
| 字卡库 | `src/home/cards.js` | `cards.css` |
| 收藏（只显示我收藏的；TA 收藏去查手机→收藏看） | `src/home/favorites.js` | `favorites.css` |
| 相册 | `src/home/album.js` | `album.css` |
| 统计（聊天记录：条数 / 字数 / 连续天数 / 近七天 / 时段 / 类型 / 常用字） | `src/home/data.js` | `data.css` |
| 存储与数据（查看存储占用 / 完整备份导入导出 / 清空；控制中心「数据」入口） | `src/home/storage.js` | `data.css` |
| 设置（形象 / 回复 / 动态 / 监视四页签；动态＝TA 发圈 / 回应 / 内容 / 截图概率；形象＝头像和昵称库 + 我/TA 自动轮换（概率 / 最短~最长分钟），写 `yanio.chat.style.v1` 并同步 `yanio.chat.v1` 档案与通讯录昵称） | `src/home/settings.js` | `settings.css` |
| 通话 + 通话浮层（通讯录 / 拨号 / 语音视频 · 按住/点按说话 · 通话消息回看） | `src/home/calls.js` | `calls.css` `calls-overlay.css` |
| 短信（只和联系人的单线会话） | `src/home/sms.js` | `sms.css` |
| 联系人（聊天档案 → 通讯录唯一联系人 / 固定号码 520） | `src/home/contacts.js` | — |
| 跨页转发 / 监视（聊天 ↔ 短信 · 私信） | `src/home/relay.js` | 设置「监视」页 |
| 浏览器（站内搜索 · B 站官方播放器/一起看弹幕聊天 · 可发给 TA） | `src/home/browser.js` | `browser.css` |
| 相机 | `src/home/camera.js` | `camera.css` |
| toast / 返回键 | `src/home/toast.js` `back.js` | `toast.css` |
| 内测公告（桌面纸卡公告 / 顶栏「公告·新版」胶囊 / 版号 / 检查与拉取更新 / 内测口令门；读同源 `version.json`，写 `yanio.beta.v1`） | `src/home/notice.js` | `notice.css` |
| 站内视图 | `index.html` 末尾路由段 | `views.css` |

## 聊天（AI-B）

| 功能 | JS | CSS |
|---|---|---|
| 外壳/消息流/输入/回复引擎/键盘（含浏览器分享的网页卡 `kind:'card'` + `url`；文字里的网址自动出链接卡，点开走站内浏览器；语音按住真实录音 → `audio` 存 IndexedDB） | `src/chat/core.js` | `base.css` `shell.css` `messages.css` `composer.css` |
| 顶栏 + 联系人和我的在线状态/心情；点头像打开状态面板，可用联系人的状态/心情字卡或手动输入换我的状态；梦角按设置概率直接换/申请换 | `src/chat/status.js` | `topbar.css` |
| 消息星标（我收藏 / TA 收藏） | `src/chat/favorites.js` | `favorites.css` |
| 聊天设置（昵称/头像/背景/气泡） | `src/chat/settings.js` | `settings.css` |
| 消息长按：引用 / 收藏 / 图片存相册 / 多选 / 删除 | `src/chat/actions.js` | `actions.css` |
| 表情包半屏浮层（左侧分组 / 网格 / 点选直接发送；读字卡库 `import.表情包/emoji/颜文字/图片`） | `src/chat/stickers.js` | `stickers.css` |
| 梦角视角（`?pov=ta`：复用原生聊天页、左右换边、顶栏换成梦女；保留原生输入栏，发出去算梦角说的；右上角「草稿」抽屉，内容从字卡库抽取；发消息有概率被抓包） | `src/chat/pov.js` | `pov.css` |
| 聊天菜单 / 空状态 | `core.js` | `menus.css` |

## 手机（AI-C 外壳 / AI-D 应用）

| 功能 | JS | CSS |
|---|---|---|
| 手机数据（相册 / 搜索记录 / 通话 / 通知；动态与短信直接读桌面同源数据） | `src/phone/data.js` | — |
| 锁屏（申请看手机 / 偷偷进入双入口 + 衬线大时钟 / 通知 / 相机·相册底键）/ 桌面（9 个应用、三列）/ 路由 / 手势 | `src/phone/ui.js` | `src/css/phone/shell.css` |
| 聊天数据层（无 UI，供手机读 chat） | `src/phone/chat-data.js` | — |
| 启动/打开手机/返回桌面 | `src/phone/boot.js` | — |
| 应用注册表 | `src/phone/apps/registry.js` | — |
| 应用共用小工具（桌面/短信/通话同源读取、时长格式化、媒体地址） | `src/phone/apps/shared.js` | — |
| 聊天（嵌入原生聊天页 `views/chat?pov=ta`；可用梦角手机的原生底栏给自己发消息，消息显示为梦角发的；抓包事件写回手机通知/草稿） | `src/phone/apps/chat.js` | `app-chat.css` + `chat/pov.css` |
| 短信（原生 iMessage 的对面视角 + 未发出短信草稿；顶栏头像用聊天同款矢量） | `src/phone/apps/sms.js` | `app-sms.css` |
| 动态（原生黑X 时间线卡片的对面视角 + 未发布草稿，跟随桌面 X 明暗主题；头像用聊天矢量） | `src/phone/apps/moments.js` | `app-moments.css` |
| 通话（原生 iOS 电话：最近通话 / 通讯录 / 拨号键盘 + 总时长 + 通话草稿；联系人头像用聊天矢量） | `src/phone/apps/calls.js` | `app-calls.css` |
| 相册（含相机拍的照片 + TA 的聊天截图；收藏里自动收梦女发过的图片；「字卡 +1」随机加照片） | `src/phone/apps/album.js` | `app-album.css` |
| 相机（用桌面原相机兜底；黑画面自动切模拟取景，可导入图片；照片只存梦角相册，可分享给梦女） | `src/phone/apps/camera.js` | `app-camera.css` |
| 浏览器（只看搜索记录与当时页面摘要） | `src/phone/apps/browser.js` | `app-browser.css` |
| 天气（每次打开完全随机，可换一个） | `src/phone/apps/weather.js` | `app-weather.css` |
| 收藏（梦角在聊天里标星的消息） | `src/phone/apps/favs.js` | `app-favs.css` |
| 小屏/全屏/iframe 返回键 | `boot.js` | `src/css/phone/shell-tail.css` |

> 2026-12-14 起查手机只保留上面 9 个应用；备忘录 / 日历 / 音乐 / 购物 / 文件 / 设置（含素材管理）已停用，文件移到 `_legacy/phone-retired-20261214/`。

## 共享层（主线）

| 文件 | 职责 |
|---|---|
| `src/shared/config.js` | 刷新数量、概率、上限 |
| `src/shared/util.js` | DOM/时间/随机/哈希/转义 |
| `src/shared/store.js` | localStorage + IndexedDB 封装、导入导出 |
| `src/shared/art.js` | 程序化照片/壁纸/封面 SVG |
| `src/shared/materials.js` | 内置素材池、TXT/图片导入 |
| `src/shared/reply.js` | 回复设置默认值、归一化与读写（`yanio.reply.v1`） |
| `src/shared/status-config.js` | 状态设置（梦角换我状态 / 申请我换）默认值、归一化与读写（`yanio.status.cfg.v1`） |
| `src/shared/moments-config.js` | 动态设置默认值（言字卡朋友圈设置口径）、归一化与读写（`yanio.x.social.cfg.v1`） |
| `src/shared/linkcard.js` | 链接卡：聊天/短信/私信/手机聊天里识别网址 → 原生卡片（标题/来源/缩略块），点开走站内浏览器；`Y.links` |
| `src/shared/mobile.js` | 真机适配：量软键盘高度写 `--kb` / `data-kb`，逐帧跟手、聚焦框补滚、键盘开着时守住根滚动；iframe 里收顶层广播（`yanio:kb`）；触屏标记 `.touch`，禁手势/双击缩放；`YanioViewport.keyboard()` |

## 真机适配（主线）

| 文件 | 职责 |
|---|---|
| `src/shared/mobile.js` | 键盘 / 可视区（参考 `序字卡/js/viewport.js`，裁掉 APK 原生与全屏分支） |
| `src/css/home/mobile.css` | 桌面：触屏手感、输入框 16px 防 iOS 放大、面板让开键盘、矮屏 / 横屏可滚 |
| `src/css/chat/mobile.css` | 聊天：输入栏抬到键盘上方、消息区同步留高、触屏手感 |
| `src/css/phone/mobile.css` | TA 的手机：键盘让位、横屏铺满且让开左右安全区、锁屏 / 桌面可滚 |
| `manifest.webmanifest` | 加到主屏幕全屏（standalone / 竖屏 / 图标），配 `index.html` 的 apple-* meta |

- `--kb` 只由 `mobile.js` 写；各视图的壳高只吃这一枚变量，别再另写 `env(safe-area-inset-bottom)` 补丁。
- 三份 `mobile.css` 必须各自排在对应入口 CSS 的**最后**；`mobile.js` 三处入口都要引（聊天 / 手机的输入栏在 iframe 里，靠顶层广播键盘高）。
- 320×568 / 360×640 / 390×844 / 844×390 / 1440×900 都验过：竖屏 390 与桌面 390 手机框观感不变。

## 加载顺序（不要随意动）

- `index.html`：`shared`（含 `reply.js`、`moments-config.js`、`status-config.js`、`linkcard.js`）→ `home/core` → `contacts` → `social` → `relay` → `clock` → 各功能（`widgets` → `decor` 装修 → `control` 控制中心 → `lockscreen` 我的锁屏 → `data` 统计 → `storage` 存储与数据）→ `toast` → `notice` 内测公告 → `back` → `shared/mobile` → 路由脚本。CSS 里 `control.css` 紧跟 `decor.css`，`lockscreen.css` 紧跟 `control.css`，`notice.css` 紧跟 `lockscreen.css`，都在 `widgets.css` 之后、`views.css` 之前，`home/mobile.css` 最后。
- `views/chat/index.html`：`shared/config` → `shared/util` → `shared/linkcard` → `shared/store` → `shared/reply` → `shared/status-config` → `shared/materials` → `core` → `status` → `favorites` → `actions` → `settings` → `stickers` → `pov` → `shared/mobile`；CSS 顺序 `base → shell → topbar → messages → composer → menus → settings → favorites → actions → stickers → pov → mobile`（settings 有多层覆盖，必须最后；actions 只加长按/多选样式；stickers 只加表情包页面）。
- `views/phone/index.html`：`shared`（含 `linkcard.js`）→ `chat-data` → `phone/data` → `apps/registry` → `apps/shared` → 9 个应用（`chat → sms → moments → calls → album → camera → browser → weather → favs`）→ `ui` → `boot` → `shared/mobile`；CSS `base → shell → 各应用 → shell-tail → mobile`。手机内应用不显示手机状态栏/灵动岛，原生页面直接铺满。

## 不要改

- 存储键与条目字段（见 `AGENTS.md`）。
- 三个入口 HTML 的脚本/样式顺序。
- `views/chat` 的 DOM id/class（`#chat`、`#status`、`.peer-name`、`.msg`、`.bubble`、`.cs-*` 等被设置/收藏/状态模块查询）。
- `views/phone` 的 `#phone-layer`、`#phone-screen`、`#phone-body` 等外壳 id。
- `index.html` 的 `#apps`/`#dock` 的 `data-app` 值（路由与面板注册依赖）。
