# FILEMAP.md — 功能 ↔ 源文件 ↔ 归属

> 改功能前先查这里；冲突以实际文件和 `AGENTS.md` 的分工为准。

## 入口与视图

| 入口 | 内容 | 归属 |
|---|---|---|
| `index.html` | 桌面 + 站内路由（薄壳） | AI-A |
| `views/chat/index.html` | 聊天视图（iframe 内部页） | AI-B |
| `views/phone/index.html` | TA 的手机视图（iframe 内部页） | AI-C |
| `sw.js` | 根级 Service Worker：后台系统通知点击回站 + 弱网离线兜底（不接管天气 / MiniMax 等第三方） | 主线 |
| `version.json` | 版号清单（`version/build/name/date/notes`）；内测公告与更新检查读取，发版时同步改 `notice.js` 里的 APP | 主线 |

## 桌面（AI-A）

| 功能 | JS | CSS |
|---|---|---|
| 状态/存储/面板路由/注册表 | `src/home/core.js` | `src/css/home/tokens.css` `shell.css` `dock.css` `panel.css` |
| 时钟（顶栏时刻 + 面板状态栏时间） | `src/home/clock.js` | `shell.css` |
| 情侣留言卡（双头像 / @动态昵称 / TA 留言）+ 天气（Open-Meteo 实时 / 城市搜索）+ 纪念日小组件 | `src/home/widgets.js` | `widgets.css` |
| 桌面装修（长按桌面 / 图标 / 小组件：壁纸、组件图片、自定义图标、透明度与颜色） | `src/home/decor.js` | `decor.css` |
| 控制中心（顶栏下拉 / 点横条，12 格：音效 · 来电铃声 · 后台保活 · 通知弹窗 · MiniMax 语音 · 桌面美化 · 手机锁屏 · 信息诊断 · 夜间模式 · 全屏模式 · 免打扰 · 数据；音效/铃声按事件分开并支持自定义音频，保活走切后台的静音 WebAudio，通知分「桌面前台横幅 / 后台系统通知（Service Worker）」且默认都开，MiniMax 直连 t2a_v2，免打扰按 23:00–07:00 三档，诊断含能力自检 + 屏幕诊断（视口 / 安全区 / 横向溢出 / 键盘 / 屏幕测试图），写 `yanio.system.v1`） | `src/home/control.js` | `control.css` |
| 夜间模式深色档（桌面纸卡 / 小组件 / 面板 / 控制中心；开关写 `yanio.system.v1`） | `control.js` | `night.css` |
| 我的锁屏（自己的锁屏：真实手机布局（状态栏 / 居中锁标·日期·大时钟 / 玻璃小组件 / 通知卡 / 底部圆钮与 Home 条，桌面宽屏居中手机框）、8 套壁纸与上传/压暗/模糊、时钟字体（系统/衬线/等宽）与连续字号、一句话、通知、左右快捷键可选相机/相册/聊天/短信/无、4 位密码（内测口令兜底）；设计页带实时小预览，全屏预览 / 立刻锁屏，写 `yanio.system.v1` 的 `lock`） | `src/home/lockscreen.js` | `lockscreen.css` |
| 动态（含私密账号、发帖「仅联系人可见」、TA 截图卡片＝按来源画原生 UI（聊天 / 短信 iMessage / 私信黑X）+ 我的美化与在线状态快照，可再存进 TA 相册；私信表情按钮打开与聊天同源的四类表情包页，标题行分组 chips（超 8 组可搜索选分组），点选真发送；头像/昵称可点进主页，联系人主页与「编辑资料」写 `yanio.x.ui.v1` 的 `handle/banner/bio`） | `src/home/moments.js` | `moments.css` |
| 动态社交（联系人主动发圈 / 点赞评论 / 截图发动态，读动态设置） | `src/home/social.js` | — |
| 字卡库（系统预设 + 自行添加；聊天字卡含主字卡 / 颜文字 / emoji / 表情包 / 拍一拍 / 图片 / 语音，「全屏批量」一行一张整段粘贴导入） | `src/home/cards.js` | `cards.css` |
| 收藏（只显示我收藏的；TA 收藏去查手机→收藏看） | `src/home/favorites.js` | `favorites.css` |
| 相册 | `src/home/album.js` | `album.css` |
| 统计（聊天记录：条数 / 字数 / 连续天数 / 近七天 / 时段 / 类型 / 常用字） | `src/home/data.js` | `data.css` |
| 存储与数据（查看存储占用 / 最近备份时间 / 完整备份导入导出 / 清空；进站超过 7 天未导出弹备份提醒（`yanio.backup.v1`）；控制中心「数据」入口） | `src/home/storage.js` | `data.css` |
| 设置（形象 / 回复 / 主动 / 动态 / 监视五页签；回复＝节奏（聊天 / 短信 / 私信可统一或分开）+ 回不回 / 怎么说 / 余韵；主动＝TA 按概率、闲置与等待先开口；监视＝跨页转发 + 偷拿手机（字卡 / 我发过的 / 转发）+ 换我的在线状态 / 心情概率；动态＝TA 发圈 / 回应 / 内容 / 截图概率；形象＝聊天 / 通讯录（短信）/ 动态及私信三套昵称头像与昵称库 / 头像库（独立库或共用池，统一走 `Y.store.identity`）+ 我/TA 自动轮换（概率 / 最短~最长分钟），写 `yanio.chat.style.v1` 的 root / `idViews` 并同步 `yanio.chat.v1` 档案与 `yanio.x.ui.v1.name`） | `src/home/settings.js` | `settings.css` |
| 通话 + 通话浮层（通讯录列表：我的名片可直接改我的昵称、联系人详情可改通讯录昵称，与设置形象 / 昵称库同步 / 拨号（双音按键音）/ 语音视频 · 按住/点按说话 · 通话消息回看与语音气泡回放 · 白天纸白/夜间深色） | `src/home/calls.js` | `calls.css` `calls-overlay.css` |
| 短信（只和联系人的单线会话；表情面板标题行分组 chips，超 8 组走可搜索「选分组」弹层） | `src/home/sms.js` | `sms.css` |
| 联系人（聊天档案 → 通讯录唯一联系人 / 固定号码 520） | `src/home/contacts.js` | — |
| 跨页转发 / 监视（聊天 ↔ 短信 · 私信） | `src/home/relay.js` | 设置「监视」页 |
| 浏览器（站内搜索 · B 站官方播放器/一起看弹幕聊天 · 可发给 TA） | `src/home/browser.js` | `browser.css` |
| 相机 | `src/home/camera.js` | `camera.css` |
| 桌面未读角标（聊天 / 动态 / 短信图标右上角数字；已读位置只写 `yanio.x.ui.v1`，动态的已读由 `moments.js` 提供） | `src/home/badges.js` | `shell.css` `dock.css` |
| toast / 返回键 | `src/home/toast.js` `back.js` | `toast.css` |
| 内测公告（桌面纸卡公告 / 顶栏「公告·新版」胶囊 / 版号 / 检查与拉取更新 / 内测口令门；读同源 `version.json`，写 `yanio.beta.v1`） | `src/home/notice.js` | `notice.css` |
| 站内视图 | `index.html` 末尾路由段 | `views.css` |

