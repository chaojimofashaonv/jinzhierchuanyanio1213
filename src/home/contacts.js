/* yanio · 桌面：联系人
   通讯录里只有聊天视图里的那位联系人：
   昵称取 yanio.chat.v1 的 profile.name，号码固定为站内的假号码 520，
   桌面通话、短信、动态私信都用这一份。

   聊天里建立 / 改名联系人后，这里会自动把同一个账号开进 S.sms：
   - 短信页读 sms-<id> 这一条会话；
   - 动态（黑X）私信读 dm-<id>，自 2026-12-14 起完全独立，不再和短信共用；
   - 两边都能收到 TA 的回复；长时间没动静时 TA 会主动发一条。 */
(function () {
  const H = window.Home;



  function chatData() {
    let d = null;
    try { d = window.Y.store.chat(); } catch (e) {}
    return d;
  }
  /* 按场景取身份：sms = 通讯录（短信），moments = 动态及私信。
     三套身份 / 库由 Y.store.identity 统一解析（设置里可切独立库或共用池）。 */
  function identView(ctx) {
    try {
      if (window.Y && Y.store && Y.store.identity) return Y.store.identity.get(ctx || 'sms');
    } catch (e) {}
    return null;
  }
  function profile(ctx) {
    const d = chatData();
    const p = (d && d.profile) || {};
    const v = identView(ctx || 'sms');
    if (v) {
      return {
        id: String(p.id || 'ta'),
        name: String(v.peer || '').trim() || '联系人',
        me: String(v.me || '').trim() || '用户'
      };
    }
    return {
      id: String(p.id || 'ta'),
      name: String(p.name || '').trim() || '联系人',
      me: String(p.me || '').trim() || '用户'
    };
  }

  H.contact = function (ctx) {
    const p = profile(ctx || 'sms');
    return {
      id: p.id,
      name: p.name,
      me: p.me,
      digits: '520',
      number: '520'
    };
  };

  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {}
  }
  function threadId(c) { return 'sms-' + c.id; }
  function dmThreadId(c) { return 'dm-' + c.id; }
  /* 旧的短信会话没有 ch 字段（id 仍是 sms-<id>），一律当短信 */
  function isDmThread(t) {
    return !!t && (t.ch === 'dm' || String(t.id || '').indexOf('dm-') === 0);
  }

  /* ---------------- 在短信 / 动态里开账号 ---------------- */
  function ensureThread() {
    const c = H.contact('sms');
    const d = chatData();
    if (!Array.isArray(H.S.sms)) H.S.sms = [];
    const cid = threadId(c);
    let t = H.S.sms.filter(function (x) { return x && x.id === cid && !isDmThread(x); })[0];
    if (!t) {
      t = H.S.sms.filter(function (x) { return x && !isDmThread(x) && String(x.name || '').trim() === c.name; })[0];
    }
    let changed = false;
    if (!t) {
      /* 聊天资料还没建立时不抢先开一个「联系人」账号 */
      if (!(d && d.profile && (d.profile.name || d.profile.id))) return null;
      t = {
        id: cid,
        ch: 'sms',
        name: c.name,
        msgs: [{ from: 'them', text: '在的，怎么了？', at: Date.now() - 60000 }]
      };
      H.S.sms.unshift(t);
      changed = true;
    } else {
      if (!Array.isArray(t.msgs)) { t.msgs = []; changed = true; }
      if (t.name !== c.name) { t.name = c.name; changed = true; }
      if (t.ch !== 'sms') { t.ch = 'sms'; changed = true; }
      if (t.id !== cid) {
        /* 同名旧会话收编成联系人账号，之后改名也不会丢 */
        t.id = cid;
        changed = true;
      }
    }
    if (changed) {
      H.save();
      emit('yanio:contacts-changed', { id: t.id, name: t.name });
    }
    return t;
  }
  H.ensureContactThread = ensureThread;

  /* ---------------- 动态私信：独立的一条会话 ----------------
     和短信彻底分开：id 前缀 dm-，消息只进自己的 msgs。
     第一次需要时开一条空会话（不塞示例消息，免得多出一个未读）。 */
  function ensureDmThread() {
    const c = H.contact('moments');
    const d = chatData();
    if (!Array.isArray(H.S.sms)) H.S.sms = [];
    const cid = dmThreadId(c);
    let t = H.S.sms.filter(function (x) { return x && x.id === cid; })[0];
    if (!t) {
      /* 聊天资料还没建立时不抢先开一个空号 */
      if (!(d && d.profile && (d.profile.name || d.profile.id))) return null;
      t = { id: cid, ch: 'dm', name: c.name, msgs: [] };
      H.S.sms.unshift(t);
      H.save();
      emit('yanio:contacts-changed', { id: t.id, name: t.name });
      return t;
    }
    let changed = false;
    if (!Array.isArray(t.msgs)) { t.msgs = []; changed = true; }
    if (t.name !== c.name) { t.name = c.name; changed = true; }
    if (t.ch !== 'dm') { t.ch = 'dm'; changed = true; }
    if (changed) {
      H.save();
      emit('yanio:contacts-changed', { id: t.id, name: t.name });
    }
    return t;
  }
  H.ensureDmThread = ensureDmThread;
  H.activeThread = activeThread;

  /* ---------------- 回话引擎（短信 / 动态私信共用） ---------------- */
  function cfg() {
    try {
      if (window.Y && window.Y.reply) {
        const c = window.Y.reply.load();
        /* 分开设置时读私信渠道自己的整套 */
        if (window.Y.reply.cfgFor) return window.Y.reply.cfgFor('dm', c);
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
  function cardFor(channel) {
    if (typeof H.smsCardFor === 'function') return H.smsCardFor(channel || 'dm');
    return '嗯，我在。';
  }
  function cardText(x) {
    return typeof x === 'string' ? x : String((x && x.text) || '');
  }
  function push(t, item) {
    if (!t || !Array.isArray(t.msgs)) return;
    const m = item && typeof item === 'object' ? Object.assign({}, item) : { text: String(item == null ? '' : item) };
    m.from = 'them';
    m.at = Date.now();
    t.msgs.push(m);
    H.save();
    emit('yanio:contact-message', {
      id: t.id, name: t.name, at: m.at,
      kind: m.kind || '', sticker: m.sticker ? 1 : 0,
      img: String(m.img || m.src || '').trim(),
      text: m.text || (m.kind === 'image' ? '[图片]' : '')
    });
  }
  function deliver(t, lines, i, hooks) {
    if (i >= lines.length) {
      if (hooks && hooks.onDone) hooks.onDone();
      return;
    }
    if (i > 0 && hooks && hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks && hooks.onTyping) hooks.onTyping(false);
      push(t, lines[i]);
      if (hooks && hooks.onMessage) hooks.onMessage(lines[i]);
      deliver(t, lines, i + 1, hooks);
    }, i === 0 ? 280 : 650 + Math.random() * 700);
  }

  /* 已读不回（私信同款）：上一轮没回，这一轮必回 */
  let dmLastSilent = false;
  H.contactReply = function (thread, text, hooks) {
    hooks = hooks || {};
    const conf = cfg();
    const rn = conf.rn || { on: true, pct: 0 };
    const silent = rn.on && !dmLastSilent && Math.random() * 100 < (rn.pct || 0);
    dmLastSilent = silent;
    if (silent) return;
    /* 动态私信走自己的节奏（设置里切到分开时） */
    const pace = (window.Y && window.Y.reply && window.Y.reply.paceFor) ? window.Y.reply.paceFor('dm', conf) : conf.pace;
    const wait = Math.max(700, span(pace.min, pace.max) * 1000);
    if (hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks.onTyping) hooks.onTyping(false);
      if (!thread || !Array.isArray(thread.msgs)) return;
      const maxB = Math.max(1, Math.min(5, Number(pace.bubbles) || 3));
      const n = 1 + Math.floor(Math.random() * maxB);
      const lines = [];
      for (let i = 0; i < n; i++) {
        let line = cardFor('dm');
        let guard = 0;
        while (lines.some(function (x) { return cardText(x) === cardText(line); }) && guard++ < 6) line = cardFor('dm');
        lines.push(line);
      }
      deliver(thread, lines, 0, hooks);
    }, wait);
  };

  /* 手动让 TA 主动发一条（动态私信顶栏的小星星） */
  H.contactPoke = function (id, hooks) {
    hooks = hooks || {};
    const t = id
      ? (H.S.sms || []).filter(function (x) { return x && x.id === id; })[0]
      : ensureThread();
    if (!t) return false;
    if (hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks.onTyping) hooks.onTyping(false);
      push(t, cardFor(t.ch === 'dm' ? 'dm' : 'sms'));
      if (hooks.onMessage) hooks.onMessage();
    }, 700 + Math.random() * 900);
    return true;
  };

  /* ---------------- 长时间没动静：TA 主动发一条 ---------------- */
  let pokeTimer = null;
  function pcfg() {
    try {
      if (H.relay && H.relay.load) return H.relay.load().proactive;
    } catch (e) {}
    return { on: true, pct: 60, idle: 3, min: 20, max: 45 };
  }
  /* 免打扰：TA 的定时主动消息让位（消息照常，只是不主动发） */
  function dndOn() {
    try { return !!(window.Y && window.Y.system && window.Y.system.isDnd && window.Y.system.isDnd()); }
    catch (e) { return false; }
  }
  /* 主动消息落在「最近说过话」的那条线：短信或动态私信，各自独立；私信还没聊过就不硬塞 */
  function activeThread() {
    const s = ensureThread();
    let d = null;
    try { d = ensureDmThread(); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.msgs) || !d.msgs.length) return s;
    const ls = s && s.msgs && s.msgs.length ? (Number(s.msgs[s.msgs.length - 1].at) || 0) : 0;
    const ld = Number(d.msgs[d.msgs.length - 1].at) || 0;
    return ld > ls ? d : s;
  }
  function maybePoke() {
    if (dndOn()) return;
    const c = pcfg();
    if (!c.on) return;
    const t = activeThread();
    if (!t || !Array.isArray(t.msgs)) return;
    const gap = Math.max(1, Number(c.idle) || 3) * 3600e3;
    const last = t.msgs[t.msgs.length - 1];
    if (last && Date.now() - (Number(last.at) || 0) < gap) return;
    if (pokeTimer) return;
    const lo = Math.max(5, Number(c.min) || 20);
    const hi = Math.max(lo, Number(c.max) || 45);
    pokeTimer = setTimeout(function () {
      pokeTimer = null;
      if (dndOn()) return;
      const cc = pcfg();
      if (!cc.on) return;
      const tt = activeThread();
      if (!tt || !Array.isArray(tt.msgs)) return;
      const l = tt.msgs[tt.msgs.length - 1];
      const g = Math.max(1, Number(cc.idle) || 3) * 3600e3;
      if (l && Date.now() - (Number(l.at) || 0) < g) return;
      if (Math.random() * 100 >= (Number(cc.pct) || 0)) return;
      push(tt, cardFor(tt.ch === 'dm' ? 'dm' : 'sms'));
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  /* 启动 + 监听聊天资料 / 身份变化 */
  try { ensureThread(); ensureDmThread(); } catch (e) {}
  window.addEventListener('yanio:identity', function () {
    try { ensureThread(); ensureDmThread(); } catch (e) {}
  });
  window.addEventListener('storage', function (e) {
    if (e && (e.key === 'yanio.chat.v1' || e.key === 'yanio.chat.style.v1')) {
      try { ensureThread(); ensureDmThread(); } catch (err) {}
    }
  });
  window.addEventListener('focus', function () {
    try { ensureThread(); ensureDmThread(); } catch (e) {}
  });
  setTimeout(maybePoke, 4000);
  setInterval(maybePoke, 5 * 60e3);
})();
