/* yanio · 桌面：内测公告 / 内测口令 / 版号更新
   公告参考序字卡：一张纸白公告卡铺在桌面上，关掉后顶栏留「公告」小胶囊。
   版号与更新读同源 version.json（不发第三方请求）；没有服务时静默降级。 */
(function () {
  "use strict";
  const H = window.Home;
  const $ = H.$;

  /* 发版时同时改这里和根目录 version.json 的 version / build / date */
  const APP = { version: '0.1.6', build: '20261214x', date: '2026-12-14', name: '初雪内测' };
  const BETA_KEY = 'yanio.beta.v1';
  const CODENAME = '56764398';
  const VERSION_URL = 'version.json';

  /* 开屏公告第一栏「本次更新」：和 version.json 的 notes 同一份口径，
     直接写死在本地，离线 / 弱网也能看见这次改了什么（远程版号只用来发现更新）。 */
  const UPDATE_ITEMS = [
    '我的默认昵称统一为「用户」：旧版写死的「序」不再出现，旧存档读取时自动归位，换设备也不会再出现有的机型显示「用户」、有的显示「序」',
    '查手机 → 通话不再凭空生出通话记录（旧版首次会造 7 条、每天再随机补一条），旧设备上的假记录会一次性清空',
    '最近通话可以删了：右上角「编辑」逐条删除，底部「清空全部记录」一次清完',
    '没接通就挂断的取消通话不再记一条「已拨 0:00」；通话记录详情按 Esc 也能关掉',
    '设置 → 形象：头像库改存小图，开关点一次就生效；聊天页在后台时不再覆盖桌面刚换的头像，触屏开关命中区加大'
  ];

  const DEFAULT_NOTES = [
    '1214 开始内测：动态仿黑 X、短信仿 iMessage',
    '桌面 / 聊天 / 查手机三套视图已经打通',
    '内测口令由作者私发，请勿外传'
  ];

  let beta = readBeta();
  let latest = null;
  let hasUpdate = false;
  let checking = false;
  let checked = false;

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
              '<ul class="notice-uplist">' + UPDATE_ITEMS.map(function (t) { return '<li>' + H.esc(t) + '</li>'; }).join('') + '</ul>' +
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
            '<div class="notice-verline"><span>更新状态</span><b data-nt-state>尚未检查</b></div>' +
            '<ul class="notice-notes" data-nt-notes hidden></ul>' +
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
    if (checking) text = '正在拉取…';
    else if (hasUpdate && latest) text = '发现新版本 v' + latest.version;
    else if (checked) text = '已是最新版本';
    stateEl.textContent = text;
    stateEl.classList.toggle('hot', !!hasUpdate);
    if (applyBtn) applyBtn.hidden = !hasUpdate;
    if (checkBtn) {
      checkBtn.disabled = checking;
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

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && layer && !layer.hidden) closeNotice();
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

  /* 强制拉取：弱网 / 页面像是旧的时的最后手段。
     不等版号一定拿到 —— version.json 拉不到也照跳，用时间戳参数绕开缓存重下整页。 */
  let forcing = false;
  function paintForce() {
    if (forceBtn) {
      forceBtn.disabled = forcing;
      forceBtn.textContent = forcing ? '正在拉取…' : '强制拉取';
    }
    if (checkBtn) checkBtn.disabled = checking || forcing;
  }
  function forcePull() {
    if (forcing) return;
    forcing = true;
    paintForce();
    H.toast('正在强制拉取最新版…');
    let fired = false;
    function go(build) {
      if (fired) return;
      fired = true;
      const url = location.pathname + '?v=' + encodeURIComponent(build || 'force') +
        '&fresh=' + Date.now();
      try { sessionStorage.setItem('yanio.beta.pull', String(build || '')); } catch (e) {}
      location.replace(url);
    }
    /* 弱网兜底：4 秒内不管版号拿没拿到都跳，别把人卡在「正在拉取」 */
    const bail = setTimeout(function () { go(''); }, 4000);
    /* 万一跳转被拦下（离线整页白屏前），12 秒后把按钮放回来，别把入口锁死 */
    setTimeout(function () { forcing = false; paintForce(); }, 12000);
    if (location.protocol === 'file:' || typeof fetch !== 'function') {
      clearTimeout(bail);
      go('');
      return;
    }
    fetchVersion(3500, 1).then(function (data) {
      clearTimeout(bail);
      latest = data;
      hasUpdate = isNewer(data.version, APP.version);
      go(data.build || data.version);
    }).catch(function () {
      clearTimeout(bail);
      go('');
    });
  }

  function applyUpdate() {
    const build = (latest && latest.build) || String(Date.now());
    /* 带时间戳：同一构建号重复拉也不会吃 HTTP 缓存（?fresh= 与开屏层的强刷口径一致） */
    const url = location.pathname + '?v=' + encodeURIComponent(build) + '&fresh=' + Date.now();
    try { sessionStorage.setItem('yanio.beta.pull', String(build)); } catch (e) {}
    H.toast('正在拉取 v' + ((latest && latest.version) || '') + '…');
    setTimeout(function () { location.replace(url); }, 220);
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
