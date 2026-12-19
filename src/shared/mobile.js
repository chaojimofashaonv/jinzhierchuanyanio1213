/* ============================================================
   真机适配 · 可视区 / 软键盘
   参考 序字卡 js/viewport.js（同一套口径，裁掉 APK 原生键盘与全屏专用分支）
   ------------------------------------------------------------
   病根：`.app` / `.home` 的 100dvh 只认浏览器 UI，不认软键盘。
   不少浏览器 / WebView 弹键盘时不缩布局视口、只缩 visualViewport，
   于是底部输入栏照旧锚在物理屏底，被键盘整个盖住。

   口径：
     · 网页侧只写一个变量 --kb，三套视图的壳高全部吃它；
       别在各页另写 env(safe-area-inset-bottom) 补丁，那会叠出两种高度。
     · 真值＝当前 100dvh 与可视区下缘的差：
         dynamicViewportHeight - (visualViewport.height + visualViewport.offsetTop)
       有些内核的 100dvh 自己就跟键盘缩了，再拿 innerHeight 去减会重复扣一次。
     · 只在有输入焦点时补偿：没弹键盘一律 0，浏览器工具栏的几像素不算键盘。
     · 转屏（宽度一起变）不读成键盘。
     · 没有 visualViewport 的老浏览器整段空转，页面和从前一样。
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var vv = window.visualViewport || null;
  var kb = 0, last = -1, queued = false;
  var vvTop = 0, lastTop = -1;
  var layoutCache = 0;
  var lastViewH = 0;
  /* 键盘是否真的占着屏幕：写 html.kb-open，底部页签据此收起，别再顶在键盘上方 */
  var kbOpen = false, restViewH = 0, lastVvW = 0;
  /* 聊天 / 查手机是 iframe：键盘高度只有顶层量得到，由顶层广播进来 */
  var parentKb = 0;
  var isFrame = false;
  try { isFrame = window.parent && window.parent !== window; } catch (e) { isFrame = true; }

  /* ---------- 安全区（刘海 / 底部横条） ----------
     iOS 独立窗口里 iframe 内的 env(safe-area-inset-*) 经常是 0，
     聊天 / 查手机的顶栏、输入栏就会钻进刘海或底部横条。
     顶层用探针读出真实 env 并广播进 iframe；同时统一写成 --safe-* 变量，
     样式里一律走 var(--safe-*, env(...))，老浏览器不支持 env 时也能拿到 0。 */
  var safeState = { t: -1, r: -1, b: -1, l: -1 };
  var safeParent = null;
  var safeLastMsg = '';
  function readEnvSafe() {
    var p = document.createElement('div');
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;z-index:-1;' +
      'padding-top:env(safe-area-inset-top,0px);padding-right:env(safe-area-inset-right,0px);' +
      'padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px)';
    (document.body || root).appendChild(p);
    var cs = null;
    try { cs = getComputedStyle(p); } catch (e) {}
    var out = { t: 0, r: 0, b: 0, l: 0 };
    if (cs) {
      out.t = parseFloat(cs.paddingTop) || 0;
      out.r = parseFloat(cs.paddingRight) || 0;
      out.b = parseFloat(cs.paddingBottom) || 0;
      out.l = parseFloat(cs.paddingLeft) || 0;
    }
    if (p.parentNode) p.parentNode.removeChild(p);
    return out;
  }
  function refreshSafe() {
    var local = readEnvSafe();
    var t = local.t, r = local.r, b = local.b, l = local.l;
    if (safeParent) {
      /* 取较大值：iframe 自己能拿到 env 就不叠加，拿不到就吃父页面量到的 */
      t = Math.max(t, safeParent.t);
      r = Math.max(r, safeParent.r);
      b = Math.max(b, safeParent.b);
      l = Math.max(l, safeParent.l);
    }
    t = Math.round(t); r = Math.round(r); b = Math.round(b); l = Math.round(l);
    if (t === safeState.t && r === safeState.r && b === safeState.b && l === safeState.l) return;
    safeState = { t: t, r: r, b: b, l: l };
    root.style.setProperty('--safe-t', t + 'px');
    root.style.setProperty('--safe-r', r + 'px');
    root.style.setProperty('--safe-b', b + 'px');
    root.style.setProperty('--safe-l', l + 'px');
    /* 安全区继续往本页的子 iframe 传：查手机里还嵌着一层聊天页，
       以前这里只顶层广播，嵌套聊天页拿不到刘海安全区 */
    broadcastSafe();
  }
  function extractSafe(target) {
    if (!target) return;
    try {
      target.postMessage({ type: 'yanio:safe', t: safeState.t, r: safeState.r, b: safeState.b, l: safeState.l }, '*');
    } catch (e) {}
  }
  function broadcastSafe(force) {
    var key = [safeState.t, safeState.r, safeState.b, safeState.l].join(',');
    if (!force && key === safeLastMsg) return;
    safeLastMsg = key;
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      try {
        frames[i].contentWindow.postMessage({
          type: 'yanio:safe', t: safeState.t, r: safeState.r, b: safeState.b, l: safeState.l
        }, '*');
      } catch (e) {}
    }
  }
  function replySafe(target) {
    if (!target) return;
    refreshSafe();
    extractSafe(target);
  }

  /* ---------- 触屏标记 / 禁手势缩放 ---------- */
  var touch = false;
  try {
    touch = window.matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  } catch (e) {}
  if (touch) root.classList.add('touch');

  /* 主题色跟着夜间模式走（序字卡同款）：深色页面配浅色地址栏在手机上很突兀 */
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function syncTheme() {
    if (!themeMeta) return;
    var dark = root.classList.contains('night') || root.getAttribute('data-theme') === 'dark';
    var want = dark ? '#10110e' : '#f0f0f0';
    if (themeMeta.getAttribute('content') !== want) themeMeta.setAttribute('content', want);
  }
  try {
    new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  } catch (e) {}
  syncTheme();

  /* 整套 UI 按视口宽度画，放大一次就错位：手势缩放与双击缩放都关掉。
     输入框里的双击保留（选词要用）。 */
  if (touch) {
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('input,textarea,[contenteditable]')) return;
      e.preventDefault();
    }, true);
  }

  /* 量 100dvh 的探针：不直接信 innerHeight（见文件头口径） */
  var probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText =
    'position:fixed;left:0;top:0;width:1px;height:100vh;height:100dvh;visibility:hidden;pointer-events:none;z-index:-1';
  (document.body || root).appendChild(probe);

  function editable(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = el.tagName ? el.tagName.toLowerCase() : '';
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  function nearEditable(t) {
    if (!t || t.nodeType !== 1) return false;
    if (editable(t)) return true;
    try { return !!(t.closest && t.closest('label,input,textarea,select,[contenteditable]')); } catch (e) { return false; }
  }

  /* 焦点在 iframe 里时，顶层看到的 activeElement 就是 <iframe>：
     聊天 / 查手机是 iframe，键盘弹在里面，顶层也得照常补偿。 */
  function focusLike() {
    var a = document.activeElement;
    if (!a) return false;
    if (editable(a)) return true;
    var tag = a.tagName ? a.tagName.toLowerCase() : '';
    return tag === 'iframe' || tag === 'frame';
  }

  function dynamicHeight() {
    if (layoutCache > 0) return layoutCache;
    var h = probe.getBoundingClientRect().height;
    layoutCache = h > 0 ? h : (window.innerHeight || 0);
    return layoutCache;
  }

  function visibleBottom() {
    if (vv) return vv.height + (vv.offsetTop || 0);
    return window.innerHeight || 0;
  }

  /* 键盘开着时把正在输入的框滚进可见区：
     安卓边到边下键盘只缩 visualViewport，浏览器自带的「把焦点滚进视野」不触发，
     页面里自己滚的 .chat / .panel-body 会停在原位，光标那一行落在键盘后面。 */
  function ensureVisible(el) {
    el = el || document.activeElement;
    if (!editable(el)) return false;
    var bot = visibleBottom(), pad = 10;
    var r = el.getBoundingClientRect();
    if (r.bottom + pad <= bot && r.top >= -pad) return false;
    for (var n = el.parentElement; n && n !== root; n = n.parentElement) {
      var cs = null;
      try { cs = getComputedStyle(n); } catch (e) { cs = null; }
      if (!cs) continue;
      var oy = cs.overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if (n.scrollHeight <= n.clientHeight + 1) continue;
      var nr = n.getBoundingClientRect();
      var nBot = Math.min(nr.bottom, bot) - pad;
      var delta = 0;
      if (r.bottom > nBot) delta = r.bottom - nBot;
      else if (r.top < nr.top + pad) delta = r.top - (nr.top + pad);
      if (delta) n.scrollTop += Math.round(delta);
      return true;
    }
    return false;
  }

  /* ---------- 量键盘 ---------- */
  /* 键盘弹起时，原本贴着底的消息列表要继续贴底：
     底栏让出 --kb 之后列表可视区变矮，浏览器不会自动把 scrollTop 补到新的底部，
     最后几条会缩到输入栏后面。开键盘那一刻扫一遍「贴底的滚动区」，之后每一拍补底。 */
  var pinned = [];
  function nearBottomScrollables(tolerance) {
    var out = [];
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.scrollHeight <= el.clientHeight + 20) continue;
      var cs = null;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue;
      if (el.scrollHeight - el.scrollTop - el.clientHeight > tolerance) continue;
      out.push(el);
    }
    return out;
  }
  function collectPinned() {
    pinned = nearBottomScrollables(160);
  }
  function pinCollected() {
    for (var i = 0; i < pinned.length; i++) {
      var el = pinned[i];
      if (el && el.isConnected && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight;
    }
  }

  function measure() {
    if (!vv) return;
    var focused = focusLike();
    var px = 0;
    var layoutH = dynamicHeight();
    var inner = window.innerHeight || layoutH;
    var vh = Number(vv.height) || layoutH;
    var off = Number(vv.offsetTop) || 0;
    var viewH = Math.min(layoutH, vh + off);
    if (focused) {
      /* ① 可视区下缘到布局视口下缘的那一截（键盘盖住的）
         ② iOS 独立窗口：100dvh 不跟键盘缩、innerHeight 缩了，
            这时 ① 恒为 0，用 innerHeight 的差兜底（差得明显才认） */
      px = Math.round(layoutH - vh - off);
      var byInner = Math.round(layoutH - Math.min(layoutH, inner));
      if (byInner > 90) px = Math.max(px, byInner);
      if (!isFinite(px)) px = 0;
      /* 输入法候选条 / 工具栏也会计入差值；键盘最多占四分之三屏 */
      px = Math.max(0, Math.min(px, Math.round(layoutH * 0.75)));
    }
    /* iframe 自己的可视区不一定跟着键盘缩：顶层广播下来的值取大，
       谁量到都算，绝不叠两份。 */
    if (parentKb > px) px = parentKb;
    if (!isFinite(px)) px = 0;

    /* 键盘是否真的弹起来了（给 CSS 收起底部页签用）：
       resizes-visual 内核只缩可视区，--kb 大于 0；
       resizes-content 内核把布局视口一起缩了，--kb 恒为 0，但有输入焦点时
       可视高度会比「没弹键盘时」矮一大截（键盘本身至少一百多像素）。
       两种都认；收起键盘后高度回到基线就立刻把底部页签还给页面。 */
    var vw = Number(vv.width) || 0;
    if (vw && lastVvW && Math.abs(vw - lastVvW) > 1) restViewH = 0; /* 转屏 / 分屏：基线重来 */
    if (vw) lastVvW = vw;
    /* 只记「同一宽度下见过的最高可视高度」当基线：失焦时窗口被缩矮也不会把基线拉低 */
    if (!restViewH || viewH > restViewH) restViewH = viewH;
    var shrunkBy = focused ? Math.max(0, restViewH - viewH) : 0;
    var openNow = focused && (px > 0 || shrunkBy > 120);
    if (openNow !== kbOpen) {
      kbOpen = openNow;
      root.classList.toggle('kb-open', kbOpen);
    }

    /* 有的内核（interactive-widget=resizes-content）弹键盘时把布局视口也一起缩，
       上面算出的 --kb 永远是 0；但 .chat / .panel-body 的可视高度已经变矮，
       只靠「--kb 从 0 变正」那一条永远等不到，最后几条消息就被输入栏和键盘盖住。
       这里补一条「可视高度变矮」的触发：变矮后离底从 0 变成约 shrinkBy 的，就是原本贴底的列表，
       补回底部；如果这之前用户自己上翻过（多出来的距离超过 160），就不硬拽回来。 */
    var shrank = lastViewH > 0 && viewH < lastViewH - 1;
    if (shrank && focused) {
      var shrinkBy = lastViewH - viewH;
      /* 缩掉 shrinkBy 后，原本贴底的列表离底正好约 shrinkBy；多出来的才是用户自己上翻的 */
      var sticky = nearBottomScrollables(shrinkBy + 160);
      if (sticky.length) {
        pinned = sticky;
        pinCollected();
        requestAnimationFrame(pinCollected);
      }
    }
    lastViewH = viewH;

    /* iOS 弹键盘时常把可视区整体下滑（visualViewport.offsetTop > 0）：
       只按底部 --kb 让位时，面板顶部会被顶出可视区、或留出一条背景空隙。
       额外记一个 --vv-top＝可视区上移量，让全屏面板（短信 / 私信）对齐可视区。 */
    var top = focused ? Math.max(0, Math.round(off)) : 0;
    if (top > Math.round(layoutH * 0.5)) top = 0;
    if (!isFinite(top)) top = 0;

    var kbChanged = px !== last;
    var topChanged = top !== lastTop;
    if (!kbChanged && !topChanged) return;   /* 读数没变不惊动页面 */
    var was = last;
    if (kbChanged) { last = px; kb = px; }
    if (topChanged) {
      lastTop = top;
      vvTop = top;
      root.style.setProperty('--vv-top', top + 'px');
    }

    if (px > 0) {
      if (kbChanged) {
        if (was <= 0) collectPinned();   /* 先记下贴底的列表，再让位 */
        root.style.setProperty('--kb', px + 'px');
        root.setAttribute('data-kb', String(px));
        if (!guardOn) { document.addEventListener('touchmove', onTouchMove, { passive: false }); guardOn = true; }
        if (pinned.length) { pinCollected(); requestAnimationFrame(pinCollected); }
        pullRootBack();
      }
    } else if (kbChanged) {
      pinned = [];
      root.style.setProperty('--kb', '0px');
      root.removeAttribute('data-kb');
      if (guardOn) { document.removeEventListener('touchmove', onTouchMove); guardOn = false; }
    }

    /* 顶层量到的键盘高度广播给聊天 / 查手机这两个 iframe。
       不再往更深一层转：查手机里的聊天页已经被缩小后的手机壳带着让位，
       再收到一次 --kb 会把输入栏重复抬高。 */
    if (!isFrame && kbChanged) broadcast(kb);

    if (px > 0 && kbChanged) {
      /* 第一次弹起当场补一拍：正在输入的框可能就压在键盘后面；
         之后的逐帧变化交给停稳后补，别每帧滚一次把列表拽得直跳 */
      if (was <= 0) ensureVisible();
      scheduleSettle();
    }
  }

  function broadcast(px) {
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      try { frames[i].contentWindow.postMessage({ type: 'yanio:kb', kb: px }, '*'); } catch (e) {}
    }
  }

  /* ---------- 停稳后补滚（合并同一拍的多次变化） ---------- */
  var settleT = 0, settleT2 = 0;
  function scheduleSettle() {
    if (settleT) clearTimeout(settleT);
    if (settleT2) { clearTimeout(settleT2); settleT2 = 0; }
    settleT = setTimeout(function () {
      settleT = 0;
      ensureVisible();
      settleT2 = setTimeout(function () { settleT2 = 0; ensureVisible(); }, 360);
    }, 200);
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; measure(); });
  }

  /* ---------- 键盘动画逐帧跟手 ----------
     iOS 的键盘在 250ms 动画里只在收尾报一次 resize；
     只靠 resize 会让底栏先被压着、再整块跳上来。有焦点时逐帧读，
     停稳（读数十帧不动）就收钟，不做常驻 rAF。 */
  var kbRaf = 0, kbIdle = 0, kbLive = 0;
  function trackTick() {
    kbRaf = 0;
    if (!kbLive) return;
    var before = last;
    measure();
    if (last === before) {
      var still = editable(document.activeElement);
      if (++kbIdle >= (still ? 120 : 10) && (still || kb <= 0)) { stopTrack(); return; }
    } else {
      kbIdle = 0;
    }
    if (kbLive) kbRaf = requestAnimationFrame(trackTick);
  }
  function startTrack() {
    kbIdle = 0;
    kbLive = 1;
    if (!kbRaf) kbRaf = requestAnimationFrame(trackTick);
  }
  function stopTrack() {
    kbLive = 0;
    kbIdle = 0;
    if (kbRaf) { cancelAnimationFrame(kbRaf); kbRaf = 0; }
  }

  /* ---------- 根滚动层守卫 ----------
     本站所有滚动都在壳内（.chat / .panel-body / 各列表），根滚动层没有正当滚动。
     键盘开着时手指在壳内不滚的地方一滑，整页会被推上去露出空白，所以两道闸：
     touchmove 拦下「往上找不到可滚祖先」的手势；根 scroll 回来时把 scrollTop 归零。 */
  var guardOn = false, queuedReset = false;

  function scrollableAncestor(el) {
    var n = el;
    while (n && n !== root) {
      if (n.nodeType === 1) {
        var tag = n.tagName ? n.tagName.toLowerCase() : '';
        var oy = 'visible', ox = 'visible', cs = null;
        try { cs = getComputedStyle(n); } catch (e) { cs = null; }
        if (cs) { oy = cs.overflowY; ox = cs.overflowX; }
        var overY = n.scrollHeight > n.clientHeight + 1;
        var overX = n.scrollWidth > n.clientWidth + 1;
        var freeY = oy !== 'hidden' && oy !== 'visible' && oy !== 'clip';
        var freeX = ox !== 'hidden' && ox !== 'visible' && ox !== 'clip';
        if ((overY && freeY) || (overX && freeX)) return n;
        if ((tag === 'input' || tag === 'textarea') && (overX || overY)) return n;
      }
      n = n.parentNode;
    }
    return null;
  }

  function onTouchMove(e) {
    if (kb <= 0) return;
    if (scrollableAncestor(e.target)) return;
    e.preventDefault();
  }

  function onRootScroll() {
    if (kb <= 0 || queuedReset) return;
    var se = document.scrollingElement;
    if (se && se.scrollTop > 0) {
      queuedReset = true;
      requestAnimationFrame(function () {
        queuedReset = false;
        if (kb > 0 && se.scrollTop > 0) se.scrollTop = 0;
      });
    }
  }

  function pullRootBack() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var se = document.scrollingElement;
        if (kb > 0 && se && se.scrollTop > 0) se.scrollTop = 0;
      });
    });
  }

  /* ---------- 启动 ---------- */
  function boot() {
    measure();
    refreshSafe();
    if (!isFrame) broadcastSafe();
    /* 安全区变化（转屏 / 分屏 / 独立窗口）时重读并同步给 iframe */
    function onSafeChange() {
      refreshSafe();
      if (isFrame) {
        try { window.parent.postMessage({ type: 'yanio:safe:hello' }, '*'); } catch (e) {}
      } else {
        safeLastMsg = '';
        broadcastSafe();
      }
    }
    window.addEventListener('resize', onSafeChange);
    window.addEventListener('orientationchange', function () { setTimeout(onSafeChange, 160); });
    window.addEventListener('pageshow', onSafeChange);
    /* iframe：收顶层广播的键盘高；刚打开时先问一次当前值 */
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (d && d.type === 'yanio:safe' && typeof d.t === 'number') {
        safeParent = { t: Number(d.t) || 0, r: Number(d.r) || 0, b: Number(d.b) || 0, l: Number(d.l) || 0 };
        refreshSafe();
        return;
      }
      if (!d || d.type !== 'yanio:kb' || typeof d.kb !== 'number') return;
      parentKb = Math.max(0, Math.round(d.kb));
      /* iframe 在后台时 rAF 会被节流，这里直接量一次 */
      measure();
      schedule();
    });
    if (isFrame) {
      try {
        window.parent.postMessage({ type: 'yanio:kb:hello' }, '*');
        window.parent.postMessage({ type: 'yanio:safe:hello' }, '*');
      } catch (e) {}
    }
    /* 子页报到：安全区每一层都可以回（查手机里还嵌着聊天页）；
       键盘高度只由顶层回给直接子页，避免查手机里的聊天页被重复让位。 */
    window.addEventListener('message', function (e) {
      if (!e.data) return;
      if (e.data.type === 'yanio:kb:hello') {
        if (isFrame) return;
        try { e.source.postMessage({ type: 'yanio:kb', kb: kb }, '*'); } catch (err) {}
      } else if (e.data.type === 'yanio:safe:hello') {
        replySafe(e.source);
      }
    });
    /* 老浏览器没有 visualViewport：只保留触屏标记与安全区变量，页面行为不变 */
    if (!vv) return;
    document.addEventListener('scroll', onRootScroll, true);
    try {
      vv.addEventListener('resize', function () {
        layoutCache = 0;
        startTrack();   /* 焦点在 iframe 里时顶层收不到 focusin，靠这条起跟手钟 */
        schedule();
      });
      vv.addEventListener('scroll', schedule);
    } catch (e) {
      vv.onresize = function () { layoutCache = 0; startTrack(); schedule(); };
    }
    window.addEventListener('resize', function () { layoutCache = 0; startTrack(); schedule(); });
    /* 键盘已经开着时再点另一只框：高度不跟着变，也得补一次 */
    window.addEventListener('focusin', function () {
      startTrack();
      schedule();
      if (kb > 0) { ensureVisible(); setTimeout(ensureVisible, 120); }
    });
    /* 手指按下就起钟：focusin 排在当前任务之后，键盘可能已经起动画了。
       同时先把此刻贴底的滚动区记下来——resizes-content 的内核会在键盘弹起那一刻
       就把布局视口缩掉，等 resize 事件进来再量，列表已经离底一截，认不出它原本贴底。 */
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (name) {
      document.addEventListener(name, function (e) {
        if (nearEditable(e.target)) {
          if (!pinned.length) collectPinned();
          startTrack();
        }
      }, true);
    });
    window.addEventListener('focusout', function () {
      setTimeout(function () {
        if (!focusLike()) pinned = [];
        schedule();
      }, 0);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopTrack();
      else if (editable(document.activeElement)) startTrack();
    });
    window.addEventListener('orientationchange', function () {
      layoutCache = 0;
      setTimeout(schedule, 250);
    });
    window.addEventListener('pageshow', function () { layoutCache = 0; schedule(); });
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);

  /* 量具 / 兜底入口：控制台可查当前补偿了多少像素 */
  window.YanioViewport = {
    keyboard: function () { return kb; },
    ensureVisible: function (el) { return ensureVisible(el); }
  };
})();