## 聊天（AI-B）

| 功能 | JS | CSS |
|---|---|---|
| 外壳/消息流/输入/回复引擎/键盘（含浏览器分享的网页卡 `kind:'card'` + `url`；文字里的网址自动出链接卡，点开走站内浏览器；语音按住真实录音 → `audio` 存 IndexedDB；撤回＝按概率收回刚回的那条；TA 偷用我手机发消息时落在右边并标「由 TA 发送」） | `src/chat/core.js` | `base.css` `shell.css` `messages.css` `composer.css` |
| 顶栏 + 联系人和我的在线状态/心情；点顶栏头像/状态字打开状态面板，可用联系人的状态/心情字卡或手动输入换我的状态；梦角按设置概率直接换/申请换 | `src/chat/status.js` | `topbar.css` |
| 拍一拍（点聊天左侧联系人消息头像或输入栏「拍」键开半屏浮层，空聊天也能用，聊天仍可见；按序字卡口径：顶部「系统预设字卡 / 自行添加字卡」两本 + 书内分组 chips + 两列卡片同时预览发出去的样子，第一条固定「只是拍一拍」，底部现写存入/拍，发送效果四档（标准/原文/加名字/自定义模板）并可按分组单独绑定念法；拍一拍按 `kind:'poke'` 落库并在 core 回复队列里让 TA 回话） | `src/chat/poke.js` | `poke.css` |
| 消息星标（我收藏 / TA 收藏） | `src/chat/favorites.js` | `favorites.css` |
| 聊天设置（昵称/头像/背景/气泡；「美化」页顶部与气泡区各嵌一份真实聊天页预览（`?preview=1` 只读：不跑回复/定时写入/交互，外观写入靠同源 storage 与主动刷新跟随），另有全屏真实预览；预设气泡已移除，改为自选颜色 + 气泡 CSS + 「恢复默认气泡」） | `src/chat/settings.js` | `settings.css` |
| 聊天夜间深色档（读 `yanio.system.v1` 的 night，入口脚本挂 `html.night`） | — | `night.css` |
| 消息长按：引用 / 收藏 / 图片存相册 / 多选 / 删除 | `src/chat/actions.js` | `actions.css` |
| 表情半屏浮层（左侧四类：颜文字 / emoji / 表情包 / 图片；右侧标题行显示当前分类全部分组 chips，超过 8 组收成「选分组」弹层可搜索；emoji 可切换小气泡 / 大透明表情发送；点选直接发送） | `src/chat/stickers.js` | `stickers.css` |
| 梦角视角（`?pov=ta`：复用原生聊天页、左右换边、顶栏换成梦女；保留原生输入栏；右上角「草稿」抽屉，内容从字卡库抽取；发消息存 `from:ta + viaPhone`；梦女聊天里仍算联系人账号并标「由联系人发送」，梦角手机里算用户发的并标「由用户发送」；有概率被抓包） | `src/chat/pov.js` | `pov.css` |
| 聊天菜单 / 空状态 | `core.js` | `menus.css` |

