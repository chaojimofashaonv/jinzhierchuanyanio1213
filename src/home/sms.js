/* yanio · 桌面：短信
   只和联系人的单线会话；发出去之后，联系人按聊天里的节奏回复
   （等一会儿 → 正在输入 → 一到三条），内容从字卡库里取。 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc, hm = H.hm;

  const ENV_IC = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/>' +
    '<path d="M4.5 7.5 12 13l7.5-5.5"/></svg>';

  function contact() {
    if (H.contact) return H.contact('sms');
    return { id: 'ta', name: '联系人', me: '用户', digits: '520', number: '520' };
  }

  /* ---------------- 表情：和聊天页同一套来源与分类 ----------------
     左侧只放 颜文字 / emoji / 表情包 / 图片 四类，字卡库的分组在右侧做小标题 */
  const EMOJI_CATS = [
    { key: 'kao', name: '颜文字', kind: 'text', path: 'import.颜文字' },
    { key: 'emoji', name: 'emoji', kind: 'emoji', path: 'import.emoji' },
    { key: 'sticker', name: '表情包', kind: 'sticker', path: 'import.表情包' },
    { key: 'image', name: '图片', kind: 'image', path: 'import.图片' }
  ];
  /* 系统预设 emoji / 颜文字统一走字卡库 import.* 内置卡（shared/materials.js） */

  /* ---------------- 会话 ---------------- */
  /* 动态私信自 2026-12-14 起独立成 dm-<id>，短信这边只碰 sms-<id> */
  function isDmThread(t) {
    return !!t && (t.ch === 'dm' || String(t.id || '').indexOf('dm-') === 0);
  }
  function threadOf(c) {
    const id = 'sms-' + c.id;
    if (!Array.isArray(H.S.sms)) H.S.sms = [];
    let t = H.S.sms.find(function (x) { return x && x.id === id && !isDmThread(x); });
    if (!t) {
      t = H.S.sms.find(function (x) { return x && !isDmThread(x) && String(x.name || '').trim() === c.name; });
    }
    if (t) {
      if (!Array.isArray(t.msgs)) t.msgs = [];
      if (t.name !== c.name) t.name = c.name;
      if (t.ch !== 'sms') t.ch = 'sms';
      return t;
    }
    t = {
      id: id,
      ch: 'sms',
      name: c.name,
      msgs: [{ from: 'them', text: '在的，怎么了？', at: Date.now() - 60000 }]
    };
    H.S.sms.unshift(t);
    H.save();
    return t;
  }

  /* ---------------- 回话字卡 ----------------
     完全随机：TA 回话时从「字卡库 → 自行添加」的全部卡片里等概率抽一张（七个分类都算），
     不按关键词挑分类；一张都没加时才从内置聊天字卡里随机抽。
     表情包/图片里带图的卡直接把图发过去，其余按文字发。 */
  const CARD_PATHS = [
    'import.主字卡', 'import.颜文字', 'import.emoji', 'import.表情包',
    'import.拍一拍', 'import.图片', 'import.语音'
  ];
  const FALLBACK_LINES = ['嗯，我在。', '然后呢？', '你说。', '我听着。', '今天怎么样？'];

  function cardPool(paths) {
    const M = window.Y && window.Y.materials;
    if (!M) return [];
    const c = contact();
    const out = [];
    paths.forEach(function (path) {
      M.pool(c.id, path).forEach(function (x) {
        if (!x) return;
        /* 系统预设表情/拍一拍不参与短信回话，短信仍优先用户自行添加的字卡 */
        if (x.system) return;
        const t = String(x.text || x.title || '').replace(/\s+/g, ' ').trim();
        if (!t) return;
        out.push({ text: t, src: x.src ? String(x.src) : '' });
      });
    });
    const seen = {};
    return out.filter(function (it) {
      const k = it.text + '\u0000' + it.src;
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    });
  }

  function builtinReplyPaths() {
    const M = window.Y && window.Y.materials;
    const list = (M && M.PATHS) || [];
    return list.filter(function (p) {
      return p && typeof p.path === 'string' && p.path.indexOf('reply.') === 0;
    }).map(function (p) { return p.path; });
  }

  function cardFor() {
    let pool = cardPool(CARD_PATHS);
    if (!pool.length) {
      pool = cardPool(builtinReplyPaths()).map(function (it) { return it.text; });
    }
    if (!pool.length) pool = FALLBACK_LINES.slice();
    const it = pool[Math.floor(Math.random() * pool.length)];
    if (typeof it === 'string') return it;
    if (it.src) return { kind: 'image', src: it.src, text: it.text };
    return it.text;
  }
  function cardText(x) {
    return typeof x === 'string' ? x : String((x && x.text) || '');
  }
  /* 动态私信也取同一套字卡 */
  H.smsCardFor = cardFor;

  function cfg() {
    try {
      if (window.Y && window.Y.reply) {
        const c = window.Y.reply.load();
        /* 分开设置时读短信渠道自己的整套 */
        if (window.Y.reply.cfgFor) return window.Y.reply.cfgFor('sms', c);
        return c;
      }
    } catch (e) {}
    return { pace: { min: 1, max: 40, bubbles: 2 } };
  }
  function span(a, b) {
    a = Number(a) || 0;
    b = Number(b);
    if (!isFinite(b) || b < a) b = a;
    return a + Math.random() * (b - a);
  }
  function dayText(ts) {
    const d = new Date(ts || Date.now());
    const n = new Date();
    const key = d.toDateString();
    if (key === n.toDateString()) return '今天';
    const y = new Date(n.getTime() - 86400000);
    if (key === y.toDateString()) return '昨天';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  /* 当前打开的这一页；换页后旧的 log 会脱离文档，后台回话仍然写进数据 */
  let active = null;
  /* 「正在输入」按会话保存：换页时 DOM 会被拆掉，状态不能跟着丢。
     id -> { at: 开始时间, token: 本轮标识 }，用于返回时恢复气泡和动画相位、也避免旧回话误收新气泡 */
  const typingBy = Object.create(null);
  let typingSeq = 0;

  /* 分页：一次只铺最近 / 已加载的那么多条，滚到顶再补一页 */
  const SMS_PAGE = 40;

  function loadOlderSms(a) {
    if (!a || !a.log || !a.log.isConnected) return;
    if (!(a.from > 0)) return;
    const prevTop = a.log.scrollTop;
    const prevH = a.log.scrollHeight;
    a.from = Math.max(0, a.from - SMS_PAGE);
    paintActive(true);
    a.log.scrollTop = prevTop + (a.log.scrollHeight - prevH);
  }

  function paintActive(keepScroll) {
    const a = active;
    if (!a || !a.log || !a.log.isConnected) return;
    const t = a.thread;
    const msgs = (t.msgs || []).slice().sort(function (x, y) {
      return (x.at || 0) - (y.at || 0);
    });
    const near = a.log.scrollHeight - a.log.scrollTop - a.log.clientHeight < 140;
    const toBottom = !keepScroll && (near || a.forceBottom);
    const lastMsg = msgs[msgs.length - 1];
    const lastKey = lastMsg ? String(lastMsg.at || '') + '|' + String(lastMsg.text || '') : '';
    const fresh = a.lastKey !== lastKey;
    a.lastKey = lastKey;
    a.msgs = msgs;

    /* 首次打开只看最后一页；之后新消息只往后接，不把已翻出来的旧消息扔掉 */
    if (a.from == null || a.from > msgs.length) a.from = Math.max(0, msgs.length - SMS_PAGE);
    const start = Math.max(0, Math.min(a.from, msgs.length));
    a.from = start;
    const part = msgs.slice(start);

    let html = '';
    if (start > 0) {
      html += '<button class="sms-more" type="button" data-sms-more>上滑加载更早短信</button>';
    }
    part.forEach(function (m, i) {
      const ai = start + i;
      const at = m.at || Date.now();
      const prev = msgs[ai - 1];
      const next = msgs[ai + 1];
      const prevAt = prev ? (prev.at || 0) : 0;
      const nextAt = next ? (next.at || 0) : 0;
      const day = dayText(at);
      const dayChange = !prev || day !== dayText(prevAt);
      const gap = !prev || at - prevAt > 5 * 60000;
      const firstInGroup = !prev || prev.from !== m.from || dayChange || at - prevAt > 2 * 60000;
      const tail = !next || next.from !== m.from || dayText(nextAt) !== day || nextAt - at > 2 * 60000;
      const r = {
        m: m, at: at, mine: m.from === 'me',
        showTime: dayChange || gap, dayChange: dayChange,
        firstInGroup: firstInGroup, tail: tail
      };
      const isNew = fresh && i === part.length - 1 ? ' new' : '';
      /* 小标写真实按键人：from:them 是我用梦角手机发的→标我的昵称；
         from:me 是梦角偷用我手机发的→标梦角昵称（同一个被用账号的另一方） */
      const viaMark = (m) => m.viaPhone
        ? '<div class="sms-via ' + (m.from === 'me' ? 'me' : 'them') + '">由 ' +
          esc(m.from === 'me' ? (a.c.name || '联系人') : (a.c.me || '用户')) + ' 发送</div>'
        : '';
      /* 已加载区间的第一行带一个时间，翻到顶部也知道这些是哪会儿的 */
      if (r.showTime || i === 0) {
        html += '<div class="sms-time">' +
          esc((r.dayChange || i === 0) ? day + ' ' + hm(r.at) : hm(r.at)) + '</div>';
      }
      /* 旧的贴纸消息：有文字的按普通消息显示（不再放大），图片贴纸直接不显示 */
      if (r.m.kind === 'sticker') {
        if (!r.m.text) return;
      }
      if (r.m.kind === 'image' || r.m.kind === 'gif') {
        const ref = r.m.img || r.m.src || '';
        let src = r.m.kind === 'gif' ? ref : (H.photoSrc ? H.photoSrc({ src: ref }) : ref);
        if (!src && ref && window.Y && window.Y.store && window.Y.store.media) {
          src = window.Y.store.media.raw(ref) || '';
        }
        html += '<div class="sms-row media ' + (r.mine ? 'me' : 'them') +
          (r.firstInGroup ? ' first' : '') + isNew + '" data-i="' + ai + '">' +
          '<div class="sms-bubble sms-media ' + (r.mine ? 'me' : 'them') + '">' +
            (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async">' : '<span class="sms-media-ph">图片</span>') +
          '</div></div>';
        html += viaMark(r.m);
        return;
      }
      /* 聊天转过来的语音：保留原生语音条，而不是压成一段文字 */
      if (r.m.kind === 'voice') {
        const dur = String(Math.max(0, Number(r.m.dur) || 4)).padStart(2, '0');
        html += '<div class="sms-row ' + (r.mine ? 'me' : 'them') +
          (r.firstInGroup ? ' first' : '') + isNew + '" data-i="' + ai + '">' +
          '<div class="sms-bubble sms-voice ' + (r.mine ? 'me' : 'them') +
            (r.tail ? ' tail' : '') + '">' +
            '<span class="sms-voice-ic" aria-hidden="true">▶</span>' +
            '<span class="sms-voice-dur">0:' + dur + '</span>' +
          '</div></div>';
        html += viaMark(r.m);
        return;
      }
      /* 文字里认出网址：文字照旧，下面补一张可点的链接卡；整条只发了网址就只留卡片 */
      const L = window.Y && window.Y.links;
      const url = L ? L.first(r.m.text || '') : '';
      const onlyLink = !!(url && !L.split(r.m.text || '').rest);
      if (!onlyLink) {
        html += '<div class="sms-row ' + (r.mine ? 'me' : 'them') +
          (r.firstInGroup ? ' first' : '') + isNew + '" data-i="' + ai + '">' +
          '<div class="sms-bubble ' + (r.mine ? 'me' : 'them') +
            (r.tail ? ' tail' : '') + '">' + esc(r.m.text) + '</div>' +
        '</div>';
      }
      if (url) {
        html += '<div class="sms-row lcard-row ' + (r.mine ? 'me' : 'them') + isNew + '" data-i="' + ai + '">' +
          '<div class="sms-bubble lcard-bubble ' + (r.mine ? 'me' : 'them') + '" data-fwd="' + esc(url) + '">' +
            L.html(url) +
          '</div>' +
        '</div>';
      }
      html += viaMark(r.m);
    });
    /* iMessage 在最后一条发出的消息下方标「已送达」 */
    const last = part[part.length - 1];
    if (last && last.from === 'me') html += '<div class="sms-receipt">已送达</div>';
    a.log.innerHTML = html || ('<div class="sms-empty">' +
      '<span class="sms-empty-ic">' + ENV_IC + '</span>' +
      '<b>还没有短信</b>' +
      '<span>给' + esc(a.c.name) + '发第一条短信吧。</span>' +
      '</div>');
    if (toBottom) {
      /* 图片 / GIF 是异步解码的：刚渲染完时高度还没撑开，滚底落在旧高度上。
         记下"我们落下的位置"，图片加载完若用户没动过滚动条就再补一次。 */
      const stick = function () {
        if (!a.log.isConnected) return;
        a.log.scrollTop = a.log.scrollHeight;
        a.stickTop = a.log.scrollTop;
      };
      stick();
      requestAnimationFrame(function () {
        if (a.log.isConnected && toBottom) stick();
      });
      a.stick = true;
      Array.prototype.forEach.call(a.log.querySelectorAll('img'), function (im) {
        if (im.complete || im.dataset.smsStick) return;
        im.dataset.smsStick = '1';
        im.addEventListener('load', function () {
          if (!a.log.isConnected || !a.stick) return;
          if (Math.abs(a.log.scrollTop - a.stickTop) > 8) return; /* 用户上翻过，不抢视野 */
          stick();
        });
      });
      a.forceBottom = false;
    }
  }

  /* 让三个点的动画接着之前的相位走，而不是每次重建 DOM 都从 0 重播 */
  function applyTypingPhase(el, since) {
    if (!el) return;
    const base = [0, .15, .3];
    const elapsed = Math.max(0, (Date.now() - (Number(since) || Date.now())) / 1000);
    const dots = el.querySelectorAll('i');
    for (let i = 0; i < dots.length; i++) {
      dots[i].style.animationDelay = (base[i] - elapsed).toFixed(3) + 's';
    }
  }

  function syncTyping() {
    const a = active;
    if (!a || !a.typing || !a.typing.isConnected) return;
    const state = a.thread && typingBy[a.thread.id];
    const on = !!state;
    a.typing.hidden = !on;
    if (on) {
      applyTypingPhase(a.typing, state.at);
      if (a.log && a.log.scrollHeight - a.log.scrollTop - a.log.clientHeight < 160) {
        /* 正在往上翻旧短信时不把视野拽到底部 */
        a.log.scrollTop = a.log.scrollHeight;
      }
    }
  }

  function showTyping(thread, on) {
    const id = thread && thread.id;
    if (!id) return 0;
    let token = 0;
    if (on) {
      token = ++typingSeq;
      typingBy[id] = { at: Date.now(), token: token };
    } else if (typingBy[id]) {
      delete typingBy[id];
    }
    if (active && active.thread && active.thread.id === id) syncTyping();
    return token;
  }
  /* 只收起自己那一轮的气泡：期间用户又发了一条并开了新一轮时，别把新气泡也收掉 */
  function hideTyping(thread, token) {
    const id = thread && thread.id;
    if (!id) return;
    const state = typingBy[id];
    if (!state) return;
    if (token && state.token !== token) return;
    delete typingBy[id];
    if (active && active.thread && active.thread.id === id) syncTyping();
  }

  function deliver(t, items, i) {
    if (!t || i >= items.length) return;
    let token = 0;
    if (i > 0) token = showTyping(t, true);
    setTimeout(function () {
      if (i > 0) hideTyping(t, token);
      const it = items[i];
      const msg = typeof it === 'string' ? { text: it } : Object.assign({}, it);
      msg.from = 'them';
      msg.at = Date.now();
      t.msgs.push(msg);
      H.save();
      try {
        window.dispatchEvent(new CustomEvent('yanio:contact-message', {
          detail: { id: t.id, name: t.name, text: msg.text }
        }));
      } catch (e) {}
      if (active && active.thread === t) active.forceBottom = true;
      paintActive();
      deliver(t, items, i + 1);
    }, i === 0 ? 280 : 650 + Math.random() * 700);
  }

  /* 已读不回（短信同款）：上一轮没回，这一轮必回 */
  let smsLastSilent = false;
  function replyTo(text, thread) {
    const conf = cfg();
    const rn = conf.rn || { on: true, pct: 0 };
    const silent = rn.on && !smsLastSilent && Math.random() * 100 < (rn.pct || 0);
    smsLastSilent = silent;
    if (silent) return;
    const pace = (window.Y && window.Y.reply && window.Y.reply.paceFor) ? window.Y.reply.paceFor('sms', conf) : conf.pace;
    const wait = Math.max(700, span(pace.min, pace.max) * 1000);
    const t = thread || (active && active.thread);
    if (!t) return;
    const token = showTyping(t, true);
    setTimeout(function () {
      hideTyping(t, token);
      const maxB = Math.max(1, Math.min(5, Number(pace.bubbles) || 3));
      const n = 1 + Math.floor(Math.random() * maxB);
      const lines = [];
      for (let i = 0; i < n; i++) {
        let line = cardFor();
        let guard = 0;
        while (lines.some(function (x) { return cardText(x) === cardText(line); }) && guard++ < 6) line = cardFor();
        lines.push(line);
      }
      deliver(t, lines, 0);
    }, wait);
  }

  /* ---------------- 页面 ---------------- */
  function buildSms(el) {
    const c = contact();
    const t = threadOf(c);

    const titleEl = document.getElementById('panel-title');
    if (titleEl) {
      titleEl.innerHTML =
        '<span class="sms-nav">' +
          '<span class="sms-nav-name">' + esc(c.name) + '</span>' +
        '</span>';
    }

    el.innerHTML =
      '<div class="sms-app">' +
        '<div class="sms-log" id="sms-log" aria-live="polite"></div>' +
        '<div class="sms-typing" id="sms-typing" hidden>' +
          '<span class="sms-typing-bubble" role="status" aria-label="正在输入"><i></i><i></i><i></i></span>' +
        '</div>' +
        '<div class="sms-emojis" id="sms-emojis" hidden>' +
          '<header class="se-head">' +
            '<button class="se-mode" type="button" id="se-mode" aria-pressed="true">发送后关闭</button>' +
            '<b>表 情</b>' +
            '<button class="se-x" type="button" id="se-close" aria-label="关闭表情">×</button>' +
          '</header>' +
          '<div class="se-body">' +
            '<nav class="se-packs" id="se-packs" aria-label="表情分组"></nav>' +
            '<div class="se-main">' +
              '<div class="se-title">' +
                '<div class="se-title-row"><b id="se-title"></b><span id="se-count"></span></div>' +
                '<div class="se-groups" id="se-groups" hidden></div>' +
              '</div>' +
              '<div class="se-grid" id="se-grid"></div>' +
              '<div class="se-gpick" id="se-gpick" hidden>' +
                '<header class="se-gpick-head">' +
                  '<b>选择分组</b>' +
                  '<button type="button" class="se-gpick-x" id="se-gpick-x" aria-label="关闭分组选择">×</button>' +
                '</header>' +
                '<div class="se-gpick-search">' +
                  '<input type="search" class="se-gpick-q" id="se-gpick-q" placeholder="搜索分组名…" autocomplete="off">' +
                '</div>' +
                '<div class="se-gpick-list" id="se-gpick-list"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<p class="se-foot">点一下直接发送</p>' +
        '</div>' +
        '<form class="sms-compose" id="sms-form" autocomplete="off">' +
          '<button class="sms-plus" id="sms-plus" type="button" aria-label="表情" aria-expanded="false">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>' +
          '</button>' +
          '<input class="sms-input" id="sms-text" type="search" maxlength="200" enterkeyhint="send" placeholder="iMessage">' +
          '<button class="sms-send" type="submit" aria-label="发送" disabled>' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V6.4M6.5 11.8 12 6.3l5.5 5.5"/></svg>' +
          '</button>' +
        '</form>' +
      '</div>';

    const log = $('#sms-log', el);
    const typing = $('#sms-typing', el);
    const form = $('#sms-form', el);
    const input = $('#sms-text', el);
    const send = form.querySelector('.sms-send');
    const sheet = $('#sms-emojis', el);
    const packsEl = $('#se-packs', el);
    const gridEl = $('#se-grid', el);
    const seTitle = $('#se-title', el);
    const seCount = $('#se-count', el);
    const seGroups = $('#se-groups', el);
    const seGpick = $('#se-gpick', el);
    const seGpickList = $('#se-gpick-list', el);
    const seGpickQ = $('#se-gpick-q', el);
    const seMode = $('#se-mode', el);
    const plus = $('#sms-plus', el);
    let emojiCats = [];
    let emojiFlat = [];
    let emojiActive = 0;
    let emojiGroup = 'all';
    let emojiAutoClose = true;

    function readEmojiAutoClose() {
      try {
        const st = window.Y && window.Y.store;
        const p = st && st.prefs ? (st.prefs() || {}) : {};
        return p.stkAutoClose !== false && p.stkAutoClose !== 0;
      } catch (e) { return true; }
    }
    function saveEmojiAutoClose(on) {
      try {
        const st = window.Y && window.Y.store;
        if (!st || !st.savePrefs) return;
        const p = st.prefs() || {};
        p.stkAutoClose = on ? 1 : 0;
        st.savePrefs(p);
      } catch (e) {}
    }
    function updateEmojiMode() {
      if (!seMode) return;
      seMode.textContent = emojiAutoClose ? '发送后关闭' : '发送后保持';
      seMode.classList.toggle('on', emojiAutoClose);
      seMode.setAttribute('aria-pressed', emojiAutoClose ? 'true' : 'false');
      seMode.setAttribute('aria-label', emojiAutoClose
        ? '发送后自动关闭面板，点击切换为保持打开'
        : '发送后保持面板打开手动关闭，点击切换为自动关闭');
      seMode.title = emojiAutoClose ? '发送后关闭面板（点击切换为保持打开）' : '发送后保持面板打开（点击切换为自动关闭）';
    }

    function syncSend() { send.disabled = !input.value.trim(); }

    /* 和聊天页「表情」同源：四类分类 + 字卡库导入的表情包/emoji/颜文字/图片 */
    function buildEmojiCats() {
      const cats = EMOJI_CATS.map(function (c) {
        return { key: c.key, name: c.name, kind: c.kind, groups: [], count: 0 };
      });
      const byKey = {};
      cats.forEach(function (c) { byKey[c.key] = c; });

      function add(cat, group, item) {
        if (!cat || !item || (!item.text && !item.src)) return;
        const name = String(group || '').trim() || '未分组';
        let bag = null;
        for (let i = 0; i < cat.groups.length; i++) {
          if (cat.groups[i].name === name) { bag = cat.groups[i]; break; }
        }
        if (!bag) { bag = { name: name, items: [] }; cat.groups.push(bag); }
        const key = (item.src || '') + '|' + (item.text || '');
        if (bag.items.some(function (x) { return (x.src || '') + '|' + (x.text || '') === key; })) return;
        bag.items.push(item);
        cat.count++;
      }

      const c = contact();
      const M = window.Y && window.Y.materials;
      if (M && M.pool) {
        try { if (M.invalidate) M.invalidate(); } catch (e) {}
        EMOJI_CATS.forEach(function (cat) {
          let cards = [];
          try { cards = M.pool(c.id, cat.path) || []; } catch (e) { cards = []; }
          cards.forEach(function (card) {
            if (!card) return;
            const text = String(card.text || card.title || card.name || '').trim();
            const src = String(card.src || '').trim();
            if (!text && !src) return;
            add(byKey[cat.key], card.group, {
              kind: src ? 'image' : cat.kind,
              src: src,
              text: text || (src ? '表情包' : '')
            });
          });
        });
      }
      return cats;
    }

    function emojiEmpty(key) {
      if (key === 'sticker') {
        return '<div class="se-empty"><b>还没有表情包</b><span>去桌面「字卡库 → 自行添加字卡」，选「表情包」上传图片，这里就会出现。</span></div>';
      }
      if (key === 'image') {
        return '<div class="se-empty"><b>还没有图片</b><span>在字卡库「图片」分类里加的字卡，会出现在这里。</span></div>';
      }
      if (key === 'kao') {
        return '<div class="se-empty"><b>还没有颜文字</b><span>在字卡库「颜文字」分类里加一张，就会出现在这里。</span></div>';
      }
      return '<div class="se-empty"><b>还没有 emoji</b><span>在字卡库「emoji」分类里加一个 emoji，就会出现在这里。</span></div>';
    }

    /* 默认打开 emoji 分类；没有 emoji 时退回第一个有内容的分类 */
    function emojiDefaultCat() {
      for (let i = 0; i < emojiCats.length; i++) {
        if (emojiCats[i].key === 'emoji' && emojiCats[i].count) return i;
      }
      for (let i = 0; i < emojiCats.length; i++) {
        if (emojiCats[i].count) return i;
      }
      return 0;
    }

    function emojiGroupsOf(cat) {
      return cat ? cat.groups.filter(function (g) { return g.items.length; }) : [];
    }
    function renderEmojiGroups(cat, groups) {
      if (!seGroups) return;
      if (!groups.length) {
        seGroups.hidden = true;
        seGroups.innerHTML = '';
        return;
      }
      seGroups.hidden = false;
      function chip(name, label, count) {
        return '<button type="button" class="se-gchip' + (emojiGroup === name ? ' on' : '') +
          '" data-gname="' + esc(name) + '">' + esc(label) + ' · ' + count + '</button>';
      }
      let html;
      if (groups.length > 8) {
        html = chip('all', '全部', cat.count);
        if (emojiGroup !== 'all') {
          const cur = groups.filter(function (g) { return g.name === emojiGroup; })[0];
          if (cur) html += chip(cur.name, cur.name, cur.items.length);
        }
        html += '<button type="button" class="se-gchip se-gmore" data-gpick-open="1">选分组 · ' + groups.length + '</button>';
      } else {
        html = chip('all', '全部', cat.count) + groups.map(function (g) {
          return chip(g.name, g.name, g.items.length);
        }).join('');
      }
      seGroups.innerHTML = html;
    }
    function emojiGpickRows(q) {
      const cat = emojiCats[emojiActive];
      if (!cat) return '';
      const groups = emojiGroupsOf(cat);
      const norm = String(q || '').trim().toLowerCase();
      const rows = [{ name: 'all', label: '全部', count: cat.count }].concat(groups.map(function (g) {
        return { name: g.name, label: g.name, count: g.items.length };
      })).filter(function (x) {
        return !norm || String(x.label).toLowerCase().indexOf(norm) >= 0;
      });
      if (!rows.length) return '<div class="se-gempty">没有匹配的分组</div>';
      return rows.map(function (x) {
        return '<button type="button" class="se-grow' + (emojiGroup === x.name ? ' on' : '') +
          '" data-gpick-set="' + esc(x.name) + '">' +
          '<span class="se-grow-nm">' + esc(x.label) + '</span>' +
          '<span class="se-grow-ct">' + x.count + ' 张</span></button>';
      }).join('');
    }
    function paintEmojiGpick(q) {
      if (seGpickList) seGpickList.innerHTML = emojiGpickRows(q);
    }
    function openEmojiGpick() {
      const cat = emojiCats[emojiActive];
      if (!cat || !seGpick) return;
      seGpickQ.value = '';
      paintEmojiGpick('');
      seGpick.hidden = false;
    }
    function closeEmojiGpick() {
      if (!seGpick) return;
      seGpick.hidden = true;
      if (seGpickQ) seGpickQ.value = '';
    }

    function drawEmoji() {
      const cat = emojiCats[emojiActive];
      packsEl.innerHTML = emojiCats.map(function (c, i) {
        return '<button type="button" class="se-pack' + (i === emojiActive ? ' on' : '') + '" data-pack="' + i + '">' +
          '<b>' + esc(c.name) + '</b><span>' + c.count + '</span></button>';
      }).join('');

      emojiFlat = [];
      if (!cat) {
        seTitle.textContent = '表情';
        seCount.textContent = '';
        if (seGroups) { seGroups.hidden = true; seGroups.innerHTML = ''; }
        gridEl.innerHTML = '<div class="se-empty"><b>还没有表情</b><span>去桌面「字卡库」上传表情包，这里就会显示。</span></div>';
        return;
      }
      const groups = emojiGroupsOf(cat);
      if (emojiGroup !== 'all' && !groups.some(function (g) { return g.name === emojiGroup; })) emojiGroup = 'all';
      seTitle.textContent = cat.name;
      seCount.textContent = cat.count + ' 张';
      renderEmojiGroups(cat, groups);
      if (!cat.count) {
        gridEl.innerHTML = emojiEmpty(cat.key);
        return;
      }

      const shown = emojiGroup === 'all' ? groups : groups.filter(function (g) { return g.name === emojiGroup; });
      const showGroup = emojiGroup === 'all' && groups.length > 1;
      let html = '';
      shown.forEach(function (g) {
        if (showGroup) {
          html += '<div class="se-gtitle"><b>' + esc(g.name) + '</b><span>' + g.items.length + '</span></div>';
        }
        g.items.forEach(function (it) {
          const i = emojiFlat.length;
          emojiFlat.push(it);
          let inner = '';
          if (it.src) {
            const src = emojiSrc(it.src);
            inner = '<img' + (src ? ' src="' + esc(src) + '"' : ' data-ref="' + esc(it.src) + '"') + ' alt="" loading="lazy">';
          } else {
            const txt = String(it.text || '');
            const cls = it.kind === 'text' ? ' kao' : (txt.length > 2 && !/^\p{Extended_Pictographic}/u.test(txt) ? ' small' : '');
            inner = '<span class="se-txt' + cls + '">' + esc(txt) + '</span>';
          }
          html += '<button type="button" class="se-item" data-i="' + i + '" aria-label="发送表情">' + inner + '</button>';
        });
      });
      gridEl.innerHTML = html;
      resolveEmojiImages(gridEl);
      gridEl.scrollTop = 0;
    }

    function emojiSrc(ref) {
      if (!ref) return '';
      if (!/^mref:/.test(ref)) return ref;
      const m = window.Y && window.Y.store && window.Y.store.media;
      try { if (m && m.src) return m.src(ref) || ''; } catch (e) {}
      return '';
    }

    function resolveEmojiImages(root) {
      const m = window.Y && window.Y.store && window.Y.store.media;
      if (!m) return;
      Array.prototype.forEach.call(root.querySelectorAll('img[data-ref]'), function (img) {
        const ref = img.dataset.ref;
        let name = ref;
        try { name = m.nameFrom ? m.nameFrom(ref) : String(ref).replace(/^mref:/, ''); } catch (e) {}
        if (m.getRaw) {
          m.getRaw(name).then(function (v) { if (v && img.isConnected) img.src = v; }, function () {});
        }
      });
    }

    function hideEmoji() {
      closeEmojiGpick();
      sheet.hidden = true;
      plus.classList.remove('open');
      plus.setAttribute('aria-expanded', 'false');
    }

    function openEmoji(on) {
      if (!on) { hideEmoji(); input.focus(); return; }
      sheet.hidden = false;
      plus.classList.add('open');
      plus.setAttribute('aria-expanded', 'true');
      input.blur();
      emojiCats = buildEmojiCats();
      emojiActive = emojiDefaultCat();
      emojiGroup = 'all';
      emojiAutoClose = readEmojiAutoClose();
      updateEmojiMode();
      closeEmojiGpick();
      drawEmoji();
      if (active) active.forceBottom = true;
      requestAnimationFrame(paintActive);
    }

    function sendEmoji(item) {
      if (!item) return;
      if (item.src) {
        t.msgs.push({ from: 'me', kind: 'image', img: item.src, text: item.text || '表情包', at: Date.now() });
        H.save();
        if (active) active.forceBottom = true;
        paintActive();
        replyTo('表情', t);
        return;
      }
      const text = String(item.text || '').trim();
      if (!text) return;
      t.msgs.push({ from: 'me', text: text, at: Date.now() });
      H.save();
      if (H.social && H.social.onUserMessage) {
        try { H.social.onUserMessage('sms', t.msgs[t.msgs.length - 1], t.msgs); } catch (e) {}
      }
      if (active) active.forceBottom = true;
      paintActive();
      replyTo(text, t);
    }

    let stkMenu = null;
    function closeStkMenu() {
      if (stkMenu) { stkMenu.remove(); stkMenu = null; }
      document.removeEventListener('pointerdown', onMenuDown, true);
    }
    function onMenuDown(e) {
      if (stkMenu && !e.target.closest('.stk-menu')) closeStkMenu();
    }

    /* 长按 / 右键短信气泡：转发到聊天 */
    let fwdMenu = null;
    function closeFwdMenu() {
      if (fwdMenu) { fwdMenu.remove(); fwdMenu = null; }
      document.removeEventListener('pointerdown', onFwdDown, true);
    }
    function onFwdDown(e) {
      if (fwdMenu && !fwdMenu.contains(e.target)) closeFwdMenu();
    }
    function openFwdMenu(bub, x, y) {
      const row = bub && bub.closest('.sms-row');
      const m = row && active && active.msgs && active.msgs[Number(row.dataset.i)];
      if (!m) return;
      /* 长按菜单弹出来了：松手别顺手把链接卡点开 */
      if (window.Y && window.Y.links) window.Y.links.mute(600);
      closeFwdMenu();
      closeStkMenu();
      fwdMenu = document.createElement('div');
      fwdMenu.className = 'stk-menu';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '转发到聊天';
      btn.style.color = '#26241f';
      btn.addEventListener('click', function () {
        closeFwdMenu();
        if (H.forwardToChat) {
          /* 带原始类型的整条消息：图片 / GIF / 表情包到聊天里还是原生内容 */
          if (H.forwardToChat(m, '短信')) H.toast('已转发到聊天');
          else H.toast('这条内容转发不了');
        } else H.toast('转发失败');
      });
      fwdMenu.appendChild(btn);
      el.appendChild(fwdMenu);
      const box = el.getBoundingClientRect();
      const w = fwdMenu.offsetWidth, h = fwdMenu.offsetHeight;
      const left = Math.max(8, Math.min(box.width - w - 8, x - box.left - w / 2));
      let top = y - box.top - h - 8;
      if (top < 8) top = y - box.top + 12;
      top = Math.max(8, Math.min(top, box.height - h - 8));
      fwdMenu.style.left = left + 'px';
      fwdMenu.style.top = top + 'px';
      setTimeout(function () { document.addEventListener('pointerdown', onFwdDown, true); }, 0);
    }

    let fwdPress = null;
    function fwdCancel() {
      if (fwdPress) { clearTimeout(fwdPress.timer); fwdPress = null; }
      window.removeEventListener('pointermove', fwdMove);
      window.removeEventListener('pointerup', fwdCancel);
    }
    function fwdMove(e) {
      if (!fwdPress) return;
      if (Math.abs(e.clientX - fwdPress.x) > 8 || Math.abs(e.clientY - fwdPress.y) > 8) fwdCancel();
    }
    log.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      const bub = e.target.closest('.sms-bubble, .sms-sticker, .sms-sticker-img');
      if (!bub || e.target.closest('.sms-bubstk')) return;
      fwdCancel();
      fwdPress = {
        x: e.clientX, y: e.clientY,
        timer: setTimeout(function () {
          const p = fwdPress;
          fwdPress = null;
          if (p) openFwdMenu(bub, p.x, p.y);
        }, 480)
      };
      window.addEventListener('pointermove', fwdMove, { passive: true });
      window.addEventListener('pointerup', fwdCancel, { once: true });
    });
    log.addEventListener('contextmenu', function (e) {
      const bub = e.target.closest('.sms-bubble, .sms-sticker, .sms-sticker-img');
      if (!bub) return;
      e.preventDefault();
      openFwdMenu(bub, e.clientX, e.clientY);
    });
    log.addEventListener('scroll', closeFwdMenu, { passive: true });

    /* 滚到顶：下一帧补一页更早的短信，不动当前视野 */
    let moreTimer = 0;
    log.addEventListener('scroll', function () {
      if (!active || active.log !== log) return;
      /* 用户主动上翻离开底部后，别再让异步加载的图片把视野拽回去 */
      if (active.stick && log.scrollHeight - log.scrollTop - log.clientHeight > 160) active.stick = false;
      if (moreTimer) return;
      if (Date.now() - (active && active.openedAt || 0) < 500) return;
      if (log.scrollTop > 150) return;
      moreTimer = setTimeout(function () {
        moreTimer = 0;
        if (log.isConnected && log.scrollTop < 180) loadOlderSms(active);
      }, 40);
    }, { passive: true });
    log.addEventListener('click', function (e) {
      if (e.target.closest('[data-sms-more]')) loadOlderSms(active);
    });

    input.addEventListener('input', syncSend);
    syncSend();

    active = { el: el, log: log, typing: typing, thread: t, c: c, forceBottom: true, from: null, openedAt: Date.now() };
    paintActive();
    syncTyping();

    plus.addEventListener('click', function () { openEmoji(sheet.hidden); });
    $('#se-close', el).addEventListener('click', function () { openEmoji(false); });
    if (seMode) seMode.addEventListener('click', function () {
      emojiAutoClose = !emojiAutoClose;
      saveEmojiAutoClose(emojiAutoClose);
      updateEmojiMode();
    });
    packsEl.addEventListener('click', function (e) {
      const b = e.target.closest('[data-pack]');
      if (!b) return;
      const i = Number(b.dataset.pack);
      if (!(i >= 0) || i === emojiActive) return;
      emojiActive = i;
      emojiGroup = 'all';
      closeEmojiGpick();
      drawEmoji();
    });
    gridEl.addEventListener('click', function (e) {
      const b = e.target.closest('.se-item');
      if (!b) return;
      const item = emojiFlat[Number(b.dataset.i)];
      if (!item) return;
      sendEmoji(item);
      if (emojiAutoClose) hideEmoji();
    });
    if (seGroups) seGroups.addEventListener('click', function (e) {
      const more = e.target.closest('[data-gpick-open]');
      if (more) { openEmojiGpick(); return; }
      const chip = e.target.closest('[data-gname]');
      if (!chip) return;
      const name = chip.dataset.gname || 'all';
      if (name === emojiGroup) return;
      emojiGroup = name;
      drawEmoji();
    });
    if (seGpick) seGpick.addEventListener('click', function (e) {
      if (e.target.closest('.se-gpick-x')) { closeEmojiGpick(); return; }
      const row = e.target.closest('[data-gpick-set]');
      if (!row) return;
      emojiGroup = row.dataset.gpickSet || 'all';
      closeEmojiGpick();
      drawEmoji();
    });
    if (seGpickQ) seGpickQ.addEventListener('input', function () {
      paintEmojiGpick(seGpickQ.value);
    });
    /* 点到表情面板外面（消息区、输入框、空白）就收起；不抢输入焦点 */
    el.addEventListener('pointerdown', function (e) {
      if (sheet.hidden) return;
      if (sheet.contains(e.target) || plus.contains(e.target)) return;
      hideEmoji();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) return;
      if (!sheet.hidden) openEmoji(false);
      input.value = '';
      syncSend();
      t.msgs.push({ from: 'me', text: v, at: Date.now() });
      H.save();
      if (H.social && H.social.onUserMessage) {
        try { H.social.onUserMessage('sms', t.msgs[t.msgs.length - 1], t.msgs); } catch (e) {}
      }
      if (active) active.forceBottom = true;
      paintActive();
      replyTo(v, t);
      if (H.relay && H.relay.autoSms) H.relay.autoSms('短信', v);
      input.focus();
    });

    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (e.isComposing) { e.preventDefault(); return; }
      e.preventDefault();
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
    });
  }

  /* 联系人主动发来的消息：短信页开着就实时接上 */
  window.addEventListener('yanio:contact-message', function (e) {
    if (!active || !active.thread || !e.detail) return;
    if (e.detail.id !== active.thread.id) return;
    active.forceBottom = true;
    paintActive();
  });

  H.register('sms', { title: '短信', build: buildSms });
})();
