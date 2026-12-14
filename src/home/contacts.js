/* yanio · 桌面：联系人
   通讯录里只有聊天视图里的那位联系人：
   昵称取 yanio.chat.v1 的 profile.name，号码固定为站内的假号码 520，
   桌面通话、短信、动态私信都用这一份。

   聊天里建立 / 改名联系人后，这里会自动把同一个账号开进 S.sms：
   - 短信页读这一条会话；
   - 动态（黑X）私信也只显示这一条；
   - 两边都能收到 TA 的回复；长时间没动静时 TA 会主动发一条。 */
(function () {
  const H = window.Home;



  function chatData() {
    let d = null;
    try { d = window.Y.store.chat(); } catch (e) {}
    return d;
  }
  /* 桌面【设置 → 形象】里的通讯录昵称；留空就跟随聊天联系人昵称 */
  function styleName() {
    try {
      const st = JSON.parse(localStorage.getItem('yanio.chat.style.v1') || '{}');
      return String((st && st.smsName) || '').trim();
    } catch (e) { return ''; }
  }
  function profile() {
    const d = chatData();
    const p = (d && d.profile) || {};
    let st = {};
    try { st = JSON.parse(localStorage.getItem('yanio.chat.style.v1') || '{}') || {}; } catch (e) { st = {}; }
    /* 我：形象页 / 通讯录里改过的名字优先于聊天档案里默认的「用户」 */
    const a = String(p.me || '').trim(), b = String(st.me || '').trim();
    const me = (a && a !== '用户' && a !== '我' && a !== '序') ? a
      : (b && b !== '用户' && b !== '我' && b !== '序') ? b
      : (a || b || '用户');
    return {
      id: String(p.id || 'ta'),
      name: styleName() || String(p.name || '').trim() || '联系人',
      me: me
    };
  }

  H.contact = function () {
    const p = profile();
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

  /* ---------------- 在短信 / 动态里开账号 ---------------- */
  function ensureThread() {
    const c = H.contact();
    const d = chatData();
    if (!Array.isArray(H.S.sms)) H.S.sms = [];
    const cid = threadId(c);
    let t = H.S.sms.filter(function (x) { return x && x.id === cid; })[0];
    if (!t) {
      t = H.S.sms.filter(function (x) { return x && String(x.name || '').trim() === c.name; })[0];
    }
    let changed = false;
    if (!t) {
      /* 聊天资料还没建立时不抢先开一个「联系人」账号 */
      if (!(d && d.profile && (d.profile.name || d.profile.id))) return null;
      t = {
        id: cid,
        name: c.name,
        msgs: [{ from: 'them', text: '在的，怎么了？', at: Date.now() - 60000 }]
      };
      H.S.sms.unshift(t);
      changed = true;
    } else {
      if (!Array.isArray(t.msgs)) { t.msgs = []; changed = true; }
      if (t.name !== c.name) { t.name = c.name; changed = true; }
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
  function cardFor(text) {
    if (typeof H.smsCardFor === 'function') return H.smsCardFor(text);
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
      id: t.id, name: t.name,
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
        let line = cardFor(i === 0 ? text : '');
        let guard = 0;
        while (lines.some(function (x) { return cardText(x) === cardText(line); }) && guard++ < 6) line = cardFor('');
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
      push(t, cardFor(''));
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
  function maybePoke() {
    if (dndOn()) return;
    const c = pcfg();
    if (!c.on) return;
    const t = ensureThread();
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
      const tt = ensureThread();
      if (!tt || !Array.isArray(tt.msgs)) return;
      const l = tt.msgs[tt.msgs.length - 1];
      const g = Math.max(1, Number(cc.idle) || 3) * 3600e3;
      if (l && Date.now() - (Number(l.at) || 0) < g) return;
      if (Math.random() * 100 >= (Number(cc.pct) || 0)) return;
      push(tt, cardFor(''));
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  /* 启动 + 监听聊天资料变化 */
  try { ensureThread(); } catch (e) {}
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'yanio.chat.v1') {
      try { ensureThread(); } catch (err) {}
    }
  });
  window.addEventListener('focus', function () {
    try { ensureThread(); } catch (e) {}
  });
  setTimeout(maybePoke, 4000);
  setInterval(maybePoke, 5 * 60e3);
})();