## 手机（AI-C 外壳 / AI-D 应用）

| 功能 | JS | CSS |
|---|---|---|
| 手机数据（相册 / 搜索记录 / 通话 / 通知；动态与短信直接读桌面同源数据） | `src/phone/data.js` | — |
| 锁屏（申请看手机 / 偷偷进入双入口 + 衬线大时钟 / 通知 / 心率胶囊（点开半屏心率页）/ 相机·相册底键）/ 桌面（10 个应用、三列，健康单独一行居中）/ 路由 / 手势 | `src/phone/ui.js` | `src/css/phone/shell.css` `app-health.css` |
| 聊天数据层（无 UI，供手机读 chat） | `src/phone/chat-data.js` | — |
| 启动/打开手机/返回桌面 | `src/phone/boot.js` | — |
| 应用注册表 | `src/phone/apps/registry.js` | — |
| 应用共用小工具（桌面/短信/通话同源读取、时长格式化、媒体地址） | `src/phone/apps/shared.js` | — |
| 聊天（嵌入原生聊天页 `views/chat?pov=ta`；可用梦角手机的原生底栏给自己发消息，消息显示为梦角发的；抓包事件写回手机通知/草稿） | `src/phone/apps/chat.js` | `app-chat.css` + `chat/pov.css` |
| 短信（原生 iMessage 对面视角 + 未发出短信草稿 + 原生输入栏；从梦角手机发出的短信存 `from:them + viaPhone`；桌面短信/私信里仍算联系人账号并标「由联系人发送」，梦角手机里算用户发的并标「由用户发送」） | `src/phone/apps/sms.js` | `app-sms.css` |
| 动态（原生黑X 时间线卡片的对面视角 + 未发布草稿，跟随桌面 X 明暗主题；头像用聊天矢量） | `src/phone/apps/moments.js` | `app-moments.css` |
| 通话（原生 iOS 电话：最近通话 / 通讯录 / 拨号键盘（双音按键音）+ 总时长 + 通话草稿；记录可点开回看整通电话的消息（语音可回放）；联系人头像用聊天矢量） | `src/phone/apps/calls.js` | `app-calls.css` |
| 相册（含相机拍的照片 + TA 的聊天截图；收藏里自动收梦女发过的图片；「字卡 +1」随机加照片） | `src/phone/apps/album.js` | `app-album.css` |
| 相机（用桌面原相机兜底；黑画面自动切模拟取景，可导入图片；照片只存梦角相册，可分享给梦女） | `src/phone/apps/camera.js` | `app-camera.css` |
| 浏览器（只看搜索记录与当时页面摘要） | `src/phone/apps/browser.js` | `app-browser.css` |
| 天气（每次打开完全随机，可换一个） | `src/phone/apps/weather.js` | `app-weather.css` |
| 收藏（梦角在聊天里标星的消息） | `src/phone/apps/favs.js` | `app-favs.css` |
| 健康（TA 的心率：今日静息基线 + 24h 曲线 + 当前 BPM / 状态；峰值按今天的聊天 / 短信 / 私信 / 通话 / 动态 / 察觉被翻手机事件叠加，角色 + 日期做种子，同一天稳定不写新存储键；锁屏心率胶囊与半屏页共用同一模型） | `src/phone/apps/health.js` | `app-health.css` |
| 手机屏内的 × 关闭键（锁屏 / 桌面 / 应用右上角；聊天与看大图让位给应用自己的顶栏） | `ui.js` `boot.js` | `app-*.css` 之外的 `shell.css` |
| 手机夜间深色档（读 `yanio.system.v1` 的 night，入口脚本挂 `html.night`） | — | `src/css/phone/night.css` |

