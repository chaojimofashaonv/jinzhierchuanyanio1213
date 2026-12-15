/* yanio · 桌面：内测公告 / 内测口令 / 版号更新
   公告参考序字卡：一张纸白公告卡铺在桌面上，关掉后顶栏留「公告」小胶囊。
   版号与更新读同源 version.json（不发第三方请求）；没有服务时静默降级。 */
(function () {
  "use strict";
  const H = window.Home;
  const $ = H.$;

  /* 发版时同时改这里和根目录 version.json 的 version / build / date */
  const APP = { version: '0.1.17', build: '20261215m', date: '2026-12-15', name: '初雪内测' };
  const BETA_KEY = 'yanio.beta.v1';
  const CODENAME = '56764398';
  const VERSION_URL = 'version.json';

  /* 更新记录：新的一版写在最前面，每版只写这一版真正改了什么。
     开屏公告「本次更新」取当前版那一份；「看全部版本记录」按日期分组展示全部。
     本地写一份供离线 / 弱网使用，远程 version.json 的 history 只补本地没有的版本。 */
  const CHANGELOG = [
    {
      v: '0.1.17', d: '2026-12-15', name: '锁屏 UI 重做与存储提示清理',
      items: [
        '取消所有「本地存储满了 / 空间不足」的提醒：写盘失败只记控制台；聊天记录自动改存浏览器大容量存储时不再弹提示，并清理旧的本地聊天大存档释放空间，设置与形象切换恢复正常',
        '修联系人撤回的图片 / 表情包点开不显示：撤回原文正确读取浏览器大容量存储里的图片引用并保留表情包小图样式',
        '聊天输入栏去掉多余「拍」字按钮，点联系人消息头像打开拍一拍面板的方式不变',
        '我的锁屏界面按真实手机重做：状态栏、居中锁标与系统字大时钟、玻璃小组件、通知卡、左右圆形快捷键与上滑提示，宽屏收成 390×844 圆角手机框，设计页实时预览同步；旧默认字体一次性迁移'
      ]
    },
    {
      v: '0.1.16', d: '2026-12-15', name: '聊天存储兜底、锁屏与备份提醒',
      items: [
        '聊天记录存储兜底：localStorage 被写满时自动把聊天记录改存 IndexedDB 并跨视图同步，修复刷新后今天的聊天记录丢失 / 时间轴回到旧消息的问题；分页时旧消息也不再被误插回时间轴',
        '我的锁屏完善：设计页带手机比例实时预览，可选壁纸 / 压暗 / 模糊、时钟字体与字号、文案、通知、左右快捷键和 4 位密码，支持「立刻锁屏」后真回桌面',
        '定期备份提醒：超过 7 天未备份会提醒导出，存储页显示最近一次备份时间；桌面每日留言支持「展开全文」与点开完整留言弹层',
        '表情面板三端补上「发送后关闭 / 发送后保持」开关，短信与动态私信补标题行分组筛选；撤回原文弹层保留当时的心率；动态私信里联系人的表情包按表情包比例显示'
      ]
    },
    {
      v: '0.1.15', d: '2026-12-15', name: "后台保活连接锚点与通知设置清理",
      items: [
        "手机后台保活补上回环 WebRTC 连接锚点：切后台自动建立本地连接、回前台关闭，配合 18kHz 音频与 5 秒补播，进一步降低系统冻结页面导致后台消息不生成、通知不弹的概率（不连外网）",
        "通知设置移除无效的「通话」开关（yanio 目前没有 TA 主动来电功能，原来勾了不起作用）；聊天消息与动态通知开关保留"
      ]
    },
    {
      v: '0.1.14', d: '2026-12-15', name: "手机后台通知修复",
      items: [
        "手机后台通知修复：后台系统通知默认开启，旧存档一次性迁移；老 Safari / iOS 主屏幕权限回调也兼容，首次点页面自动请求一次权限",
        "手机通知权限允许后自动开启一次「后台保活」，改成 18kHz 低幅正弦音频、后台提高音量并自动补播，锁屏后页面不再被冻结；手动关过保活不会强行改回",
        "每条系统通知使用唯一 tag，连续消息各自弹窗不互相顶掉；后台通知测试先立即发一条，切到后台 / 锁屏再弹一条，不用抢时间",
        "设置页直接显示通知权限 / 后台通道 / 后台保活状态与原因；iPhone 提示添加到主屏幕；点通知按来源直达聊天 / 短信 / 动态 / 私信",
        "修复离线 Service Worker 旧壳缓存：根文档缓存键带构建号并在升级时清掉旧壳，旧页面能检测到新版 v0.1.14"
      ]
    },
    {
      v: '0.1.13', d: '2026-12-15', name: '形象库拆分、拍一拍与存储修复',
      items: [
        '设置 → 形象拆成聊天 / 通讯录（短信）/ 动态及私信三套昵称、头像和库，可切换独立库或共用池；通讯录里的头像可直接点击更换',
        '头像库和旧聊天壁纸自动迁移进本地大容量存储，修复无故提示「本地存储满了」；浏览器禁用存储或无痕模式也会给出准确提示',
        '拍一拍按序字卡重做：动作句、分组预览面板、四档发送效果，支持现写存入字卡库，TA 拍我也会按同一套回拍',
        '桌面装修更顺手：长按 / 右键进入装修，小组件有真实卡片预览，滑杆带加减步进；留言卡固定两行高度可上下滑动看全文',
        '字卡库批量 / JSON / 链接导入统一提示已添加与去重数量，连续点击不再重复写入；聊天预设只保留七个标准分类，关闭分类不再兜底回复',
        '聊天设置默认顶栏 0% / 输入栏 100%，气泡 CSS 移回气泡分组；聊天 / 短信 / 私信切页后保留「正在输入」状态与动画',
        '全站文本输入改为 search 防键盘自动填充白条，口令 / Key / 锁屏密码保留遮挡；修通知点击路由、屏幕诊断转屏误报、手机端点顶部打不开控制中心',
        '其他修复：动态发帖加图、通讯录 / 设置换头像、浏览器与相机交互、通话录音与弱网打开细节'
      ]
    },
    {
      v: '0.1.12', d: '2026-12-15', name: '弱网打开与通话录音修复',
      items: [
        '弱网打开更快：有缓存时先秒开上次页面并在后台更新；首次打开或拉新版等待网络的时限从 4 秒放宽到 15 / 25 秒，不再把慢网误判成断网；每次升级自动清掉旧版本缓存',
        '弱网不再后台预热聊天和手机两个页面、也不急着回填缓存；个别可选文件没下完不再整站挡住，只提示个别功能可能打不开',
        '通话录音修复：松开、权限弹窗期间松手、挂断都会及时关掉麦克风；短录音也强制存进本地大容量存储，不会再塞爆本机保存空间；新通话会重新尝试申请麦克风权限',
        '图片选择 / 上传兼容手机浏览器与 WebView：相册、动态、头像背景、相机贴纸等取图与上传统一放宽体积上限，空 MIME 图片也能识别'
      ]
    },
    {
      v: '0.1.11', d: '2026-12-15', name: '通话按住说话真实录音',
      items: [
        '通话里的「按住说话」改用真实麦克风录音，松开后发出去、点气泡播放原声；点按发送仍保留原来的模拟声音，没有麦克风或权限被拒绝时按住也会自动退回模拟声'
      ]
    },
    {
      v: '0.1.10', d: '2026-12-15', name: '多机型适配与稳定性修复',
      items: [
        '弱网或个别文件没下载完时，聊天 / 查手机 / 桌面会给出可重试的提示，不再出现空白页面或点功能没反应',
        '聊天设置里的气泡实时预览改成紧凑画幅，修复预览内容互相叠压错乱；纯 emoji 消息字号调小',
        '字卡 JSON 导入按表情包 / 图片 / 颜文字等正确归位，导入后自动落到对应分类；长提示不再被裁切',
        '大字卡库、手机截图等大文件自动搬进本地大容量存储，设置写不进去时会明确提示；昵称库点击不再来回换位',
        '发布动态可以添加图片（可单独发图或删除重选）；锁屏自定义壁纸刷新后也能正常显示',
        '通话浮层新增收起 / 返回键，收起后桌面顶部保留通话小条，可继续通话或挂断',
        '相机滤镜改为即时预览，连续切换不再卡顿跳动；保存 / 发送时再按所选滤镜生成',
        '浏览器嵌入网页常驻关闭键与吸顶顶栏；后台保活与系统通知链路加强；主屏幕 / 键盘弹起时的顶部黑框与可视区对齐修复'
      ]
    },
    {
      v: '0.1.9', d: '2026-12-15', name: '更新记录按日期可查',
      items: [
        '开屏公告的「本次更新」现在只写这一版真实改了什么，点底部「看全部版本记录」能按日期翻看以前每一版的更新内容',
        '历史更新按天分组：同一天发了好几版就收在同一天下面，抬头标出当天共几版、共几处改动；最近一天默认展开，想全看可点「展开全部」',
        '每版更新内容都按当天实际改动写：不再几版共用同一份旧说明，公告里的版号、日期和改动条目一一对应'
      ]
    },
    {
      v: '0.1.8', d: '2026-12-15', name: '拉取新版看得见进度',
      items: [
        '点「立即更新 / 强制拉取」后顶部会弹出更新进度框：显示目标版本、已到 N/M 件与百分比，全部拉齐自动重开；没下完会提示并可点「再试一次」',
        '下载前先拉新版入口并解析要下载的脚本与样式，再逐件下载；弱网下不会刚提示更新好、进去还是旧版'
      ]
    },
    {
      v: '0.1.7', d: '2026-12-15', name: '字卡库存储与分类整理',
      items: [
        '字卡库超过本地容量时，大素材库改存到更大容量的本地存储，修复导入 JSON 时明明有空间仍提示空间不足',
        '自行添加字卡的聊天分类只保留七个：主字卡 / 颜文字 / emoji / 表情包 / 图片 / 拍一拍 / 语音，去掉多余的空分类'
      ]
    },
    {
      v: '0.1.6', d: '2026-12-14', name: '开屏提速 · 字卡库与手机功能',
      items: [
        '弱网 / iOS 打开不再一直卡开屏：开屏不再等聊天和手机两个页面所有文件都下完，口令记住后也不再重新挡屏',
        '我的默认昵称统一为「用户」：旧版写死的「序」不再出现，旧存档读取时自动归位',
        '查手机 → 通话不再凭空生成通话记录（旧版首次 7 条、每天随机补一条），旧设备上的假记录一次性清空',
        '最近通话可以删了：右上角「编辑」逐条删，底部「清空全部记录」一次清完；没接通就挂断的取消通话不再记「已拨 0:00」，记录详情按 Esc 可关闭',
        '设置 → 形象：头像库改存小图，开关点一次就生效，聊天页在后台不再覆盖刚换的头像，触屏开关更好按',
        '字卡库导入 JSON 不再假成功：小图也强制存进本地大图库，写不进去会如实提示「没有保存」',
        '触屏取图多了来源选择：可选系统相册或文件管理，字卡库支持从文件管理批量选图',
        '通知拆成前台横幅和后台系统通知：切到后台或锁屏后走系统通知，点通知直接回聊天；桌面图标新增聊天 / 动态 / 短信未读数角标',
        '信息诊断新增屏幕诊断（视口 / 安全区 / 横向溢出 / 键盘让位 / 屏幕测试图）；弱网断网时保留上次能用的页面兜底',
        '相册支持批量勾选、全选、批量移动分类和批量删除；动态时间线一次只显示 30 条，点「显示更多」继续加载',
        '动态私信从短信里拆成独立会话：私信列表、已读和截图只读私信那条；短信与私信来消息也会正常弹通知'
      ]
    },
    {
      v: '0.1.4', d: '2026-12-14', name: '公告强制阅读与聊天外观打磨',
      items: [
        '公告第一次阅读要滑到底才能关：读完后按钮和 × 才可用；之后刷版号再弹就不再锁',
        '公告新增「强制拉取」：弱网时忽略缓存重新下载最新版；「检查更新」加了超时和自动重试，拉到新版会提示当前构建',
        '刷新后不再遇到新旧文件混用：页面会核对线上构建号，发现旧缓存就自动带新版本号重载一次',
        '桌面核心脚本没加载出来时停在开屏并给「重试」，不再进到半死的桌面',
        '聊天顶栏联系人改成实心纸胶囊、头像补下方柔影，美化里新增「顶栏按钮遮罩」开关；日期胶囊改白玻璃',
        '修好顶栏一直卡在「正在输入」：正在输入只留在气泡里，顶栏状态与心情原样不动；去掉消息下方多余的「·」',
        '表情包按原图比例显示；输入框发出的表情与表情面板同字号'
      ]
    },
    {
      v: '0.1.3', d: '2026-12-14', name: '使用中自动发现新版',
      items: [
        '页面开着不刷新也会每 60 秒检查一次更新，切回标签页时超过 30 秒也会补查；发现新版本胶囊变「新版」并提醒',
        '底栏外框恢复默认打开，旧存档自动迁移一次'
      ]
    },
    {
      v: '0.1.2', d: '2026-12-14', name: '聊天首次进入保持空白',
      items: [
        '首次打开聊天不再出现示例对话，没聊过就是空白',
        '老存档里已写入的示例消息会在打开时自动清理一次',
        '开屏等聊天和手机两个页面就绪再放人，进站后点功能不再卡顿'
      ]
    },
    {
      v: '0.1.0', d: '2026-12-14', name: '内测开始',
      items: [
        '1214 开始内测：动态仿黑 X、短信仿 iMessage',
        '桌面 / 聊天 / 查手机三套视图已经打通',
        '新增内测公告、版号与检查更新',
        '内测口令由作者私发，请勿外传'
      ]
    }
  ];

  function findEntry(v) {
    for (let i = 0; i < CHANGELOG.length; i++) {
      if (CHANGELOG[i].v === v) return CHANGELOG[i];
    }
    return null;
  }
  const CURRENT_ENTRY = findEntry(APP.version) || CHANGELOG[0];
  const UPDATE_ITEMS = CURRENT_ENTRY ? CURRENT_ENTRY.items : [];

  let beta = readBeta();
  let latest = null;
  let hasUpdate = false;
  let checking = false;
  let checked = false;
  let updating = false;

  function readBeta() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(BETA_KEY)); } catch (e) { o = null; }
    /* iOS 关掉 Cookie / 本地存储写满时，localStorage 会抛错或写不进去，于是「输了口令
       → 刷新又弹门口令」，用户以为网站坏了。sessionStorage 是同一份数据的备用通道：
       至少一次会话内不再反复问同一个口令。 */
    if (!o || typeof o !== 'object') {
      try { o = JSON.parse(sessionStorage.getItem(BETA_KEY)); } catch (e) { o = null; }
    }
    if (!o || typeof o !== 'object') o = {};
    return {
      unlocked: !!o.unlocked,
      seenVersion: typeof o.seenVersion === 'string' ? o.seenVersion : '',
      at: +o.at || 0,
      seenAt: +o.seenAt || 0
    };
  }
  function saveBeta() {
    const raw = JSON.stringify(beta);
    try { localStorage.setItem(BETA_KEY, raw); } catch (e) {}
    /* 写不进 localStorage 时别装没事：镜像一份到 sessionStorage，刷新后口令门读得到 */
    try { sessionStorage.setItem(BETA_KEY, raw); } catch (e) {}
  }

  /* ---------------- 版号比较 ---------------- */
  function verParts(v) {
    return String(v || '').replace(/^v/i, '').split(/[.\-+_]/).slice(0, 3)
      .map(function (n) { return parseInt(n, 10) || 0; });
  }
  function isNewer(a, b) {
    const A = verParts(a), B = verParts(b);
    for (let i = 0; i < 3; i++) {
      if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0);
    }
    return false;
  }

  /* ---------------- 顶栏小胶囊 ---------------- */
  const pill = $('#home-notice');
  const pillLabel = $('#hn-label');
  const pillVer = $('#hn-ver');

  function paintPill() {
    if (!pill) return;
    const hot = hasUpdate && latest;
    pill.classList.toggle('has-update', !!hot);
    if (pillLabel) pillLabel.textContent = hot ? '新版' : '内测公告';
    if (pillVer) pillVer.textContent = 'v' + ((hot && latest.version) || APP.version);
    pill.setAttribute('aria-label', hot
      ? '发现新版本 v' + latest.version + '，点击拉取更新'
      : '查看内测公告');
    pill.title = hot ? '发现新版本 v' + latest.version : '内测公告 · v' + APP.version;
  }

  /* ---------------- 公告卡 ---------------- */
  let layer = null;
  let stateEl = null;
  let notesEl = null;
  let applyBtn = null;
  let checkBtn = null;
  let forceBtn = null;
  let bodyEl = null;
  let cueEl = null;
  /* 只在全站第一次读公告时强制下滑到底才能关（beta.seenAt 还没写过）；
     关闭时 markSeen 写入 seenAt，之后无论刷版号新弹多少次都不再锁。 */
  let needRead = false;
  let readDone = false;

  /* 公告比一屏长时，底部出现一枚小箭头；滚到底自动收起 */
  function paintCue() {
    if (!layer || !bodyEl) return;
    const card = layer.querySelector('.notice-card');
    if (!card) return;
    const more = bodyEl.scrollHeight - bodyEl.clientHeight > 8;
    const end = !more || bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 6;
    card.classList.toggle('scrollable', more);
    card.classList.toggle('scroll-end', end);
    /* 用户滚到（或内容不足一屏）＝读完，解除关闭锁 */
    if (end && needRead && !readDone) {
      readDone = true;
      paintLock();
    }
  }

  /* 锁定态：× / 开始内测禁用，遮罩和 ESC 关不掉，底部给一行提示 */
  function paintLock() {
    if (!layer) return;
    const card = layer.querySelector('.notice-card');
    const locked = needRead && !readDone;
    if (card) card.classList.toggle('locked', locked);
    const enter = layer.querySelector('[data-nt-enter]');
    if (enter) enter.disabled = locked;
    const x = layer.querySelector('.notice-x');
    if (x) x.disabled = locked;
    const tip = layer.querySelector('[data-nt-locktip]');
    if (tip) tip.hidden = !locked;
  }

  /* 当前版所在那一天的改动总数（一处 = 更新记录里一条 items），与历史面板抬头同一口径 */
  function daySummaryText(d) {
    if (!d) return '';
    let nItem = 0;
    CHANGELOG.forEach(function (e) {
      if (e.d !== d) return;
      nItem += (e.items || []).length;
    });
    if (!nItem) return '';
    const md = String(d).replace(/^\d{4}-/, '').replace('-', '.');
    return md + ' 当天共 ' + nItem + ' 处改动';
  }

  function currentBrief() {
    if (!CURRENT_ENTRY) return '';
    const n = (CURRENT_ENTRY.items || []).length;
    return (CURRENT_ENTRY.name ? CURRENT_ENTRY.name + ' · ' : '') + n + ' 处';
  }

  function noticeHtml() {
    return '' +
      '<article class="notice-card" role="dialog" aria-modal="true" aria-labelledby="nt-title">' +
        '<button class="notice-x" type="button" data-nt-close aria-label="关闭公告">' +
          '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button>' +
        '<header class="notice-head">' +
          '<span class="notice-kicker">YANIO · 内测公告</span>' +
          '<h2 class="notice-title" id="nt-title">yanio 开始内测了</h2>' +
          '<p class="notice-sub">1213 开搓 · 1214 开始内测</p>' +
          '<div class="notice-author">' +
            '<span>作者 · 小红书 @言序（1842523578）</span>' +
            '<small>字卡传讯网站本质只是工具，建议根据个人习惯调整概率和适应使用。</small>' +
          '</div>' +
          '<div class="notice-chips">' +
            '<span class="notice-chip">版号<b>v' + APP.version + '</b></span>' +
            '<span class="notice-chip">' + APP.date.replace(/-/g, '.') + '</span>' +
          '</div>' +
        '</header>' +
        '<div class="notice-body">' +
          '<section class="notice-sec notice-whatsnew">' +
            '<h3><span>01</span>本次更新</h3>' +
            '<div class="notice-upcard">' +
              '<div class="notice-uptop">' +
                '<b>v' + APP.version + '</b>' +
                '<span>' + APP.date.replace(/-/g, '.') + ' · ' + APP.name + '</span>' +
              '</div>' +
              (CURRENT_ENTRY && CURRENT_ENTRY.name ? '<p class="notice-upname">' + H.esc(CURRENT_ENTRY.name) + '</p>' : '') +
              '<ul class="notice-uplist">' + UPDATE_ITEMS.map(function (t) { return '<li>' + H.esc(t) + '</li>'; }).join('') + '</ul>' +
              '<p class="notice-upsum">' + H.esc(daySummaryText(APP.date)) + '</p>' +
              '<button class="notice-upmore" type="button" data-nt-history>' +
                '<span>看全部版本记录</span>' +
                '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4.5 11 9l-4.5 4.5"/></svg>' +
              '</button>' +
            '</div>' +
          '</section>' +
          '<section class="notice-sec">' +
            '<h3><span>02</span>本次内测</h3>' +
            '<p>UI 仿手机，动态仿黑 X，短信仿 iMessage。桌面、聊天、查手机三套视图已经打通，其余功能边用边修。</p>' +
            '<p class="notice-muted">内测期间功能与版号会频繁变化，重要记录请自己留一份备份。</p>' +
          '</section>' +
          '<section class="notice-sec">' +
            '<h3><span>03</span>使用须知</h3>' +
            '<p class="notice-strong">禁止任何许愿功能。</p>' +
            '<p class="notice-strong">禁止二传链接。</p>' +
            '<p class="notice-strong">禁止二传内测密码。</p>' +
          '</section>' +
          '<section class="notice-sec">' +
            '<h3><span>04</span>未成年人使用的责任</h3>' +
            '<p class="notice-strong">未满 18 周岁，禁止使用本站。</p>' +
            '<p>本站禁止未满 18 周岁的未成年人使用；未成年人违规使用的，相关责任由其本人及监护人承担。</p>' +
          '</section>' +
          '<section class="notice-sec">' +
            '<h3><span>05</span>灵感</h3>' +
            '<p>随机回复的基础逻辑、基础框架，灵感来源为 milk 字卡 · 小红书 @milk（2777299956）。</p>' +
          '</section>' +
          '<section class="notice-sec">' +
            '<h3><span>06</span>网络已有想法</h3>' +
            '<p>以下功能源于网络上已有的类似想法，但设计均由我独立完成：</p>' +
            '<p>换头像，灵感来自看到网络上有人提议小手机想要 chat 自己换头像。</p>' +
            '<p>本网站不是小手机，二次玄梦梦女网站字卡传讯。</p>' +
          '</section>' +
          '<section class="notice-sec notice-up">' +
            '<h3><span>07</span>版号与更新</h3>' +
            '<div class="notice-verline"><span>当前版号</span><b>v' + APP.version + ' · ' + APP.name + '</b></div>' +
            '<div class="notice-verline"><span>构建</span><b>' + APP.build + '</b></div>' +
            '<div class="notice-verline"><span>本版更新</span><b data-nt-brief>' + H.esc(currentBrief()) + '</b></div>' +
            '<div class="notice-verline"><span>更新状态</span><b data-nt-state>尚未检查</b></div>' +
            '<ul class="notice-notes" data-nt-notes hidden></ul>' +
            '<button class="notice-histlink" type="button" data-nt-history>查看全部版本记录</button>' +
            '<div class="notice-acts">' +
              '<button class="notice-btn ghost" type="button" data-nt-check>检查更新</button>' +
              '<button class="notice-btn ghost" type="button" data-nt-force>强制拉取</button>' +
              '<button class="notice-btn solid" type="button" data-nt-apply hidden>立即更新</button>' +
            '</div>' +
            '<p class="notice-hint">网络不稳、或页面看着还像旧的：点「强制拉取」，忽略缓存重新下载最新版。</p>' +
          '</section>' +
        '</div>' +
        '<div class="notice-cue" data-nt-cue aria-hidden="true">' +
          '<svg viewBox="0 0 24 24"><path d="M6 10l6 6 6-6"/></svg>' +
        '</div>' +
        '<footer class="notice-foot">' +
          '<p class="notice-locktip" data-nt-locktip hidden>请下滑阅读全文，读完即可关闭</p>' +
          '<button class="notice-enter" type="button" data-nt-enter>开始内测</button>' +
        '</footer>' +
      '</article>';
  }

  function ensureLayer() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'notice-layer';
    layer.id = 'notice-layer';
    layer.hidden = true;
    layer.innerHTML = noticeHtml();
    document.getElementById('home').appendChild(layer);

    stateEl = layer.querySelector('[data-nt-state]');
    notesEl = layer.querySelector('[data-nt-notes]');
    applyBtn = layer.querySelector('[data-nt-apply]');
    checkBtn = layer.querySelector('[data-nt-check]');
    forceBtn = layer.querySelector('[data-nt-force]');
    bodyEl = layer.querySelector('.notice-body');
    cueEl = layer.querySelector('[data-nt-cue]');
    if (bodyEl) bodyEl.addEventListener('scroll', paintCue, { passive: true });
    window.addEventListener('resize', paintCue);

    layer.addEventListener('click', function (e) {
      if (e.target === layer) { closeNotice(); return; }
      if (e.target.closest('[data-nt-close]') || e.target.closest('[data-nt-enter]')) { closeNotice(); return; }
      if (e.target.closest('[data-nt-history]')) { openHistory(); return; }
      if (e.target.closest('[data-nt-check]')) { check(false); return; }
      if (e.target.closest('[data-nt-force]')) { forcePull(); return; }
      if (e.target.closest('[data-nt-apply]')) { applyUpdate(); return; }
    });

    paintNotes([], false);
    paintUpdateState();
  }

  /* 远程拉到的「新版本内容」只在确实发现新版时才列出来；
     当前这一版的更新在上面「本次更新」里，本地直接可见 */
  function paintNotes(list, show) {
    if (!notesEl) return;
    const arr = (show && list && list.length) ? list : [];
    notesEl.hidden = !arr.length;
    notesEl.innerHTML = arr.map(function (n) {
      return '<li>' + H.esc(n) + '</li>';
    }).join('');
    requestAnimationFrame(paintCue);
  }

  function paintUpdateState() {
    /* 公告还没生成时也要能刷新顶栏胶囊（开屏自动检查走的就是这条路） */
    paintPill();
    if (!stateEl) return;
    let text = '尚未检查';
    if (updating) text = '正在更新…';
    else if (checking) text = '正在拉取…';
    else if (hasUpdate && latest) text = '发现新版本 v' + latest.version;
    else if (checked) text = '已是最新版本';
    stateEl.textContent = text;
    stateEl.classList.toggle('hot', !!hasUpdate);
    if (applyBtn) {
      applyBtn.hidden = !hasUpdate;
      applyBtn.disabled = updating;
      applyBtn.textContent = updating ? '更新中…' : '立即更新';
    }
    if (checkBtn) {
      checkBtn.disabled = checking || updating;
      checkBtn.textContent = checking ? '拉取中…' : '检查更新';
    }
    paintForce();
  }

  function markSeen() {
    beta.seenVersion = APP.version;
    beta.seenAt = Date.now();
    saveBeta();
  }

  function openNotice() {
    ensureLayer();
    layer.hidden = false;
    /* 全站第一次弹公告：锁住关闭，读到底才放行 */
    needRead = !beta.seenAt;
    readDone = false;
    /* 每次打开都从顶部开始 */
    if (bodyEl) bodyEl.scrollTop = 0;
    paintUpdateState();
    paintLock();
    paintNotes(latest && hasUpdate ? latest.notes : [], !!(latest && hasUpdate));
    requestAnimationFrame(paintCue);
    if (!checked && !checking) check(false);
    /* 有新版本时把公告直接翻到「版号与更新」，提醒和更新按钮都在眼前。
       首次读这版不代滚：强制阅读本来就会把人带到最底部的更新区。 */
    if (hasUpdate && !needRead) {
      const body = layer.querySelector('.notice-body');
      if (body) requestAnimationFrame(function () { body.scrollTop = body.scrollHeight; });
    }
  }

  function closeNotice() {
    if (!layer || layer.hidden) return;
    /* 强制阅读：没读完就关不掉，提示行抖一下指路 */
    if (needRead && !readDone) {
      const tip = layer.querySelector('[data-nt-locktip]');
      if (tip) {
        tip.classList.remove('nudge');
        void tip.offsetWidth;
        tip.classList.add('nudge');
      }
      return;
    }
    layer.hidden = true;
    markSeen();
  }

  /* ---------------- 全部版本记录（按天分组，同天多版收在同一天下面） ---------------- */
  let histLayer = null;

  function allHistoryEntries() {
    const out = CHANGELOG.map(function (e) {
      return { v: e.v, d: e.d || '', name: e.name || '', items: (e.items || []).slice() };
    });
    function add(e) {
      if (!e || !e.v) return;
      const v = String(e.v);
      if (out.some(function (x) { return x.v === v; })) return;
      const items = Array.isArray(e.items) ? e.items : (Array.isArray(e.notes) ? e.notes : []);
      if (!items.length) return;
      out.push({ v: v, d: e.d || e.date || '', name: e.name || '', items: items.slice() });
    }
    if (latest) {
      if (Array.isArray(latest.history)) latest.history.forEach(add);
      if (latest.version && Array.isArray(latest.notes) && latest.notes.length) {
        add({ v: latest.version, d: latest.date || '', name: latest.release || '', items: latest.notes });
      }
    }
    out.sort(function (a, b) {
      const da = a.d || '', db = b.d || '';
      if (da !== db) return da < db ? 1 : -1;
      const A = verParts(a.v), B = verParts(b.v);
      for (let i = 0; i < 3; i++) {
        if ((A[i] || 0) !== (B[i] || 0)) return (B[i] || 0) - (A[i] || 0);
      }
      return 0;
    });
    return out;
  }

  function historyDays(list) {
    const days = [], by = {};
    list.forEach(function (e) {
      const d = e.d || '未注日期';
      if (!by[d]) {
        by[d] = { d: d, key: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '0000-00-00', list: [] };
        days.push(by[d]);
      }
      by[d].list.push(e);
    });
    days.sort(function (a, b) { return a.key < b.key ? 1 : a.key > b.key ? -1 : 0; });
    return days;
  }

  function historyHtml(days) {
    const CV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></svg>';
    const PREVIEW = 3;
    const log = days.map(function (day, di) {
      const open = di === 0;
      const n = day.list.length;
      let nItem = 0;
      day.list.forEach(function (e) { nItem += (e.items || []).length; });
      const cntParts = [];
      if (n > 1) cntParts.push(n + ' 版');
      if (nItem) cntParts.push(nItem + ' 处');
      const entries = day.list.map(function (e, ei) {
        return '<div class="nh-entry' + (ei >= PREVIEW ? ' nh-x' : '') + '">' +
          '<div class="nh-v">v' + H.esc(e.v) +
            (e.name ? '<b class="nh-name">' + H.esc(e.name) + '</b>' : '') + '</div>' +
          '<ul class="nh-items">' +
            (e.items || []).map(function (t) { return '<li>' + H.esc(t) + '</li>'; }).join('') +
          '</ul></div>';
      }).join('');
      return '<section class="nh-day ' + (open ? 'is-open' : 'is-closed') + '" data-nh-day="' + di + '">' +
        '<button class="nh-day-hd" type="button" data-nh-toggle="' + di + '"' +
          ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="nhDay' + di + '">' +
          '<time>' + H.esc(day.d) + '</time>' +
          (cntParts.length ? '<span class="nh-day-n">' + cntParts.join(' · ') + '</span>' : '') +
          '<span class="nh-day-cv" aria-hidden="true">' + CV + '</span>' +
        '</button>' +
        '<div class="nh-day-bd" id="nhDay' + di + '">' + entries +
          (n > PREVIEW ? '<button class="nh-more" type="button" data-nh-more="' + di + '">展开这天的 ' + n + ' 版</button>' : '') +
        '</div></section>';
    }).join('');
    const cur = CURRENT_ENTRY || { name: '' };
    return '<article class="nh-card" role="dialog" aria-modal="true" aria-labelledby="nh-title">' +
      '<button class="notice-x" type="button" data-nh-close aria-label="关闭版本更新">' +
        '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button>' +
      '<header class="nh-head">' +
        '<span class="nh-kicker">YANIO · 版本更新</span>' +
        '<h2 class="nh-title" id="nh-title"><b>v' + H.esc(APP.version) + '</b>' +
          '<span class="nh-tag">' + H.esc(APP.name) + '</span></h2>' +
        (cur.name ? '<p class="nh-rel">' + H.esc(cur.name) + '</p>' : '') +
        '<p class="nh-meta">构建日期 ' + H.esc(APP.date) + ' · 构建 ' + H.esc(APP.build) + '</p>' +
      '</header>' +
      '<div class="nh-loghd"><h4>更新记录</h4>' +
        '<button class="nh-all" type="button" data-nh-all="1">展开全部</button></div>' +
      '<div class="nh-body">' + (log || '<p class="nh-empty">还没有更新记录。</p>') + '</div>' +
    '</article>';
  }

  function historyShownAll() {
    if (!histLayer) return false;
    const secs = histLayer.querySelectorAll('.nh-day');
    if (!secs.length) return false;
    let all = true;
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      const open = !s.classList.contains('is-closed');
      const full = s.classList.contains('is-full');
      const tail = !!s.querySelector('.nh-x');
      if (!(open && (!tail || full))) { all = false; break; }
    }
    return all;
  }

  function syncHistory() {
    if (!histLayer) return;
    const secs = histLayer.querySelectorAll('.nh-day');
    const allBtn = histLayer.querySelector('[data-nh-all]');
    if (allBtn) allBtn.textContent = historyShownAll() ? '收起全部' : '展开全部';
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      const hd = s.querySelector('[data-nh-toggle]');
      const more = s.querySelector('[data-nh-more]');
      const open = !s.classList.contains('is-closed');
      const full = s.classList.contains('is-full');
      if (hd) hd.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (more) {
        const n = s.querySelectorAll('.nh-entry').length;
        more.textContent = full
          ? '收起，只看最近 ' + Math.min(n, 3) + ' 版'
          : '展开这天的 ' + n + ' 版';
      }
    }
  }

  function setHistoryDay(sec, open, full) {
    sec.classList.toggle('is-closed', !open);
    sec.classList.toggle('is-open', open);
    sec.classList.toggle('is-full', full);
  }

  function ensureHistoryLayer() {
    if (histLayer) return;
    histLayer = document.createElement('div');
    histLayer.className = 'nh-layer';
    histLayer.id = 'notice-history-layer';
    histLayer.hidden = true;
    document.getElementById('home').appendChild(histLayer);
    histLayer.addEventListener('click', function (e) {
      if (e.target === histLayer) { closeHistory(); return; }
      if (e.target.closest('[data-nh-close]')) { closeHistory(); return; }
      const secs = histLayer.querySelectorAll('.nh-day');
      if (e.target.closest('[data-nh-all]')) {
        const collapse = historyShownAll();
        for (let i = 0; i < secs.length; i++) setHistoryDay(secs[i], !collapse, !collapse);
        syncHistory();
        return;
      }
      const more = e.target.closest('[data-nh-more]');
      if (more) {
        const s = more.closest('.nh-day');
        if (s) setHistoryDay(s, true, !s.classList.contains('is-full'));
        syncHistory();
        return;
      }
      const hd = e.target.closest('[data-nh-toggle]');
      if (hd) {
        const s = hd.closest('.nh-day');
        if (s) setHistoryDay(s, s.classList.contains('is-closed'), s.classList.contains('is-full'));
        syncHistory();
      }
    });
  }

  function renderHistory() {
    ensureHistoryLayer();
    histLayer.innerHTML = historyHtml(historyDays(allHistoryEntries()));
    syncHistory();
  }

  function openHistory() {
    renderHistory();
    histLayer.hidden = false;
    const body = histLayer.querySelector('.nh-body');
    if (body) body.scrollTop = 0;
  }

  function closeHistory() {
    if (histLayer) histLayer.hidden = true;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (histLayer && !histLayer.hidden) { closeHistory(); return; }
    if (layer && !layer.hidden) closeNotice();
  });

  /* ---------------- 检查更新 / 拉取 ---------------- */
  /* 弱网取版号：带超时的 fetch + 少量重试。cache:'no-store' 加随机参数，
     中间代理 / 手机浏览器的缓存都绕开；超时靠 AbortController，别让一次卡死拖十秒。 */
  function fetchVersion(timeoutMs, tries) {
    return new Promise(function (resolve, reject) {
      let n = 0;
      function once() {
        n++;
        let ctl = null, timer = 0;
        try { ctl = new AbortController(); } catch (e) { ctl = null; }
        const opts = { cache: 'no-store' };
        if (ctl) {
          opts.signal = ctl.signal;
          timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs);
        }
        fetch(VERSION_URL + '?t=' + Date.now() + '&r=' + Math.random().toString(36).slice(2), opts)
          .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
          })
          .then(function (data) {
            clearTimeout(timer);
            if (!data || !data.version) throw new Error('bad manifest');
            resolve(data);
          })
          .catch(function (err) {
            clearTimeout(timer);
            if (n < tries) setTimeout(once, 650);
            else reject(err);
          });
      }
      once();
    });
  }

  function check(manual) {
    if (checking) return;
    checking = true;
    lastCheckAt = Date.now();
    paintUpdateState();

    function fail() {
      checking = false;
      checked = false;
      paintUpdateState();
      if (manual) H.toast('网络不稳，没拉到版号；可点「强制拉取」绕过缓存');
    }

    if (location.protocol === 'file:') { fail(); return; }
    if (typeof fetch !== 'function') { fail(); return; }

    /* 手动点「检查更新」别让人干等：一次 4.5 秒超时、不重试，失败就引导去强制拉取；
       开屏 / 轮询的自动检查用两次重试，弱网多给点机会但不吵人 */
    fetchVersion(manual ? 4500 : 6000, manual ? 1 : 2)
      .then(function (data) {
        latest = data;
        hasUpdate = isNewer(data.version, APP.version);
        checking = false;
        checked = true;
        paintUpdateState();
        if (histLayer && !histLayer.hidden) renderHistory();
        if (hasUpdate) {
          paintNotes(data.notes || [], true);
          if (manual) {
            H.toast('发现新版本 v' + data.version + '，可以立即更新');
          } else {
            /* 开屏自动检查到新版：每个构建只提醒一次，别每次刷新都弹 */
            const flag = 'yanio.beta.remind.' + (data.build || data.version);
            let seen = false;
            try { seen = !!sessionStorage.getItem(flag); } catch (e) {}
            if (!seen) {
              try { sessionStorage.setItem(flag, '1'); } catch (e) {}
              H.toast('发现新版本 v' + data.version + '，点左上角「新版」');
            }
          }
        } else {
          paintNotes([], false);
          if (manual) H.toast('已是最新版本 v' + APP.version);
        }
      })
      .catch(fail);
  }

  /* ---------------- 更新进度框（和言字卡同一套：检查 → 逐件下载 → 重开/再试） ---------------- */
  let upgpEl = null, upgpTimer = 0, upgpRetry = null, upgpMuted = false;

  function upgpEnsure() {
    if (upgpEl && document.body && document.body.contains(upgpEl)) return upgpEl;
    if (!document.body) return null;
    const d = document.createElement('div');
    d.id = 'updProg'; d.className = 'upgp'; d.hidden = true;
    d.setAttribute('role', 'group');
    d.innerHTML = '<div class="upgp-hd"><span class="upgp-t" role="status" aria-live="polite">正在更新</span>' +
      '<span class="upgp-v"></span><button type="button" class="upgp-x" aria-label="收起">×</button></div>' +
      '<div class="upgp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="upgp-fill"></i></div>' +
      '<div class="upgp-ft"><span class="upgp-s"></span><button type="button" class="upgp-retry" hidden>再试一次</button></div>';
    d.querySelector('.upgp-x').addEventListener('click', function () {
      upgpMuted = true;
      upgpHide(0);
    });
    d.querySelector('.upgp-retry').addEventListener('click', function () {
      const f = upgpRetry;
      if (typeof f === 'function') { try { f(); } catch (e) {} }
    });
    document.body.appendChild(d);
    upgpEl = d;
    return d;
  }

  function upgpPaint(st, o) {
    o = o || {};
    const d = upgpEnsure();
    if (!d) return null;
    if (upgpTimer) { clearTimeout(upgpTimer); upgpTimer = 0; }
    if (o.hide || (upgpMuted && st !== 'fail')) { d.hidden = true; return d; }
    d.hidden = false;
    d.dataset.st = st;
    const q = function (s) { return d.querySelector(s); };
    q('.upgp-t').textContent = o.title || '正在更新';
    q('.upgp-v').textContent = o.ver || '';
    q('.upgp-s').textContent = o.sub || '';
    const fill = q('.upgp-fill'), bar = q('.upgp-bar');
    if (st === 'dl' || st === 'done' || st === 'same') {
      const pct = Math.max(0, Math.min(100, Math.round(o.pct || 0)));
      fill.style.width = pct + '%';
      if (bar) {
        bar.setAttribute('aria-valuenow', String(pct));
        bar.setAttribute('aria-valuetext', o.sub || (pct + '%'));
      }
    } else {
      fill.style.width = '';
      if (bar) {
        bar.setAttribute('aria-valuenow', '0');
        bar.setAttribute('aria-valuetext', o.sub || '正在检查');
      }
    }
    const rt = q('.upgp-retry');
    upgpRetry = (typeof o.retry === 'function') ? o.retry : null;
    rt.hidden = !upgpRetry;
    rt.textContent = o.retryLabel || '再试一次';
    if (o.autoHide > 0) upgpTimer = setTimeout(function () { upgpHide(0); }, o.autoHide);
    return d;
  }

  function upgpHide(ms) {
    if (upgpTimer) { clearTimeout(upgpTimer); upgpTimer = 0; }
    const go = function () { if (upgpEl) upgpEl.hidden = true; };
    if (ms > 0) upgpTimer = setTimeout(go, ms);
    else go();
  }

  function upgpVersion() {
    return 'v' + ((latest && latest.version) || APP.version);
  }

  function upgpProg(done, total, okN) {
    const pct = total > 0 ? Math.min(99, Math.round(done / total * 100)) : 0;
    upgpPaint('dl', {
      title: '正在更新', ver: upgpVersion(), pct: pct,
      sub: '已到 ' + done + '/' + total + ' 件（' + pct + '%）· 别退出，拉完自己会重开'
    });
  }

  function upgpFail(sub, retry) {
    upgpPaint('fail', { title: '没更新成功', ver: upgpVersion(), sub: sub, retry: retry });
  }

  function upgpDone(targetUrl) {
    upgpPaint('done', { title: '更新完成', ver: upgpVersion(), pct: 100, sub: '正在重开…' });
    upgpTimer = setTimeout(function () {
      if (!upgpEl || upgpEl.hidden) return;
      upgpPaint('done', {
        title: '更新完成', ver: upgpVersion(), pct: 100, sub: '没能自动重开 · 点这里',
        retry: function () { try { location.replace(targetUrl); } catch (e) {} },
        retryLabel: '重开'
      });
    }, 5000);
  }

  function fetchFresh(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      let done = false, ctl = null, timer = 0;
      try { ctl = new AbortController(); } catch (e) { ctl = null; }
      function fin(err, res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (err) reject(err); else resolve(res);
      }
      timer = setTimeout(function () {
        try { if (ctl) ctl.abort(); } catch (e) {}
        fin(new Error('timeout'));
      }, timeoutMs || 25000);
      try {
        const opts = { cache: 'reload', credentials: 'same-origin' };
        if (ctl) opts.signal = ctl.signal;
        fetch(url, opts).then(function (res) {
          if (!res || !res.ok) fin(new Error('HTTP'));
          else fin(null, res);
        }, function (err) { fin(err); });
      } catch (e) { fin(e); }
    });
  }

  function parseAssetRefs(html, baseUrl) {
    const out = [];
    if (!html) return out;
    let doc = null;
    try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) { doc = null; }
    if (!doc) return out;
    const nodes = doc.querySelectorAll('script[src], link[rel="stylesheet"][href]');
    for (let i = 0; i < nodes.length; i++) {
      const raw = nodes[i].getAttribute('src') || nodes[i].getAttribute('href') || '';
      if (!raw) continue;
      let abs = '';
      try { abs = new URL(raw, baseUrl).href; } catch (e) { continue; }
      if (abs.indexOf(location.origin + '/') !== 0) continue;
      if (/\/version\.json(\?|$)/.test(abs)) continue;
      out.push(abs);
    }
    return out;
  }

  async function cacheUpdateResponse(url, res) {
    if (!res || !res.ok) return;
    try {
      if (!window.caches || typeof caches.open !== 'function') return;
      const cache = await caches.open('yanio-offline-v2');
      await cache.put(url, res.clone());
    } catch (e) {}
  }

  /* 把新版整包拉进 HTTP 缓存（SW 在的话顺手进离线壳），逐件回报真实件数 */
  async function prefetchUpdate(targetUrl, rootRes, rootHtml, onProg) {
    const base = new URL('./', location.href).href;
    const newBuild = (rootHtml.match(/<meta\s+name="yanio-build"\s+content="([^"]+)"/i) || [])[1] ||
      (latest && latest.build) || '';
    const docs = [{ url: targetUrl, res: rootRes, html: rootHtml, ok: true }];
    const viewPaths = ['views/chat/index.html', 'views/phone/index.html'];
    const viewDocs = await Promise.all(viewPaths.map(async function (p) {
      let u = '';
      try {
        u = new URL(p + (newBuild ? '?v=' + encodeURIComponent(newBuild) : ''), base).href;
        const res = await fetchFresh(u, 25000);
        const html = await res.clone().text();
        return { url: u, res: res, html: html, ok: true };
      } catch (e) {
        return { url: u || p, res: null, html: '', ok: false };
      }
    }));
    const allDocs = docs.concat(viewDocs);
    const seen = new Set();
    const assets = [];
    allDocs.forEach(function (d) {
      parseAssetRefs(d.html, d.url).forEach(function (u) {
        if (seen.has(u)) return;
        seen.add(u);
        assets.push(u);
      });
    });
    const total = allDocs.length + assets.length;
    let done = allDocs.length;
    let okN = 0;
    let failed = 0;
    const failedNames = [];
    allDocs.forEach(function (d) {
      if (d.ok) okN++;
      else failed++;
    });
    /* 文档本身也落一份，重开后导航和两个内部视图都有新版兜底 */
    const shellKey = new URL('./', location.href).href;
    for (let i = 0; i < allDocs.length; i++) {
      const d = allDocs[i];
      if (!d.res) continue;
      if (i === 0) {
        await cacheUpdateResponse(shellKey, d.res);
        await cacheUpdateResponse(d.url, d.res);
      } else {
        await cacheUpdateResponse(d.url, d.res);
      }
    }
    if (onProg) onProg(done, total, okN);
    const deadline = Date.now() + 150000;
    let cursor = 0;
    const worker = async function () {
      while (cursor < assets.length) {
        const u = assets[cursor++];
        const left = deadline - Date.now();
        if (left <= 0) {
          failed++;
          if (failedNames.length < 5) failedNames.push(u.replace(location.origin + '/', ''));
          done++;
          if (onProg) onProg(done, total, okN);
          continue;
        }
        try {
          const res = await fetchFresh(u, Math.min(25000, left));
          await cacheUpdateResponse(u, res);
          okN++;
        } catch (e) {
          failed++;
          if (failedNames.length < 5) failedNames.push(u.replace(location.origin + '/', ''));
        }
        done++;
        if (onProg) onProg(done, total, okN);
      }
    };
    const workers = [];
    const n = Math.min(8, assets.length);
    for (let i = 0; i < n; i++) workers.push(worker());
    await Promise.all(workers);
    return { ok: failed === 0, done: done, total: total, okN: okN, failed: failed, failedNames: failedNames };
  }

  async function runUpdate(opts) {
    opts = opts || {};
    if (updating) return false;
    updating = true;
    upgpMuted = false;
    paintUpdateState();
    const build = opts.build || (latest && latest.build) || (latest && latest.version) || String(Date.now());
    const targetUrl = location.pathname + '?v=' + encodeURIComponent(build) + '&fresh=' + Date.now();
    const retry = function () { runUpdate(opts); };
    upgpPaint('check', { title: '正在更新', ver: upgpVersion(), sub: '正在检查新版本…' });
    if (location.protocol === 'file:' || typeof fetch !== 'function') {
      updating = false;
      paintUpdateState();
      upgpFail('这个环境没法在线更新 · 点「再试」或手动刷新', retry);
      return false;
    }
    try {
      const rootRes = await fetchFresh(targetUrl, 25000);
      const rootHtml = await rootRes.clone().text();
      upgpPaint('dl', { title: '正在更新', ver: upgpVersion(), pct: 0, sub: '准备开始下载…' });
      const r = await prefetchUpdate(targetUrl, rootRes, rootHtml, upgpProg);
      if (!r.ok) {
        updating = false;
        paintUpdateState();
        const names = r.failedNames.length ? ' · 卡在 ' + r.failedNames.slice(0, 2).join('、') : '';
        upgpFail('新版没下完（已下载 ' + r.okN + '/' + r.total + ' 件）' + names +
          ' · 换个网络再点「再试一次」', retry);
        return false;
      }
      try { sessionStorage.setItem('yanio.beta.pull', String(build)); } catch (e) {}
      upgpDone(targetUrl);
      setTimeout(function () { location.replace(targetUrl); }, 260);
      /* 极少数环境会拦下 reload：3.5 秒后把按钮与状态放回来，别把入口锁死 */
      setTimeout(function () { updating = false; paintUpdateState(); }, 3500);
      return true;
    } catch (e) {
      updating = false;
      paintUpdateState();
      upgpFail('问不到新版本 · 连上网后点「再试一次」', retry);
      return false;
    }
  }

  /* 强制拉取：弱网 / 页面像是旧的时的最后手段。
     不等版号一定拿到 —— version.json 拉不到也照跳，用时间戳参数绕开缓存重下整页。 */
  let forcing = false;
  function paintForce() {
    if (forceBtn) {
      forceBtn.disabled = forcing || updating;
      forceBtn.textContent = (forcing || updating) ? '正在拉取…' : '强制拉取';
    }
    if (checkBtn) checkBtn.disabled = checking || forcing || updating;
  }
  function forcePull() {
    if (forcing || updating) return;
    forcing = true;
    paintForce();
    const done = function () {
      forcing = false;
      paintForce();
    };
    runUpdate({ build: (latest && latest.build) || '', force: true }).then(function (ok) {
      if (!ok) done();
    }, done);
  }

  function applyUpdate() {
    runUpdate({ build: (latest && latest.build) || '' });
  }

  /* 使用中也会自动盯新版：页面一直开着不刷新的人也要能收到提醒。
     每 60 秒查一次 version.json；切回标签页且距上次检查超过 30 秒也补查一次。
     「发现新版本」toast 按构建记账每会话只弹一次，胶囊会一直亮着「新版」。 */
  const POLL_MS = 60000;
  let lastCheckAt = 0;
  setInterval(function () {
    if (beta.unlocked) check(false);
  }, POLL_MS);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (!beta.unlocked) return;
    if (Date.now() - lastCheckAt < 30000) return;
    check(false);
  });

  /* ---------------- 内测口令门 ---------------- */
  const gate = $('#beta-gate');
  const pass = $('#beta-pass');
  const err = $('#beta-err');
  const go = $('#beta-go');
  let busy = false;

  function hideGate(animate) {
    if (!gate) return;
    if (!animate) { gate.hidden = true; return; }
    gate.classList.add('gone');
    setTimeout(function () { gate.hidden = true; gate.classList.remove('gone'); }, 340);
  }

  function tryUnlock() {
    if (busy) return;
    const v = String((pass && pass.value) || '').replace(/\s+/g, '');
    if (v !== CODENAME) {
      if (err) err.textContent = v ? '口令不对，再试一次。' : '请输入内测口令。';
      const card = gate && gate.querySelector('.beta-card');
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
      if (pass) { pass.focus(); pass.select(); }
      return;
    }
    busy = true;
    if (go) go.disabled = true;
    if (err) err.textContent = '';
    beta.unlocked = true;
    beta.at = Date.now();
    saveBeta();
    hideGate(true);
    H.toast('欢迎进入内测');
    /* 2026-12-14：不再用开屏层重新挡人（那要等两个内部视图 69 个文件下完，
       慢网 / iOS 上等于「输完密码还是白屏」）。开屏层入口处的 hold 已是空实现，
       这里只把内部视图交给后台预热。 */
    try { if (window.YanioBoot && typeof window.YanioBoot.hold === 'function') window.YanioBoot.hold(); } catch (e) {}
    try { if (window.YanioShell && typeof window.YanioShell.warm === 'function') window.YanioShell.warm(); } catch (e) {}
    setTimeout(function () {
      busy = false;
      if (go) go.disabled = false;
      openNotice();
    }, 380);
  }

  if (gate) {
    if (beta.unlocked) {
      hideGate(false);
    } else {
      gate.hidden = false;
      setTimeout(function () { if (pass) pass.focus(); }, 320);
    }
    if (go) go.addEventListener('click', tryUnlock);
    if (pass) {
      pass.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); tryUnlock(); }
      });
      pass.addEventListener('input', function () { if (err) err.textContent = ''; });
    }
  }

  /* ---------------- 启动 ---------------- */
  /* 已解锁的老用户开屏也立即查一次版号，别等 60 秒轮询 */
  if (beta.unlocked) check(false);
  if (pill) {
    pill.addEventListener('click', function () {
      openNotice();
    });
  }
  paintPill();

  if (beta.unlocked) {
    /* 每次打开页面都把公告铺在桌面上（对齐序字卡）；openNotice 内部会顺带检查更新 */
    setTimeout(openNotice, 420);
  }

  /* 上一次点了「强制拉取 / 立即更新」：回到页面后报一声拉到了哪个构建，
     让人知道这次重下的不是旧缓存 */
  try {
    const pulled = sessionStorage.getItem('yanio.beta.pull');
    if (pulled !== null) {
      sessionStorage.removeItem('yanio.beta.pull');
      setTimeout(function () { H.toast('已更新 · 当前构建 ' + APP.build); }, 1400);
    }
  } catch (e) {}

  window.YanioBeta = {
    version: APP.version,
    build: APP.build,
    code: CODENAME,
    get latest() { return latest; },
    check: check,
    open: openNotice
  };
})();
