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
  /* 桌面 / 手机 / 其他标签同步 home 存储时，core.js 会整份替换 H.S；
     之前捕获的会话对象就脱离当前数据了。每次落消息前按 id 取回当前会话，
     避免回复写进旧对象、H.save 又保存新对象，导致「弹窗有了、点进去没有」。 */
  function resolveThread(t) {
    if (!t || !t.id) return t;
    const list = H.S && Array.isArray(H.S.sms) ? H.S.sms : null;
    if (!list) return t;
    for (let i = 0; i < list.length; i++) {
      const x = list[i];
      if (x && x.id === t.id) return x;
    }
    return t;
  }
  function push(t, item) {
    t = resolveThread(t);
    if (!t || !Array.isArray(t.msgs)) return;
    const m = item && typeof item === 'object' ? Object.assign({}, item) : { text: String(item == null ? '' : item) };
    m.from = 'them';
    m.at = Date.now();
    t.msgs.push(m);
    H.save();
    emit('yanio:contact-message', {
      id: t.id, name: t.name, at: m.at,
      from: m.from || 'them', kind: m.kind || '', sticker: m.sticker ? 1 : 0,
      pokeFmt: m.pokeFmt || '', pokeTpl: m.pokeTpl || '',
      img: String(m.img || m.src || '').trim(),
      text: m.text || (m.kind === 'image' ? '[图片]' : '')
    });
  }
  function deliver(t, lines, i, hooks) {
    t = resolveThread(t);
    if (!t || i >= lines.length) {
      if (hooks && hooks.onDone) hooks.onDone();
      return;
    }
    if (i > 0 && hooks && hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks && hooks.onTyping) hooks.onTyping(false);
      t = resolveThread(t);
      push(t, lines[i]);
      if (hooks && hooks.onMessage) hooks.onMessage(lines[i]);
      deliver(t, lines, i + 1, hooks);
    }, i === 0 ? 280 : 650 + Math.random() * 700);
  }

  /* ---------------- 偷拿手机：短信 / 私信发消息 + 动态点赞 / 评论 / 转推 / 发动态 ----------------
     配置读 yanio.reply.v1.steal；冷却写 yanio.chat.v1.meta.lastStealAt，三端共用。
     偷发落库仍是被用账号 + viaPhone，由小标写真实按键人。 */
  function stealRootCfg() {
    try {
      const R = window.Y && window.Y.reply;
      return (R && R.load ? R.load() : null);
    } catch (e) { return null; }
  }
  function lastStealAt() {
    const d = chatData();
    return Number(d && d.meta && d.meta.lastStealAt) || 0;
  }
  function markStealAt(ts) {
    try {
      const d = chatData();
      if (!d) return;
      d.meta = d.meta || {};
      d.meta.lastStealAt = Number(ts) || Date.now();
      const st = window.Y && window.Y.store;
      if (st && st.saveChat) st.saveChat(d);
      else localStorage.setItem('yanio.chat.v1', JSON.stringify(d));
    } catch (e) {}
  }
  function timeMs(v, unit, def) {
    try { if (window.Y && Y.util && Y.util.timeMs) return Y.util.timeMs(v, unit, def, 'min'); } catch (e) {}
    return Math.max(1, Number(v) || def) * 60e3;
  }
  function stealCoolMs(s) { return timeMs(s && s.cool, s && s.coolUnit, 20); }
  let stealTimerLast = null;
  function lastStealTimerAt() {
    if (stealTimerLast != null) return stealTimerLast;
    const d = chatData();
    stealTimerLast = Number(d && d.meta && d.meta.lastStealTimerAt) || 0;
    return stealTimerLast;
  }
  function markStealTimerAt(ts) {
    stealTimerLast = Number(ts) || Date.now();
    try {
      const d = chatData();
      if (!d) return;
      d.meta = d.meta || {};
      d.meta.lastStealTimerAt = stealTimerLast;
      const st = window.Y && window.Y.store;
      if (st && st.saveChat) st.saveChat(d);
      else localStorage.setItem('yanio.chat.v1', JSON.stringify(d));
    } catch (e) {}
  }

  function stealContactInfo() {
    const c = typeof H.contact === 'function' ? H.contact('moments') : null;
    if (!c) return null;
    return {
      c: c,
      cid: String(c.id || 'ta'),
      cname: String(c.name || '联系人').trim() || '联系人',
      /* 被用账号＝我；偷拿手机的动作都落在我的账号上，再用 viaSender 标真实按键人 */
      cme: String(c.me || '用户').trim() || '用户'
    };
  }
  function isContactPost(m, info) {
    return !!(m && m.by && (String(m.byId || '') === info.cid || String(m.by) === info.cname));
  }
  function byContact(x, info) {
    return !!(x && ((x.byId && String(x.byId) === info.cid) || String(x.by || '') === info.cname));
  }
  /* 联系人偷拿我手机留下的互动：账号是我的（旧数据可能还挂在联系人名下），真实按键人是联系人 */
  function isStealPlacement(x, info) {
    if (!x) return false;
    if (x.viaPhone && x.viaSender === 'contact') return true;
    return !!(x.viaPhone && x.viaSender !== 'user' && byContact(x, info));
  }
  function stealMomentPosts() {
    const info = stealContactInfo();
    if (!info) return { info: null, list: [] };
    const raw = H.S && Array.isArray(H.S.moments) ? H.S.moments : [];
    const own = [], other = [];
    raw.filter(function (m) { return m && !m.hidden; })
      .sort(function (a, b) { return (b.at || 0) - (a.at || 0); })
      .forEach(function (m) {
        if (isContactPost(m, info)) own.push(m);
        else if (!m.by) other.push(m);
      });
    return { info: info, list: own.concat(other) };
  }
  /* 找一条能偷点的动态：优先联系人自己的动态，没有再退回我的动态 */
  function findStealLikePost(snap, allowDone) {
    snap = snap || stealMomentPosts();
    if (!snap.info) return null;
    for (let i = 0; i < snap.list.length; i++) {
      const m = snap.list[i];
      const likes = Array.isArray(m.likes) ? m.likes : [];
      if (allowDone || !likes.some(function (l) { return byContact(l, snap.info) || isStealPlacement(l, snap.info); })) return m;
    }
    return null;
  }
  function findStealCommentPost(snap, allowDone) {
    snap = snap || stealMomentPosts();
    if (!snap.info) return null;
    for (let i = 0; i < snap.list.length; i++) {
      const m = snap.list[i];
      const cs = Array.isArray(m.comments) ? m.comments : [];
      if (allowDone || !cs.some(function (c) { return isStealPlacement(c, snap.info); })) return m;
    }
    return null;
  }
  function findStealRepostPost(snap, allowDone) {
    snap = snap || stealMomentPosts();
    if (!snap.info) return null;
    for (let i = 0; i < snap.list.length; i++) {
      const m = snap.list[i];
      const rs = Array.isArray(m.reposts) ? m.reposts : [];
      if (allowDone || !rs.some(function (r) { return byContact(r, snap.info) || isStealPlacement(r, snap.info); })) return m;
    }
    return null;
  }
  const STEAL_COMMENTS = [
    '这条我看了两遍。', '看到就停了一下。', '嗯，是我会说的话。', '写得真好。',
    '我也是这么想的。', '这句想记下来。', '有点喜欢这句。', '刚刚还在想这个。'
  ];
  const STEAL_POSTS = [
    '今天的风比昨天轻一点。', '刚忙完，坐下来歇了一会儿。',
    '想把这一刻记下来。', '看到一句话，觉得挺像今天。',
    '没什么大事，就是想说一声。'
  ];
  function pickStealComment() {
    return STEAL_COMMENTS[Math.floor(Math.random() * STEAL_COMMENTS.length)];
  }
  function stealPostText(allowDup) {
    const info = stealContactInfo();
    if (!info) return '';
    const out = [];
    const posts = H.S && Array.isArray(H.S.moments) ? H.S.moments : [];
    posts.forEach(function (m) {
      if (m && !m.by && !m.viaPhone && m.text) out.push(String(m.text).trim());
    });
    try {
      const M = window.Y && window.Y.materials;
      const cd = chatData() || {};
      const id = (cd.profile && cd.profile.id) || 'ta';
      if (M && M.invalidate) M.invalidate();
      let cards = M && M.pool ? (M.pool(id, 'import.主字卡') || []) : [];
      if (!cards.length && M && M.pool) cards = M.pool(id, 'reply.通用') || [];
      cards.forEach(function (x) {
        if (!x || x.src) return;
        const t = String(x.text || x.title || x.name || '').trim();
        if (t) out.push(t);
      });
    } catch (e) {}
    STEAL_POSTS.forEach(function (t) { out.push(t); });
    const existing = {};
    posts.forEach(function (m) {
      const t = String((m && m.text) || '').trim();
      if (t) existing[t] = 1;
    });
    const clean = out.filter(function (t) {
      return t && t.length <= 160 && !existing[String(t).trim()];
    });
    let pool = clean;
    if (!pool.length && allowDup) {
      pool = out.filter(function (t) { return t && t.length <= 160; });
    }
    if (!pool.length) return '';
    return pool[Math.floor(Math.random() * pool.length)].slice(0, 160);
  }
  function stealMomentActions(snap, s) {
    snap = snap || stealMomentPosts();
    const acts = [];
    if (s.like !== false && findStealLikePost(snap)) acts.push('like');
    if (s.comment !== false && findStealCommentPost(snap)) acts.push('comment');
    if (s.repost !== false && findStealRepostPost(snap)) acts.push('repost');
    if (s.post !== false && stealPostText()) acts.push('post');
    return acts;
  }
  H.stealLikeReady = function () {
    const cfg = stealRootCfg();
    const s = (cfg && cfg.steal) || {};
    return s.like !== false && !!findStealLikePost();
  };
  H.stealMomentReady = function () {
    const cfg = stealRootCfg();
    const s = (cfg && cfg.steal) || {};
    if (!s.on) return false;
    return stealMomentActions(null, s).length > 0;
  };
  H.stealMomentFromPhone = function (opts) {
    opts = opts || {};
    try {
      if (dndOn()) return '';
      const cfg = stealRootCfg();
      const s = (cfg && cfg.steal) || {};
      if (!s.on) return '';
      if (!opts.force) {
        const last = lastStealAt();
        if (last && Date.now() - last < stealCoolMs(s)) return '';
      }
      const snap = stealMomentPosts();
      if (!snap.info) return '';
      const isForced = !!(opts.force && opts.action);
      let action;
      if (isForced) {
        const key = opts.action;
        if (key !== 'like' && key !== 'comment' && key !== 'repost' && key !== 'post') return '';
        if (s[key] === false) return '';
        if (key === 'post') {
          if (!stealPostText(true)) return '';
        } else {
          const target = key === 'like' ? findStealLikePost(snap, true)
            : key === 'comment' ? findStealCommentPost(snap, true)
            : findStealRepostPost(snap, true);
          if (!target) return '';
        }
        action = key;
      } else {
        const acts = stealMomentActions(snap, s);
        if (!acts.length) return '';
        action = acts.indexOf(opts.action) >= 0 ? opts.action : acts[Math.floor(Math.random() * acts.length)];
      }
      const info = snap.info;
      const at = Date.now();
      let post = null;
      if (action === 'like') {
        post = findStealLikePost(snap, isForced);
        if (!post) return '';
        post.likes = Array.isArray(post.likes) ? post.likes : [];
        const ex = isForced ? post.likes.filter(function (l) { return isStealPlacement(l, info); })[0] : null;
        if (ex) {
          ex.by = info.cme; delete ex.byId; ex.at = at; ex.viaPhone = 1; ex.viaSender = 'contact';
        } else {
          post.likes.push({ by: info.cme, at: at, viaPhone: 1, viaSender: 'contact' });
        }
      } else if (action === 'comment') {
        post = findStealCommentPost(snap, isForced);
        if (!post) return '';
        post.comments = Array.isArray(post.comments) ? post.comments : [];
        post.comments.push({
          id: H.uid ? H.uid('c') : ('c' + at),
          by: info.cme, me: true,
          text: pickStealComment(), at: at, viaPhone: 1, viaSender: 'contact'
        });
      } else if (action === 'repost') {
        post = findStealRepostPost(snap, isForced);
        if (!post) return '';
        post.reposts = Array.isArray(post.reposts) ? post.reposts : [];
        const ex = isForced ? post.reposts.filter(function (r) { return isStealPlacement(r, info); })[0] : null;
        if (ex) {
          ex.by = info.cme; delete ex.byId; ex.at = at; ex.viaPhone = 1; ex.viaSender = 'contact';
        } else {
          post.reposts.push({ by: info.cme, at: at, viaPhone: 1, viaSender: 'contact' });
        }
      } else if (action === 'post') {
        const text = stealPostText(isForced);
        if (!text) return '';
        const id = H.uid ? H.uid('m') : ('m' + at);
        post = { id: id, text: text, at: at, viaPhone: 1, viaSender: 'contact' };
        H.S.moments = Array.isArray(H.S.moments) ? H.S.moments : [];
        H.S.moments.unshift(post);
      } else {
        return '';
      }
      H.save();
      markStealAt(at);
      emit('yanio:social', { at: at, stealMoment: action, postId: post && post.id });
      return action;
    } catch (e) { return ''; }
  };
  H.stealLikeFromPhone = function (opts) {
    return H.stealMomentFromPhone(Object.assign({}, opts || {}, { action: 'like' })) === 'like';
  };
  /* 手动测试：立刻在某条短信 / 私信会话里偷发一条（不占冷却检查，但会写冷却） */
  H.stealMessageNow = function (channel) {
    try {
      if (dndOn()) return { ok: false, reason: 'dnd' };
      const R = window.Y && window.Y.reply;
      const cfg = R && R.load ? R.load() : null;
      const s = (cfg && cfg.steal) || {};
      if (!s.on) return { ok: false, reason: 'off' };
      const thread = channel === 'dm' ? ensureDmThread() : ensureThread();
      if (!thread || !Array.isArray(thread.msgs)) return { ok: false, reason: 'empty' };
      const cd = chatData() || {};
      const fake = { profile: cd.profile || {}, messages: thread.msgs };
      let picked = null;
      try { picked = R.pickSteal ? R.pickSteal(fake, cfg) : null; } catch (e) { picked = null; }
      if (!picked || !picked.item) return { ok: false, reason: 'empty' };
      const rec = R.makeStealRecord(picked.item) || null;
      if (!rec) return { ok: false, reason: 'empty' };
      rec.from = 'me';
      rec.viaPhone = 1;
      rec.at = Date.now();
      const cur = resolveThread(thread);
      cur.msgs.push(rec);
      H.save();
      markStealAt(rec.at);
      emit('yanio:contacts-changed', { id: cur.id, name: cur.name });
      return { ok: true, channel: channel === 'dm' ? 'dm' : 'sms', item: rec };
    } catch (e) { return { ok: false, reason: 'err' }; }
  };

  /* 回完话 / 发动态 / 打开动态 / 定时：按概率偷一次（当前会话偷发或动态操作） */
  H.maybeStealPhone = function (thread, channel, onSteal) {
    const hasThread = !!(thread && Array.isArray(thread.msgs));
    const R = window.Y && window.Y.reply;
    if (!R || !R.pickSteal || !R.makeStealRecord) return false;
    const cfg = R.load ? R.load() : null;
    const s = (cfg && cfg.steal) || {};
    if (!s.on || dndOn()) return false;
    const isTimer = channel === 'timer';
    if (isTimer && s.timerOn === false) return false;
    const last = lastStealAt();
    if (last && Date.now() - last < stealCoolMs(s)) return false;
    const pctRaw = isTimer ? s.timerPct : s.pct;
    const pct = isFinite(Number(pctRaw)) ? Number(pctRaw) : (Number(s.pct) || 0);
    if (!(pct > 0 && Math.random() * 100 < pct)) return false;
    let picked = null;
    if (hasThread) {
      const cd = chatData() || {};
      const fake = { profile: cd.profile || {}, messages: thread.msgs };
      try { picked = R.pickSteal(fake, cfg); } catch (e) { picked = null; }
    }
    const canMsg = !!(picked && picked.item);
    const canMoment = !!(H.stealMomentReady && H.stealMomentReady());
    if (!canMsg && !canMoment) return false;
    const doMoment = canMoment && (!canMsg || Math.random() < 0.5);
    setTimeout(function () {
      try {
        if (dndOn()) return;
        const cfg2 = R.load ? R.load() : cfg;
        const s2 = (cfg2 && cfg2.steal) || {};
        if (!s2.on) return;
        const last2 = lastStealAt();
        if (last2 && Date.now() - last2 < stealCoolMs(s2)) return;
        if (doMoment) {
          const act = H.stealMomentFromPhone ? H.stealMomentFromPhone() : '';
          if (act && typeof onSteal === 'function') {
            try { onSteal(hasThread ? thread : null, null, 'moment:' + act); } catch (e) {}
          }
          return;
        }
        if (!canMsg || !hasThread) return;
      const rec = R.makeStealRecord(picked.item) || null;
      if (!rec) return;
      rec.from = 'me';
      rec.viaPhone = 1;
      rec.at = Date.now();
      const cur = resolveThread(thread);
      cur.msgs.push(rec);
      H.save();
      markStealAt(rec.at);
      if (typeof onSteal === 'function') { try { onSteal(cur, rec, 'msg'); } catch (e) {} }
      } catch (e) {}
    }, 1200 + Math.random() * 2400);
    return true;
  };

  /* 已读不回（私信同款）：上一轮没回，这一轮必回 */
  let dmLastSilent = false;
  H.contactReply = function (thread, text, hooks) {
    hooks = hooks || {};
    const conf = cfg();
    const rn = conf.rn || { on: true, pct: 0 };
    const silent = rn.on && !dmLastSilent && Math.random() * 100 < (rn.pct || 0);
    dmLastSilent = silent;
    if (silent) return;
    const poke = !!(conf.poke && conf.poke.on && Math.random() * 100 < Number(conf.poke.pct || 0));
    /* 动态私信走自己的节奏（设置里切到分开时） */
    const pace = (window.Y && window.Y.reply && window.Y.reply.paceFor) ? window.Y.reply.paceFor('dm', conf) : conf.pace;
    let wait = Math.max(700, span(pace.min, pace.max) * 1000);
    if (poke) wait = Math.min(wait, 4200);
    if (hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks.onTyping) hooks.onTyping(false);
      thread = resolveThread(thread);
      if (!thread || !Array.isArray(thread.msgs)) return;
      if (poke && typeof H.smsPokeFor === 'function') {
        const pk = H.smsPokeFor('dm', conf);
        const prevDone2 = hooks && hooks.onDone;
        const pokeHooks = Object.assign({}, hooks, {
          onDone: function () {
            if (typeof prevDone2 === 'function') { try { prevDone2(); } catch (e) {} }
            if (typeof H.maybeStealPhone === 'function') {
              H.maybeStealPhone(thread, 'dm', function (t) {
                if (t && typeof H.refreshDmThread === 'function') {
                  try { H.refreshDmThread(t); } catch (e) {}
                }
              });
            }
          }
        });
        deliver(thread, [pk], 0, pokeHooks);
        return;
      }
      const maxB = Math.max(1, Math.min(5, Number(pace.bubbles) || 3));
      const n = 1 + Math.floor(Math.random() * maxB);
      const lines = [];
      for (let i = 0; i < n; i++) {
        let line = cardFor('dm');
        let guard = 0;
        while (lines.some(function (x) { return cardText(x) === cardText(line); }) && guard++ < 6) line = cardFor('dm');
        lines.push(line);
      }
      const prevDone = hooks && hooks.onDone;
      const nextHooks = Object.assign({}, hooks, {
        onDone: function () {
          if (typeof prevDone === 'function') { try { prevDone(); } catch (e) {} }
          if (typeof H.maybeStealPhone === 'function') {
            H.maybeStealPhone(thread, 'dm', function (t) {
              if (t && typeof H.refreshDmThread === 'function') {
                try { H.refreshDmThread(t); } catch (e) {}
              }
            });
          }
        }
      });
      deliver(thread, lines, 0, nextHooks);
    }, wait);
  };

  /* 手动让 TA 主动发一条（动态私信顶栏的小星星） */
  H.contactPoke = function (id, hooks) {
    hooks = hooks || {};
    let t = id
      ? (H.S.sms || []).filter(function (x) { return x && x.id === id; })[0]
      : ensureThread();
    if (!t) return false;
    if (hooks.onTyping) hooks.onTyping(true);
    setTimeout(function () {
      if (hooks.onTyping) hooks.onTyping(false);
      t = resolveThread(t);
      if (!t || !Array.isArray(t.msgs)) return;
      push(t, cardFor(t.ch === 'dm' ? 'dm' : 'sms'));
      if (hooks.onMessage) hooks.onMessage();
    }, 700 + Math.random() * 900);
    return true;
  };

  /* ---------------- 安静一阵子：TA 主动发一条 ----------------
     间隔是「距上次消息多久」的随机区间，单位可选秒 / 分钟 / 小时，默认 1~10 分钟。
     到点按概率掷一次；没掷中就再等一轮随机间隔。 */
  let pokeTimer = null;
  let pokeArmed = 0;
  let pokePlan = { key: '', sig: '', due: 0 };
  function pcfg() {
    try {
      if (H.relay && H.relay.load) return H.relay.load().proactive;
    } catch (e) {}
    return { on: true, pct: 30, min: 1, max: 10, unit: 'min' };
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
  function proGapMs(c) {
    const unit = (c && c.unit && ({ s: 1, min: 60, h: 3600 })[c.unit]) ? c.unit : 'min';
    const k = unit === 's' ? 1000 : unit === 'h' ? 3600000 : 60000;
    const lo = Math.max(1, Number(c.min) || 1);
    const hi = Math.max(lo, Number(c.max) || lo);
    return (lo + Math.random() * (hi - lo)) * k;
  }
  function clearPokeTimer() {
    if (pokeTimer) { clearTimeout(pokeTimer); pokeTimer = null; }
    pokeArmed = 0;
  }
  function armPokeTimer(ms) {
    clearPokeTimer();
    const wait = Math.max(1000, Math.min(48 * 3600e3, Number(ms) || 0));
    pokeArmed = pokePlan.due;
    pokeTimer = setTimeout(function () {
      pokeTimer = null;
      pokeArmed = 0;
      pokeTick();
    }, wait);
  }
  function maybePoke() {
    if (dndOn()) { clearPokeTimer(); pokePlan = { key: '', sig: '', due: 0 }; return; }
    const c = pcfg();
    if (!c.on) { clearPokeTimer(); pokePlan = { key: '', sig: '', due: 0 }; return; }
    const t = activeThread();
    if (!t || !Array.isArray(t.msgs)) return;
    const last = t.msgs[t.msgs.length - 1];
    const lastAt = last ? (Number(last.at) || 0) : 0;
    const key = String(t.id || '') + ':' + lastAt;
    const sig = [c.unit || 'min', c.min, c.max].join('|');
    const now = Date.now();
    if (pokePlan.key !== key || pokePlan.sig !== sig || !pokePlan.due) {
      let due = (lastAt || now) + proGapMs(c);
      /* 刚打开页面 / 回前台时早就过了点：重新等一轮随机间隔，不立刻补发 */
      if (due <= now + 1000) due = now + proGapMs(c);
      pokePlan = { key: key, sig: sig, due: due };
    }
    const remain = pokePlan.due - now;
    if (pokeTimer) {
      /* 已有定时器：重排了到点时刻（新消息 / 改了设置 / 过了点）就重新定时 */
      if (pokeArmed !== pokePlan.due) armPokeTimer(remain);
      return;
    }
    armPokeTimer(remain);
  }
  function pokeTick() {
    if (dndOn()) { pokePlan = { key: '', sig: '', due: 0 }; return; }
    const c = pcfg();
    if (!c.on) { pokePlan = { key: '', sig: '', due: 0 }; return; }
    const t = activeThread();
    if (!t || !Array.isArray(t.msgs)) return;
    const last = t.msgs[t.msgs.length - 1];
    const lastAt = last ? (Number(last.at) || 0) : 0;
    const key = String(t.id || '') + ':' + lastAt;
    const sig = [c.unit || 'min', c.min, c.max].join('|');
    const now = Date.now();
    if (pokePlan.key !== key || pokePlan.sig !== sig) {
      /* 等待期间来了新消息或改了设置：按新状态重新算间隔 */
      maybePoke();
      return;
    }
    if (now < pokePlan.due) {
      armPokeTimer(pokePlan.due - now);
      return;
    }
    if (Math.random() * 100 < (Number(c.pct) || 0)) {
      pokePlan = { key: '', sig: '', due: 0 };
      push(t, cardFor(t.ch === 'dm' ? 'dm' : 'sms'));
      return;
    }
    /* 没掷中：再等一轮随机间隔 */
    pokePlan = { key: key, sig: sig, due: now + proGapMs(c) };
    armPokeTimer(pokePlan.due - now);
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
    try { maybePoke(); } catch (e) {}
  });
  setTimeout(maybePoke, 4000);
  setInterval(maybePoke, 15e3);
  /* 页面隐藏较久再回来：主动消息重新等一轮，不按旧到点时刻立刻补发 */
  let pokeHiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pokeHiddenAt = Date.now(); return; }
    if (pokeHiddenAt && Date.now() - pokeHiddenAt > 30e3) {
      clearPokeTimer();
      pokePlan = { key: '', sig: '', due: 0 };
      try { maybePoke(); } catch (e) {}
    }
    pokeHiddenAt = 0;
  });
  /* 定时随机偷拿手机（冷却与概率照设置；没会话也能偷动态） */
  function stealTimerTick() {
    try {
      const cfg = stealRootCfg();
      const s = (cfg && cfg.steal) || {};
      if (!s.on || s.timerOn === false || dndOn()) return false;
      const gapMs = timeMs(s.timerMin, s.timerMinUnit, 30);
      const now = Date.now();
      const last = lastStealTimerAt();
      if (!last) { markStealTimerAt(now); return false; }
      if (now - last < gapMs) return false;
      markStealTimerAt(now);
      return H.maybeStealPhone(null, 'timer');
    } catch (e) { return false; }
  }
  H.stealTimerTick = stealTimerTick;
  /* 每秒检查一次：到间隔就触发，设置改动 1 秒内生效（不重复解析聊天大存档） */
  setInterval(stealTimerTick, 1000);
})();