> 2026-12-14 起查手机只保留上面 9 个应用；备忘录 / 日历 / 音乐 / 购物 / 文件 / 设置（含素材管理）已停用，文件移到 `_legacy/phone-retired-20261214/`。2026-12-15 新增第 10 个「健康」（TA 的心率），锁屏同步加心率胶囊。
> 字卡库「查手机」分组同步只留 4 类：草稿 / 浏览器 / 动态 / 相册（`src/shared/materials.js` 的 `PATHS`、`APP_ORDER`、`APP_META`）；通话、收藏、聊天、短信、相机、天气都走真实数据，不再收字卡。

## 共享层（主线）

| 文件 | 职责 |
|---|---|
| `src/shared/config.js` | 刷新数量、概率、上限 |
| `src/shared/util.js` | DOM/时间/随机/哈希/转义 |
| `src/shared/heart.js` | 心率区间 / 权重 / 状态文案（`Y.heart`）：聊天消息旁心跳与 TA 手机「健康」共用一份 |
| `src/shared/store.js` | localStorage + IndexedDB 封装、导入导出 |
| `src/shared/art.js` | 程序化照片/壁纸/封面 SVG |
| `src/shared/materials.js` | 内置素材池、TXT/图片导入 |
| `src/shared/reply.js` | 回复设置默认值、归一化与读写（`yanio.reply.v1`）；偷拿手机的选词（字卡 / 我发过的 / 转发） |
| `src/shared/status-config.js` | 状态设置（梦角换我状态 / 申请我换）默认值、归一化与读写（`yanio.status.cfg.v1`） |
| `src/shared/moments-config.js` | 动态设置默认值（言字卡朋友圈设置口径）、归一化与读写（`yanio.x.social.cfg.v1`） |
| `src/shared/linkcard.js` | 链接卡：聊天/短信/私信/手机聊天里识别网址 → 原生卡片（标题/来源/缩略块），点开走站内浏览器；`Y.links` |
| `src/shared/mobile.js` | 真机适配：量软键盘高度写 `--kb` / `data-kb`，逐帧跟手、聚焦框补滚、键盘开着时守住根滚动；iframe 里收顶层广播（`yanio:kb`）；触屏标记 `.touch`，禁手势/双击缩放；`YanioViewport.keyboard()` |
| `src/shared/img-source.js` | 触屏取图来源菜单：拦下所有图片文件框（含 label 包着的），弹「系统相册 / 文件管理 / 取消」；文件管理起一枚不写 `accept` 的 input，选完只留图片用 DataTransfer 写回原入口，保留原 `multiple`；`YanioImgSource` |

## 真机适配（主线）

| 文件 | 职责 |
|---|---|
| `src/shared/mobile.js` | 键盘 / 可视区（参考 `序字卡/js/viewport.js`，裁掉 APK 原生与全屏分支） |
| `src/css/home/mobile.css` | 桌面：触屏手感、输入框 16px 防 iOS 放大、面板让开键盘、矮屏 / 横屏可滚 |
| `src/css/chat/mobile.css` | 聊天：输入栏抬到键盘上方、消息区同步留高、触屏手感 |
| `src/css/phone/mobile.css` | TA 的手机：键盘让位、横屏铺满且让开左右安全区、锁屏 / 桌面可滚 |
| `manifest.webmanifest` | 加到主屏幕全屏（standalone / 竖屏 / 图标），配 `index.html` 的 apple-* meta |
| `sw.js` | Service Worker：后台通知点击回站内 + 弱网离线壳层（首页先网络后缓存、同源静态资源缓存优先、页面 load 后回填首屏资源）。`index.html` 一进站就注册，`home/control.js` 发通知前再确保一次；本机（localhost / 127.0.0.1）默认不接管，`?sw=1` 才开 |

- `--kb` 只由 `mobile.js` 写；各视图的壳高只吃这一枚变量，别再另写 `env(safe-area-inset-bottom)` 补丁。
- 三份 `mobile.css` 必须各自排在对应入口 CSS 的**最后**；`mobile.js` 三处入口都要引（聊天 / 手机的输入栏在 iframe 里，靠顶层广播键盘高）。
- 320×568 / 360×640 / 390×844 / 844×390 / 1440×900 都验过：竖屏 390 与桌面 390 手机框观感不变。

## 加载顺序（不要随意动）

- `index.html`：`shared`（含 `reply.js`、`moments-config.js`、`status-config.js`、`linkcard.js`）→ `home/core` → `contacts` → `social` → `relay` → `clock` → 各功能（`widgets` → `decor` 装修 → `control` 控制中心 → `lockscreen` 我的锁屏 → `data` 统计 → `storage` 存储与数据）→ `toast` → `notice` 内测公告 → `back` → `shared/mobile` → `shared/img-source` → 路由脚本。`badges.js` 排在五个功能之后、`toast.js` 之前（要能读到 `moments.js` 的未读接口）。CSS 里 `control.css` 紧跟 `decor.css`，`lockscreen.css` 紧跟 `control.css`，`notice.css` 紧跟 `lockscreen.css`，都在 `widgets.css` 之后、`views.css` 之前，`night.css` 与 `home/mobile.css` 最后。
- `views/chat/index.html`：`shared/config` → `shared/util` → `shared/heart` → `shared/linkcard` → `shared/store` → `shared/reply` → `shared/status-config` → `shared/materials` → `core` → `status` → `poke` → `favorites` → `actions` → `settings` → `stickers` → `pov` → `shared/mobile` → `shared/img-source`；CSS 顺序 `base → shell → topbar → poke → messages → composer → menus → settings → favorites → actions → stickers → pov → mobile → night`（settings 有多层覆盖，必须最后；actions 只加长按/多选样式；stickers 只加表情包页面）。
- `views/phone/index.html`：`shared`（含 `heart.js`、`linkcard.js`）→ `chat-data` → `phone/data` → `apps/registry` → `apps/shared` → 10 个应用（`chat → sms → moments → calls → album → camera → browser → weather → favs → health`）→ `ui` → `boot` → `shared/mobile` → `shared/img-source`；CSS `base → shell → 各应用（含 app-health）→ shell-tail → mobile → night`。手机内不显示状态栏，原生页面直接铺满；关闭 × 在手机屏右上角内侧。

## 不要改

- 存储键与条目字段（见 `AGENTS.md`）。
- 三个入口 HTML 的脚本/样式顺序。
- `views/chat` 的 DOM id/class（`#chat`、`#status`、`.peer-name`、`.msg`、`.bubble`、`.cs-*` 等被设置/收藏/状态模块查询）。
- `views/phone` 的 `#phone-layer`、`#phone-screen`、`#phone-body` 等外壳 id。
- `index.html` 的 `#apps`/`#dock` 的 `data-app` 值（路由与面板注册依赖）。
