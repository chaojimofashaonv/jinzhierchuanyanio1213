/* yanio · 桌面：动态社交
   联系人（聊天视图里那一位）会主动发动态，也会给我发的动态点赞 / 评论。
   概率与节奏读 Y.momentsConfig（桌面【设置 → 动态】，口径同言字卡【朋友圈设置】）。
   待触发的互动存 yanio.x.social.v1，页面关掉再打开会按时间补齐，不会因为等待而丢掉。 */
(function () {
  const H = window.Home;
  const U = (window.Y && window.Y.util) || {};
  const KEY = 'yanio.x.social.v1';

  const MOMENT_PATHS = ['moments.日常', 'moments.外出', 'moments.工作', 'moments.兴趣', 'moments.休息', 'moments.特别'];
  const SHOT_CAPTION_PATHS = ['moments.截图配文'];

  const FALLBACK_POSTS = [
    '今天过得还行。', '刚忙完，坐了一会儿。', '外面天色不错。',
    '把想做的事做完了。', '今天想早点睡。'
  ];
  /* 字卡素材模块不可用时的评论兜底短句；可用时评论从字卡库「聊天 → 主字卡」抽，
     颜文字 / emoji 只按评论概率在句后补一张，图片 / 表情包不参与评论文字 */
  const COMMENTS = [
    '这句我看了两遍。', '嗯，我看到了。', '今天也这样想。', '说得好。',
    '抱抱。', '我懂这种感觉。', '下次带上我。', '记得早点休息。',
    '看到就笑了。', '有点喜欢这句。', '我也是。', '刚刚还在想这个。',
    '好想也去看看。', '真好啊。', '这条我收下了。', '留个脚印。'
  ];
  const EMOJI = ['🌙', '☕️', '🌿', '🐈', '✨', '🫧', '🌤️', '📖', '🍂'];
  const KAOMOJI = ['（´▽｀）', '(￣▽￣)', '(・ω・)', '(｡･ω･｡)', '(๑•̀ㅂ•́)و'];

  const FALLBACK_CFG = {
    postEnabled: true, publishProbability: 35, dailyMaxMoments: 2,
    minPublishIntervalMin: 90, maxPublishIntervalMin: 480, publishCooldownMin: 60,
    useKaomojiProb: 20, useEmojiProb: 20,
    postMomentCardProb: 30, postChatCardProb: 70, postImageProb: 35, postImageMax: 3,
    shotMomentCardProb: 20, shotChatCardProb: 30, shotImageProb: 30, shotImageMax: 2, shotShotsMax: 2,
    likeProbability: 70, likeMinSec: 2, likeMaxSec: 120,
    taCommentOnMyPostProbability: 70, commentMinSec: 1, commentMaxSec: 60,
    useKaomojiInComment: 15, useEmojiInComment: 15,
    privateAccount: false, defaultVisibility: 'all',
    shotEnabled: true, shotChatProb: 10, shotSmsProb: 8, shotDmProb: 8,
    shotCooldownMin: 45, shotDailyMax: 3, shotMinSec: 5, shotMaxSec: 60
  };

  /* 截图发出来的配文兜底：字卡库不可用时才用 */
  const SHOT_CAPTIONS = [
    '这条我要存下来。', '刚收到的，放在这里。', '笑死，截图了。',
    '今天最想留下的一句。', '不许删。', '看到的时候愣了一下。',
    '就……留着吧。', '截图留个纪念。', '这条值得单独发一次。'
  ];

  function conf() {
    const C = window.Y && window.Y.momentsConfig;
    return C ? C.load() : FALLBACK_CFG;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function chance(pct) { return Math.random() * 100 < Number(pct); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function dayKey(ts) {
    if (U.dayKey) return U.dayKey(ts);
    const d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function tomorrowAt(now) {
    const d = new Date(now || Date.now());
    d.setDate(d.getDate() + 1);
    d.setHours(8, 0, 0, 0);
    return d.getTime() + rnd(0, 15 * 3600e3);
  }
  /* 句后追加颜文字 / emoji：按评论或发圈各自的概率，从字卡库「聊天 → 颜文字 / emoji」抽；
     图片 / 表情包不是文字卡，不混进正文；字卡素材模块不可用时才退回内置数组。 */
  function decorate(text, c, inComment, id) {
    let out = String(text || '').trim();
    if (!out) return '';
    const kaoPct = inComment ? c.useKaomojiInComment : c.useKaomojiProb;
    const emojiPct = inComment ? c.useEmojiInComment : c.useEmojiProb;
    if (chance(Number(kaoPct) || 0)) {
      const kao = pickText(id, ['import.颜文字'], KAOMOJI, []);
      if (kao) out += ' ' + kao;
    }
    if (chance(Number(emojiPct) || 0)) {
      const emo = pickText(id, ['import.emoji'], EMOJI, []);
      if (emo) out += ' ' + emo;
    }
    return out.slice(0, 160);
  }
  /* 评论 / 回复评论：正文从字卡库「聊天 → 主字卡」抽（系统回复预设 + 自行添加主字卡），
     颜文字 / emoji 按「评论 emoji / 评论颜文字」概率从字卡库对应分类补一张。 */
  function commentText(id, c, used) {
    const main = pickText(id, chatCardPaths(), COMMENTS, used);
    if (!main) return '';
    return decorate(main, c, true, id);
  }
  function recentCommentTexts(post) {
    const out = [];
    if (post && Array.isArray(post.comments)) {
      post.comments.slice(-8).forEach(function (x) {
        if (x && x.text) out.push(String(x.text));
      });
    }
    return out;
  }

  /* ---------------- 联系人（动态及私信这一套身份） ---------------- */
  function identView() {
    try {
      if (window.Y && window.Y.store && window.Y.store.identity) return window.Y.store.identity.get('moments');
    } catch (e) {}
    return null;
  }
  function myName() {
    const v = identView();
    if (v && v.me) return String(v.me);
    try {
      const d = window.Y && window.Y.store && window.Y.store.chat();
      const me = d && d.profile && d.profile.me;
      if (me && me !== '用户' && me !== '我' && me !== '序') return String(me);
    } catch (e) {}
    return 'yanio';
  }
  function contact() {
    try {
      const d = window.Y && window.Y.store && window.Y.store.chat();
      const p = d && d.profile;
      if (!p || !(p.name || p.id)) return null;
      const v = identView();
      return {
        id: String(p.id || 'ta'),
        name: String((v && v.peer) || p.name || '').trim() || '联系人'
      };
    } catch (e) {}
    return null;
  }

  /* 横幅点进来直接落到动态；已经开着就不重开面板，保留滚动位置 */
  function openMomentsFromBanner() {
    const H = window.Home;
    if (!H) return;
    if (H.current === 'moments') return;
    try { if (window.YanioShell) window.YanioShell.home(); } catch (e) {}
    if (H.openApp) H.openApp('moments');
  }

  /* 发圈 / 评论通知：control.js 比本文件后加载，慢网下开机第一波 flush
     可能赶在 Y.system.notify 挂上之前，不能吞掉（用户看到的就是「没弹窗」）。
     没有接口就每 300ms 再试，最多约 9 秒。 */
  function notifySocial(by, body, at, tries) {
    const sys = window.Y && window.Y.system;
    if (sys && typeof sys.notify === 'function') {
      try {
        sys.notify('social', String(by || '联系人'), body, {
          action: openMomentsFromBanner, at: Number(at) || Date.now()
        });
      } catch (e) {}
      return;
    }
    if ((tries || 0) < 30) setTimeout(function () { notifySocial(by, body, at, (tries || 0) + 1); }, 300);
  }

  /* ---------------- 待触发队列 + 下一条动态的时间 ---------------- */
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const pending = Array.isArray(raw.pending) ? raw.pending.filter(function (e) {
          return e && typeof e.kind === 'string' && isFinite(Number(e.due));
        }) : [];
        const next = {};
        if (raw.next && typeof raw.next === 'object') {
          Object.keys(raw.next).forEach(function (k) {
            if (isFinite(Number(raw.next[k]))) next[k] = Number(raw.next[k]);
          });
        }
        return { v: 2, pending: pending, next: next, lastShotAt: Number(raw.lastShotAt) || 0 };
      }
    } catch (e) {}
    return { v: 2, pending: [], next: {}, lastShotAt: 0 };
  }
  let state = load();
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 2,
        pending: state.pending.slice(-120),
        next: state.next,
        lastShotAt: Number(state.lastShotAt) || 0
      }));
    } catch (e) {}
  }

  function emit() {
    try {
      window.dispatchEvent(new CustomEvent('yanio:social', { detail: { at: Date.now() } }));
    } catch (e) {}
  }

  function queue(ev) {
    if (!ev || !isFinite(Number(ev.due))) return;
    ev.due = Number(ev.due);
    if (!ev.id) ev.id = H.uid('se');
    state.pending.push(ev);
    if (state.pending.length > 120) state.pending = state.pending.slice(-120);
  }

  function postById(id) {
    return (H.S.moments || []).filter(function (m) { return m && m.id === id; })[0] || null;
  }
  /* 事件里的图片：新格式 photos 数组，兼容旧的单张 photo */
  function eventPhotos(ev) {
    const raw = [];
    if (ev && Array.isArray(ev.photos)) ev.photos.forEach(function (s) { raw.push(s); });
    if (ev && ev.photo) raw.unshift(ev.photo);
    const out = [];
    raw.forEach(function (s) {
      s = String(s || '');
      if (s && out.indexOf(s) < 0 && out.length < 9) out.push(s);
    });
    return out;
  }
  function normalizeShot(ev, shot) {
    if (!shot || !Array.isArray(shot.msgs) || !shot.msgs.length) return null;
    const msgs = shot.msgs.slice(0, 6).map(function (x) {
      const kind = x && ['sticker', 'voice', 'image'].indexOf(x.kind) >= 0 ? x.kind : 'text';
      const out = {
        from: x && x.from === 'ta' ? 'ta' : 'me',
        kind: kind,
        text: String((x && x.text) || '').slice(0, 120),
        at: Number(x && x.at) || Number(shot.at) || ev.due
      };
      if (kind === 'voice') out.dur = Math.max(1, Number(x && x.dur) || 4);
      /* 图片 / 图片表情包：保留原图引用（mref 或 dataURL），渲染时再取地址 */
      if ((kind === 'image' || kind === 'sticker') && x && x.img) {
        const img = shotImgRef(x.img);
        if (img) out.img = img;
      }
      /* 引用消息：保留引用文本与引用图片 / 表情包缩略图（雪迹图等） */
      if (x && x.quote && typeof x.quote === 'object' && (x.quote.text || x.quote.img)) {
        const q = {
          from: x.quote.from === 'me' ? 'me' : 'ta',
          kind: x.quote.kind === 'image' || x.quote.img ? 'image' : 'text',
          text: String(x.quote.text || '').slice(0, 120)
        };
        if (x.quote.img) {
          const qimg = shotImgRef(x.quote.img);
          if (qimg) q.img = qimg;
        }
        if (x.quote.sticker) q.sticker = 1;
        if (x.quote.viaPhone) q.viaPhone = 1;
        if (x.quote.fwdVia) q.fwdVia = String(x.quote.fwdVia).slice(0, 20);
        if (q.text || q.img) out.quote = q;
      }
      return out;
    }).filter(function (x) { return x.kind !== 'text' || x.text; });
    if (!msgs.length) return null;
    return {
      source: shot.source === 'sms' ? 'sms' : shot.source === 'dm' ? 'dm' : 'chat',
      at: Number(shot.at) || ev.due,
      msgs: msgs,
      look: shot.look && typeof shot.look === 'object' ? shot.look : null
    };
  }

  /* 联系人用自己的账号给自己的动态追加一条评论（不是偷拿手机） */
  function queueSelfComment(post, ev) {
    if (!post || !post.by) return;
    const c = conf();
    const pct = Number(c.selfCommentProbability);
    if (!(pct > 0)) return;
    if (!ev.test && !chance(pct)) return;
    const text = commentText(ev.byId || (post && post.byId) || (contact() && contact().id), c, recentCommentTexts(post));
    if (!text) return;
    const lo = Math.max(1, Number(c.selfCommentMinSec) || 10);
    const hi = Math.max(lo, Number(c.selfCommentMaxSec) || lo);
    const base = ev.test ? Date.now() : Math.max(Number(ev.due) || Date.now(), Date.now());
    const due = ev.test ? base + 700 : base + rnd(lo, hi) * 1000;
    queue({
      kind: 'comment', postId: post.id, by: ev.by, byId: ev.byId,
      text: text, selfComment: 1, due: due, test: ev.test ? 1 : 0
    });
    save();
    schedule();
  }

  /* 把到时间的互动写进动态数据 */
  function apply(ev) {
    if (ev.kind === 'post') {
      if (!ev.text) return false;
      const post = {
        id: H.uid(ev.test ? 'test' : 'm'),
        text: String(ev.text).slice(0, 160),
        at: ev.due,
        by: ev.by,
        byId: ev.byId
      };
      const photos = eventPhotos(ev);
      if (photos.length) {
        post.photo = photos[0];
        if (photos.length > 1) post.photos = photos;
      }
      H.S.moments.unshift(post);
      /* 联系人自己发的动态：按设置概率在过一阵后从用户这边隐藏 / 删除；
         内容仍留在共享数据里（软隐藏），联系人手机里照样看得到 */
      if (ev.by && !ev.test) {
        const c = conf();
        if (chance(Number(c.hideProbability) || 0)) {
          const lo = Math.max(1, Number(c.hideAfterMin) || 1);
          const hi = Math.max(lo, Number(c.hideAfterMax) || lo);
          queue({
            kind: 'vanish', postId: post.id, by: ev.by, byId: ev.byId,
            mode: Math.random() < 0.5 ? 'hide' : 'delete',
            due: Number(ev.due || Date.now()) + rnd(lo, hi) * 60000
          });
        }
      }
      H.save();
      queueSelfComment(post, ev);
      return true;
    }
    if (ev.kind === 'vanish') {
      const m = postById(ev.postId);
      if (!m || !m.by || m.hidden) return false;
      m.hidden = 1;
      m.hiddenMode = ev.mode === 'delete' ? 'delete' : 'hide';
      m.hiddenAt = Number(ev.due) || Date.now();
      H.save();
      return true;
    }
    if (ev.kind === 'shot') {
      const rawShots = Array.isArray(ev.shots) && ev.shots.length ? ev.shots : (ev.shot ? [ev.shot] : []);
      const shots = rawShots.map(function (s) { return normalizeShot(ev, s); }).filter(Boolean);
      if (!shots.length) return false;
      const shotPost = {
        id: H.uid(ev.test ? 'test' : 'm'),
        text: String(ev.text || '').slice(0, 160),
        at: ev.due,
        by: ev.by,
        byId: ev.byId,
        shot: shots[0]
      };
      if (shots.length > 1) {
        shotPost.shots = shots;
        /* 旧字段保留第一张给旧读取方；look 快照只在 shots[0] 里存一份，避免壁纸 dataURL 重复膨胀 */
        shotPost.shot = Object.assign({}, shots[0], { look: null });
      }
      const photos = eventPhotos(ev);
      if (photos.length) {
        shotPost.photo = photos[0];
        if (photos.length > 1) shotPost.photos = photos;
      }
      H.S.moments.unshift(shotPost);
      if (ev.saveAlbum) { try { saveShotToAlbum(ev); } catch (e) {} }
      H.save();
      queueSelfComment(shotPost, ev);
      return true;
    }
    const m = postById(ev.postId);
    if (!m) return false;
    if (ev.kind === 'like') {
      /* 点赞只发生在我的动态下面 */
      if (m.by) return false;
      m.likes = Array.isArray(m.likes) ? m.likes : [];
      if (m.likes.some(function (l) { return l && l.by === ev.by; })) return false;
      m.likes.push({ by: ev.by, at: ev.due });
      H.save();
      return true;
    }
    if (ev.kind === 'comment') {
      const text = String(ev.text || '').slice(0, 120);
      if (!text) return false;
      m.comments = Array.isArray(m.comments) ? m.comments : [];
      if (m.comments.some(function (c) { return c && c.by === ev.by && c.at === ev.due; })) return false;
      const cmt = {
        id: H.uid ? H.uid('c') : ('c' + ev.due),
        by: ev.by, byId: ev.byId, text: text, at: ev.due
      };
      /* 回我的评论：写上回复对象和原评论摘录，动态里能看出回的是哪一条 */
      if (ev.to) cmt.to = String(ev.to);
      if (ev.toId) cmt.toId = String(ev.toId);
      if (ev.toText) cmt.toText = String(ev.toText).slice(0, 40);
      m.comments.push(cmt);
      H.save();
      return true;
    }
    return false;
  }

  let timer = 0;
  function schedule() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!state.pending.length) return;
    let next = Infinity;
    state.pending.forEach(function (e) {
      const d = Number(e.due) || 0;
      if (d < next) next = d;
    });
    const wait = Math.max(40, next - Date.now() + 20);
    timer = setTimeout(function () {
      timer = 0;
      flush();
    }, Math.min(wait, 2147483000));
  }

  function flush() {
    const t = Date.now();
    const due = [], rest = [];
    state.pending.forEach(function (ev) {
      (Number(ev.due) <= t ? due : rest).push(ev);
    });
    state.pending = rest;
    if (!due.length) { schedule(); return false; }
    due.sort(function (a, b) { return a.due - b.due; });
    let changed = false;
    due.forEach(function (ev) {
      try {
        if (apply(ev)) {
          changed = true;
          if (ev.test) return;
          const text = String(ev.text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
          if (ev.kind === 'post') {
            notifySocial(ev.by, text ? '发了新动态：' + text : '发了一条新动态', Number(ev.due) || Date.now());
          } else if (ev.kind === 'comment') {
            /* 回我的评论、在我动态下评论、TA 给自己追加评论，都走桌面前台横幅 */
            const verb = ev.to ? '回复了你：' : (ev.selfComment ? '追加了一条评论：' : '评论了你的动态：');
            notifySocial(ev.by, verb + (text || '刚刚留了一句'), Number(ev.due) || Date.now());
          }
        }
      } catch (e) {}
    });
    save();
    schedule();
    if (changed) emit();
    return changed;
  }

  /* ---------------- 文字来源：字卡库优先 ---------------- */
  function poolText(id, paths, maxLen) {
    const M = window.Y && window.Y.materials;
    if (!M) return [];
    const limit = maxLen || 180;
    const out = [];
    paths.forEach(function (path) {
      try {
        (M.pool(id, path) || []).forEach(function (x) {
          const t = x && (x.text || x.title);
          if (t) out.push(String(t).replace(/\s+/g, ' ').trim());
        });
      } catch (e) {}
    });
    return out.filter(function (t) { return t && t.length <= limit; });
  }
  function pickText(id, paths, fallback, used, maxLen) {
    const M = window.Y && window.Y.materials;
    const base = poolText(id, paths, maxLen);
    let pool = base;
    if (used && used.length) {
      pool = base.filter(function (t) { return used.indexOf(t) < 0; });
    }
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    if (base.length) return base[Math.floor(Math.random() * base.length)];
    if (M) return '';
    let fb = fallback || [];
    if (used && used.length) {
      const left = fb.filter(function (t) { return used.indexOf(t) < 0; });
      if (left.length) fb = left;
    }
    return fb[Math.floor(Math.random() * fb.length)] || '';
  }
  /* 聊天字卡：回复预设（reply.*）+ 自行添加的主字卡（import.主字卡） */
  function chatCardPaths() {
    const M = window.Y && window.Y.materials;
    const out = ['import.主字卡'];
    if (M && typeof M.categories === 'function') {
      (M.categories('chat') || []).forEach(function (c) {
        if (c && c.path && out.indexOf(c.path) < 0) out.push(c.path);
      });
    }
    return out;
  }
  /* 发圈 / 截图配文：主字卡（字卡库系统预设聊天主字卡 + 自行添加主字卡）固定作为基底；
     原「发动态」系统预设 + 自行添加卡（截图配文另含「动态 · 截图配文」）按概率与主字卡合用，
     最多两张卡拼在一条里（两张都用上时会合起来）；聊天字卡概率再补一张主字卡。 */
  function pickCombinedText(id, c, used, opt) {
    const momentPct = Math.max(0, Math.min(100, Number(opt.momentPct) || 0));
    const chatPct = Math.max(0, Math.min(100, Number(opt.chatPct) || 0));
    const momentPaths = opt.withCaption ? MOMENT_PATHS.concat(SHOT_CAPTION_PATHS) : MOMENT_PATHS;
    const momentFallback = opt.withCaption ? FALLBACK_POSTS.concat(SHOT_CAPTIONS) : FALLBACK_POSTS;
    const momentT = function (u) { return pickText(id, momentPaths, momentFallback, u); };
    const chatT = function (u) { return pickText(id, chatCardPaths(), null, u); };
    const parts = [];
    const base = chatT(used);
    if (base) parts.push(base);
    if (parts.length < 2 && chance(momentPct)) {
      const t = momentT((used || []).concat(parts));
      if (t && parts.indexOf(t) < 0) parts.push(t);
    }
    if (parts.length < 2 && chance(chatPct)) {
      const t = chatT((used || []).concat(parts));
      if (t && parts.indexOf(t) < 0) parts.push(t);
    }
    if (!parts.length) {
      const t = momentT(used);
      if (t) parts.push(t);
    }
    return parts.join(' ');
  }
  function pickPostText(id, c, used) {
    return pickCombinedText(id, c, used, {
      momentPct: c.postMomentCardProb,
      chatPct: c.postChatCardProb
    });
  }
  function pickShotCaption(id, c, used) {
    return pickCombinedText(id, c, used, {
      momentPct: c.shotMomentCardProb,
      chatPct: c.shotChatCardProb,
      withCaption: true
    });
  }
  /* 配图从字卡库「聊天 → 表情包 / 图片」里取启用的图片字卡 */
  function imageCardPool(id) {
    const M = window.Y && window.Y.materials;
    if (!M) return [];
    const out = [];
    ['import.表情包', 'import.图片'].forEach(function (path) {
      try {
        (M.pool(id, path) || []).forEach(function (x) {
          const src = x && x.src ? String(x.src) : '';
          if (src && out.indexOf(src) < 0) out.push(src);
        });
      } catch (e) {}
    });
    return out;
  }
  function pickCardPhotos(id, pct, maxCount) {
    if (!chance(Number(pct) || 0)) return [];
    const pool = imageCardPool(id);
    if (!pool.length) return [];
    const cap = Math.max(1, Math.min(pool.length, Math.round(Number(maxCount) || 1), 9));
    const want = 1 + Math.floor(Math.random() * cap);
    const recent = {};
    ((H.S && H.S.moments) || []).slice(0, 20).forEach(function (m) {
      if (!m) return;
      if (m.photo) recent[String(m.photo)] = 1;
      if (Array.isArray(m.photos)) m.photos.forEach(function (s) { recent[String(s)] = 1; });
    });
    (state.pending || []).forEach(function (ev) {
      if (!ev) return;
      if (ev.photo) recent[String(ev.photo)] = 1;
      if (Array.isArray(ev.photos)) ev.photos.forEach(function (s) { recent[String(s)] = 1; });
    });
    const ids = pool.slice();
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }
    const fresh = ids.filter(function (s) { return !recent[s]; });
    const rest = ids.filter(function (s) { return recent[s]; });
    return fresh.concat(rest).slice(0, Math.min(want, pool.length));
  }
  let emptyWarn = { at: 0, kind: '' };
  function remindEmptyCards(kind) {
    const now = Date.now();
    if (emptyWarn.kind === kind && now - emptyWarn.at < 5 * 60000) return;
    emptyWarn = { at: now, kind: kind };
    const msg = kind === 'shot'
      ? 'TA 的截图动态发不出来：发动态字卡、聊天字卡和截图配文都被关闭了。请到「字卡库」添加字卡，或检查字卡开关 / 启用状态。'
      : 'TA 发不出动态：发动态字卡和聊天字卡都被关闭了。请到「字卡库」添加字卡，或检查字卡开关 / 启用状态。';
    let shown = false;
    try {
      const sys = window.Y && window.Y.system;
      if (sys && typeof sys.notify === 'function') {
        let bannerOn = true, notifyOn = true, perm = false;
        try {
          const st = typeof sys.settings === 'function' ? sys.settings() : null;
          if (st && st.notify) {
            bannerOn = st.notify.banner !== false;
            notifyOn = st.notify.on !== false;
          }
        } catch (e) {}
        try { perm = typeof Notification !== 'undefined' && Notification.permission === 'granted'; } catch (e) {}
        shown = !!sys.notify('social', '动态提醒', msg, {
          action: function () { try { if (typeof H.openApp === 'function') H.openApp('cards'); } catch (e) {} },
          route: 'cards'
        });
        if (shown) {
          if (document.hidden) { if (!(notifyOn && perm)) shown = false; }
          else if (!bannerOn) shown = false;
        }
      }
    } catch (e) {}
    if (!shown) {
      try { if (typeof H.toast === 'function') H.toast(msg, 4500); } catch (e) {}
    }
  }
  function recentTexts(n) {
    return (H.S.moments || []).slice(-n).map(function (m) { return String(m.text || ''); });
  }

  /* ---------------- 我发动态后：点赞 / 评论 ---------------- */
  function onMyPost(post) {
    const c = conf(), p = contact();
    if (!p || !post) return;
    const base = Date.now();
    if (chance(c.likeProbability)) {
      queue({
        kind: 'like', postId: post.id, by: p.name, byId: p.id,
        due: base + rnd(c.likeMinSec, c.likeMaxSec) * 1000
      });
    }
    if (chance(c.taCommentOnMyPostProbability)) {
      const text = commentText(p.id, c, []);
      if (text) {
        queue({
          kind: 'comment', postId: post.id, by: p.name, byId: p.id, text: text,
          due: base + rnd(c.commentMinSec, c.commentMaxSec) * 1000
        });
      }
    }
    save();
    schedule();
  }

  /* ---------------- 我评论/回复后：联系人回我一句 ---------------- */
  function onMyComment(post, cmt) {
    const c = conf(), p = contact();
    if (!p || !post || !cmt) return;
    if (!chance(c.taReplyToMyCommentProbability)) return;
    const text = commentText(p.id, c, recentCommentTexts(post));
    if (!text) return;
    const toText = String(cmt.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    queue({
      kind: 'comment', postId: post.id, by: p.name, byId: p.id,
      text: text, to: myName(),
      toId: cmt.id || '', toText: toText,
      due: Date.now() + rnd(c.replyMinSec, c.replyMaxSec) * 1000
    });
    save();
    schedule();
  }

  /* ---------------- TA 截图：聊天 / 短信 / 私信 ----------------
     只截文字消息。聊天页在 iframe 里写 yanio.chat.v1，父页收 storage 事件；
     短信 / 私信共用 S.sms，由发送处直接调用。命中后延迟一小会儿再发到动态。 */
  function isTextish(m) {
    if (!m) return false;
    if (m.kind && m.kind !== 'text' && m.kind !== 'emoji') return false;
    return !!String(m.text || '').trim();
  }
  function shotProb(c, source) {
    if (source === 'sms') return Number(c.shotSmsProb) || 0;
    if (source === 'dm') return Number(c.shotDmProb) || 0;
    return Number(c.shotChatProb) || 0;
  }
  function shotCountToday() {
    const key = dayKey(Date.now());
    const done = (H.S.moments || []).filter(function (m) {
      return m && m.shot && Array.isArray(m.shot.msgs) && dayKey(m.at) === key && !/^test/i.test(String(m.id || ''));
    }).length;
    /* 还在队列里没发出来的也算，免得概率/冷却调成 0 时一次塞太多 */
    const pending = (state.pending || []).filter(function (e) {
      return e && e.kind === 'shot' && dayKey(e.due) === key;
    }).length;
    return done + pending;
  }
  function buildShots(source, msg, threadMsgs, c) {
    const list = Array.isArray(threadMsgs) && threadMsgs.length ? threadMsgs : [msg];
    /* 只倒着找最近 12 条可用消息：聊天记录很长时别每次截图都把整段历史过一遍 */
    const items = [];
    for (let i = list.length - 1; i >= 0 && items.length < 12; i--) {
      const item = shotItem(list[i], source);
      if (item) items.unshift(item);
    }
    if (!items.length) return [];
    const maxCards = Math.max(1, Math.min(6, Math.round(Number(c && c.shotShotsMax) || 1)));
    const want = 1 + Math.floor(Math.random() * maxCards);
    const count = Math.min(want, items.length);
    const at = Date.now();
    const look = captureLook(source);
    if (count <= 1) {
      const shot = { source: source, msgs: items.slice(-6), at: at, look: look };
      shotHoldMsgs(shot.msgs);
      return [shot];
    }
    const out = [];
    const base = Math.floor(items.length / count);
    const rem = items.length % count;
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const size = base + (i < rem ? 1 : 0);
      const chunk = items.slice(idx, idx + size).slice(0, 6);
      idx += size;
      if (!chunk.length) continue;
      const shot = { source: source, msgs: chunk, at: at };
      if (i === 0) shot.look = look;
      shotHoldMsgs(shot.msgs);
      out.push(shot);
    }
    return out;
  }
  function shotIdent(source) {
    try {
      const ID = window.Y && window.Y.store && window.Y.store.identity;
      if (!ID) return null;
      return ID.get(source === 'sms' ? 'sms' : source === 'dm' ? 'moments' : 'chat');
    } catch (e) { return null; }
  }

  /* 截图里的图片引用：消息里可能是 mref / dataURL / 素材画（art）。 */
  function shotImgRaw(raw) {
    let ref = '';
    if (raw && typeof raw === 'object') ref = String(raw.img || raw.src || '').trim();
    else ref = String(raw || '').trim();
    if (!ref && raw && typeof raw === 'object' && raw.art) {
      try {
        const draw = window.Y && window.Y.art && window.Y.art.photo;
        const svg = draw ? draw(raw.art) : '';
        if (svg) ref = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } catch (e) {}
    }
    return ref;
  }
  /* dataURL 落到媒体库换成 mref，别把整串图写进动态记录；取不到就返回空串。 */
  function shotImgRef(raw) {
    const ref = shotImgRaw(raw);
    if (!ref) return '';
    if (ref.indexOf('data:') === 0) {
      try {
        const M = window.Y && window.Y.store && window.Y.store.media;
        if (M && M.hold) return M.hold(ref, 'shot') || ref;
      } catch (e) {}
    }
    return ref;
  }
  /* 只有真正被选进截图的几条才把 dataURL 存进媒体库，避免扫历史时把旧图全写一遍 */
  function shotHoldMsgs(msgs) {
    if (!Array.isArray(msgs)) return;
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i];
      if (m && m.img && String(m.img).indexOf('data:') === 0) {
        m.img = shotImgRef({ img: m.img }) || m.img;
      }
      if (m && m.quote && m.quote.img && String(m.quote.img).indexOf('data:') === 0) {
        m.quote.img = shotImgRef({ img: m.quote.img }) || m.quote.img;
      }
    }
  }
  /* 截图时把聊天美化一起存一份：壁纸 / 气泡 / 字号 / 字体 / 头像形状，
     以后用户换美化，这张旧截图仍保持当时的样子。 */
  /* 消息里的引用（聊天 / 短信 / 私信共用形状）：保留文本与图片 / 表情包引用，
     截图卡片里才能画出「引用的消息」和引用的雪迹图等图片。 */
  function shotQuoteOf(m) {
    const q = m && m.quote;
    if (!q) return null;
    if (typeof q === 'string') {
      const t = q.trim().slice(0, 120);
      return t ? { from: 'ta', kind: 'text', text: t } : null;
    }
    if (typeof q !== 'object') return null;
    const text = String(q.text || '').trim().slice(0, 120);
    const img = q.img ? shotImgRaw({ img: q.img }) : '';
    if (!text && !img) return null;
    const out = { from: q.from === 'me' ? 'me' : 'ta', kind: img ? 'image' : 'text', text: text };
    if (img) {
      out.img = img;
      if (q.sticker) out.sticker = 1;
    }
    if (q.viaPhone) out.viaPhone = 1;
    if (q.fwdVia) out.fwdVia = String(q.fwdVia).slice(0, 20);
    return out;
  }
  function shotItem(m, source) {
    if (!m) return null;
    const from = m.from === 'me' ? 'me' : 'ta';
    const kind = m.kind || 'text';
    const at = Number(m.at) || Date.now();
    const quote = shotQuoteOf(m);
    let out = null;
    if (kind === 'text' || kind === 'emoji') {
      const t = String(m.text || '').trim();
      out = t ? { from: from, kind: 'text', text: t.slice(0, 120), at: at } : null;
    } else if (kind === 'sticker') {
      const img = shotImgRaw(m);
      out = { from: from, kind: 'sticker', text: String(m.text || '表情').slice(0, 40), at: at };
      if (img) out.img = img;
    } else if (kind === 'voice') {
      out = { from: from, kind: 'voice', dur: Math.max(1, Number(m.dur) || 4), at: at };
    } else if (kind === 'image' || kind === 'pic' || kind === 'gif') {
      const img = shotImgRaw(m);
      /* 聊天里图片表情包也是 kind:'image' + sticker:1，截图里按表情包画，不套图片气泡；
         私信里回话字卡存成 kind:'image' + src（无 img），私信页本来就按表情包显示 */
      const cardSticker = source === 'dm' && from === 'ta' && !m.sticker && !!m.src && !m.img;
      const sticker = !!m.sticker || cardSticker;
      out = { from: from, kind: sticker ? 'sticker' : 'image', at: at };
      if (sticker) out.text = String(m.text || '表情').slice(0, 40);
      if (img) out.img = img;
    }
    if (out && quote) out.quote = quote;
    return out;
  }
  function num2(v, def, lo, hi) {
    const n = Number(v);
    if (!isFinite(n)) return def;
    return Math.max(lo, Math.min(hi, Math.round(n)));
  }
  /* 截图那一刻「我」的在线状态 / 心情：梦角手机里点开聊天看到的就是这份 */
  function captureMeLook() {
    try {
      const all = JSON.parse(localStorage.getItem('yanio.status.state.v1') || '{}') || {};
      const me = all && all.me && typeof all.me === 'object' ? all.me : {};
      const chat = me.chat && String(me.chat.text || '').trim() ? me.chat : null;
      const mood = me.mood && String(me.mood.text || '').trim() ? me.mood : null;
      return {
        meChatText: chat ? String(chat.text).slice(0, 12) : '在线',
        meChatTone: chat && chat.tone ? String(chat.tone).slice(0, 12) : 'online',
        meMoodEmoji: mood ? Array.from(String(mood.emoji || '')).slice(0, 4).join('') : '',
        meMoodText: mood ? String(mood.text).slice(0, 8) : ''
      };
    } catch (e) {
      return { meChatText: '在线', meChatTone: 'online', meMoodEmoji: '', meMoodText: '' };
    }
  }
  function captureMeHandle() {
    try {
      const ui = JSON.parse(localStorage.getItem('yanio.x.ui.v1') || '{}') || {};
      return String(ui.handle || '').replace(/^@+/, '').trim().slice(0, 24);
    } catch (e) { return ''; }
  }
  function captureLook(source) {
    let st = {};
    try { st = JSON.parse(localStorage.getItem('yanio.chat.style.v1') || '{}') || {}; } catch (e) {}
    let p = {};
    try {
      const d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null');
      p = (d && d.profile) || {};
    } catch (e) {}
    const list = Array.isArray(st.bgList) ? st.bgList : [];
    const idx = Number(st.bgIdx);
    let bg = idx >= 0 && idx < list.length ? String(list[idx] || '') : '';
    /* dataURL 壁纸可能很大，别把 localStorage 撑爆；mref 引用很短，正常存 */
    if (bg.length > 260000) bg = '';
    /* 截图里的「我」按来源场景取：聊天 / 短信 / 动态及私信（私信）三套身份各自独立 */
    const v = shotIdent(source);
    return Object.assign(captureMeLook(), {
      bgRef: bg,
      bgX: num2(st.bgX, 50, 0, 100),
      bgY: num2(st.bgY, 50, 0, 100),
      bgScale: num2(st.bgScale, 100, 100, 300),
      fit: ['cover', 'contain', 'tile', 'stretch'].indexOf(st.fit) >= 0 ? st.fit : 'cover',
      bubbleOn: !!st.bubbleOn,
      inBg: String(st.inBg || 'rgba(255,255,255,.9)'),
      inInk: String(st.inInk || '#26241f'),
      outBg: String(st.outBg || 'rgba(240,236,226,.94)'),
      outInk: String(st.outInk || '#26241f'),
      radius: num2(st.radius, 18, 6, 28),
      fontSize: num2(st.fontSize, 15, 12, 22),
      bubbleAlpha: num2(st.bubbleAlpha, 100, 0, 100),
      bubblePad: num2(st.bubblePad, 18, 8, 26),
      avatarShape: st.avatarShape === 'circle' ? 'circle' : 'rounded',
      fontFamily: String(st.fontFamily || '').slice(0, 60),
      fontFile: String(st.fontFile || ''),
      fontCss: String(st.fontCss || '').slice(0, 4000),
      bubbleCss: String(st.bubbleCss || '').slice(0, 4000),
      meName: v ? v.me : pickMeName(p.me, st.me),
      meHandle: captureMeHandle()
    });
  }
  /* 我的昵称：聊天档案里可能还留着默认的「用户」，这时用形象页 / 通讯录改过的名字 */
  function pickMeName(a, b) {
    a = String(a || '').trim();
    b = String(b || '').trim();
    const custom = function (v) { return v && v !== '用户' && v !== '我' && v !== '序' && v !== 'yanio'; };
    if (custom(a)) return a.slice(0, 16);
    if (custom(b)) return b.slice(0, 16);
    /* 默认昵称就是「用户」：旧版写死的「序 / 我」不当作名字显示 */
    const def = function (v) { return (v === '我' || v === '序') ? '' : v; };
    return (def(a) || def(b) || '用户').slice(0, 16);
  }

  /* ---------------- 截图存进 TA 手机相册 ----------------
     相册只认图片地址，所以把同一条截图数据画成一张 SVG 存进去；
     存在单独的 yanio.phone.shots.v1.<id>，不改 TA 手机的其它数据。 */
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function svgLookBg(look) {
    const ref = look && look.bgRef;
    if (!ref) return '';
    let src = String(ref);
    if (src.indexOf('mref:') === 0) {
      try {
        const M = window.Y && window.Y.store && window.Y.store.media;
        src = M ? (M.src(ref) || '') : '';
      } catch (e) { src = ''; }
    }
    return src.length > 150000 ? '' : src;
  }
  function svgCharW(ch, fs) {
    if (/[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]/.test(ch)) return fs;
    if (/[A-Za-z0-9]/.test(ch)) return fs * 0.56;
    return fs * 0.5;
  }
  function svgTextW(text, fs) {
    let w = 0;
    for (let i = 0; i < String(text).length; i++) w += svgCharW(String(text)[i], fs);
    return w;
  }
  function svgWrap(text, fs, maxW) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return [''];
    const lines = [];
    let line = '', w = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i], cw = svgCharW(ch, fs);
      if (w + cw > maxW && line) {
        const sp = line.lastIndexOf(' ');
        if (sp > 0 && /[A-Za-z0-9]/.test(ch)) {
          lines.push(line.slice(0, sp));
          line = line.slice(sp + 1) + ch;
          w = svgTextW(line, fs);
        } else {
          lines.push(line);
          line = ch;
          w = cw;
        }
      } else {
        line += ch;
        w += cw;
      }
    }
    if (line) lines.push(line);
    return lines.slice(0, 6);
  }
  function svgColor(c, alpha) {
    if (alpha >= .999) return c;
    let r = 255, g = 255, b = 255;
    const m = String(c || '').match(/rgba?\(([^)]+)\)/i);
    if (m) {
      const p = m[1].split(',').map(Number);
      r = p[0] || 0; g = p[1] || 0; b = p[2] || 0;
    } else {
      const h = String(c || '#ffffff').replace('#', '');
      r = parseInt(h.slice(0, 2), 16) || 0;
      g = parseInt(h.slice(2, 4), 16) || 0;
      b = parseInt(h.slice(4, 6), 16) || 0;
    }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, alpha)) + ')';
  }
  function svgTime(ts) {
    const d = new Date(Number(ts) || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function svgDay(ts) {
    const d = new Date(Number(ts) || Date.now());
    const n = new Date(), y = new Date(Date.now() - 864e5);
    if (d.toDateString() === n.toDateString()) return '今天';
    if (d.toDateString() === y.toDateString()) return '昨天';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function svgPerson(x, y, size) {
    const s = size / 40;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="rgba(38,36,31,.42)">' +
      '<circle cx="20" cy="15" r="7.5"/>' +
      '<path d="M7 34c1.2-6.6 6.4-10 13-10s11.8 3.4 13 10z"/></g>';
  }
  /* 状态圆点颜色，和聊天页 st-dot 的色板一致（SVG 里只能写死颜色） */
  function svgToneColor(tone) {
    switch (String(tone || '')) {
      case 'busy': return '#ef8a7f';
      case 'away': return '#e8c766';
      case 'connecting': return '#e8c766';
      case 'later': return '#e8c766';
      case 'dnd': return '#e08f8f';
      case 'rest': return '#cfd6c6';
      case 'invisible': return '#9aa0a1';
      case 'offline': return '#9aa0a1';
      case 'justnow': return '#5fbf6f';
      default: return '#5fbf6f';
    }
  }
  /* SVG 里的图片只能内嵌地址：mref 从媒体库取回 dataURL，取不到就先不画 */
  function shotSvgImg(ref) {
    const s = String(ref || '');
    if (!s) return '';
    if (s.indexOf('mref:') !== 0) return s;
    try {
      const M = window.Y && window.Y.store && window.Y.store.media;
      if (!M) return '';
      return M.src(s) || (M.raw ? M.raw(s) : '') || '';
    } catch (e) { return ''; }
  }
  function buildShotSvg(shot) {
    if (!shot || !Array.isArray(shot.msgs) || !shot.msgs.length) return '';
    const look = shot.look && typeof shot.look === 'object' ? shot.look : {};
    const src = shot.source === 'sms' ? 'sms' : shot.source === 'dm' ? 'dm' : 'chat';
    const isChat = src === 'chat';
    const W = 390, H = 585;
    const bg = isChat ? svgLookBg(look) : '';
    const hasBg = !!bg;
    const alpha = Math.max(0, Math.min(100, Number(look.bubbleAlpha) || 100)) / 100;
    const fs = isChat ? Math.max(12, Math.min(15, Number(look.fontSize) || 15)) : 14;
    const padX = isChat ? Math.max(9, Math.min(16, Math.round((Number(look.bubblePad) || 18) * 0.72))) : 14;
    const padY = isChat ? Math.max(7, Math.min(12, Math.round(padX * 0.7))) : 9;
    const lineH = Math.round(fs * 1.45);
    const maxTextW = isChat ? 250 : 292;
    const metaH = 15, gap = isChat ? 12 : 8, ava = 28;
    const contentTop = src === 'chat' ? 96 : src === 'sms' ? 98 : 82;
    const name = String(look.meName || '用户');
    const handle = String(look.meHandle || '').trim();
    const st = (function () {
      try { return JSON.parse(localStorage.getItem('yanio.chat.style.v1') || '{}') || {}; } catch (e) { return {}; }
    })();
    const sv = shotIdent(src);
    const meSrc = sv ? sv.meAvatar : st.meAvatar;
    const peerSrc = sv ? sv.peerAvatar : st.peerAvatar;
    const meAva = /^data:image\//i.test(meSrc || '') && String(meSrc).length < 60000 ? meSrc : '';
    const peerAva = /^data:image\//i.test(peerSrc || '') && String(peerSrc).length < 60000 ? peerSrc : '';
    const round = look.avatarShape === 'circle';
    const avatarR = round ? ava / 2 : 9;

    let out = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
    out += '<defs><linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f0f0f0"/><stop offset="1" stop-color="#eaeaea"/></linearGradient>' +
      '<clipPath id="avaClip"><rect x="0" y="0" width="' + ava + '" height="' + ava + '" rx="' + avatarR + '"/></clipPath>' +
      '<clipPath id="avaClipDm"><circle cx="16" cy="16" r="16"/></clipPath></defs>';
    out += bg
      ? '<image href="' + xmlEsc(bg) + '" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="xMidYMid slice"/>'
      : '<rect width="' + W + '" height="' + H + '" fill="' + (isChat ? 'url(#paper)' : '#ffffff') + '"/>';

    /* 顶栏：截图里不画返回键 */
    if (!isChat || hasBg) {
      const barH = src === 'sms' ? 52 : 56;
      out += '<rect x="0" y="0" width="' + W + '" height="' + barH + '" fill="' +
        (isChat ? 'rgba(246,246,245,.9)' : src === 'sms' ? 'rgba(249,249,249,.97)' : '#ffffff') + '"/>' +
        '<rect x="0" y="' + (barH - 1) + '" width="' + W + '" height="1" fill="' +
        (isChat ? 'rgba(0,0,0,.06)' : 'rgba(60,60,67,.16)') + '"/>';
    }
    if (src === 'sms') {
      /* 短信：iOS 信息那种居中标题，没有在线状态 */
      out += '<text x="' + (W / 2) + '" y="33" text-anchor="middle" font-family="-apple-system,SF Pro Text,Helvetica,sans-serif" font-size="15" font-weight="600" fill="#000000">' + xmlEsc(name) + '</text>';
    } else if (src === 'dm') {
      /* 私信：黑X 左对齐的头像 + 昵称 + @用户名 */
      out += '<g transform="translate(16 12)">' +
        '<circle cx="16" cy="16" r="16" fill="rgba(207,217,222,.9)"/>';
      if (meAva) out += '<image href="' + xmlEsc(meAva) + '" x="0" y="0" width="32" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#avaClipDm)"/>';
      else out += svgPerson(5, 5, 22);
      out += '</g>';
      out += '<text x="58" y="26" font-family="-apple-system,SF Pro Text,Helvetica,sans-serif" font-size="14" font-weight="700" fill="#0f1419">' + xmlEsc(name) + '</text>';
      out += '<text x="58" y="43" font-family="sans-serif" font-size="11" fill="rgba(83,100,113,.95)">' + xmlEsc('@' + (handle || name)) + '</text>';
    } else {
      const nameW = Math.max(44, svgTextW(name, 15));
      const gx = Math.round((W - (ava + 9 + nameW)) / 2);
      out += '<g transform="translate(' + gx + ' 13)">' +
        '<rect x="0" y="0" width="' + ava + '" height="' + ava + '" rx="' + avatarR + '" fill="rgba(255,255,255,.9)" stroke="rgba(255,255,255,.95)"/>';
      if (meAva) {
        out += '<image href="' + xmlEsc(meAva) + '" x="0" y="0" width="' + ava + '" height="' + ava +
          '" preserveAspectRatio="xMidYMid slice" clip-path="url(#avaClip)"/>';
      } else out += svgPerson(2, 2, ava - 4);
      out += '</g>';
      out += '<text x="' + (gx + ava + 9) + '" y="28" font-family="Songti SC,SimSun,serif" font-size="15" fill="#26241f">' + xmlEsc(name) + '</text>';
      /* 真实在线状态 + 心情（截图时存下来的，不是写死的「在线」） */
      const chatText = String(look.meChatText || '在线');
      const moodText = String(look.meMoodText || '');
      out += '<circle cx="' + (gx + ava + 12) + '" cy="40" r="2.5" fill="' + svgToneColor(look.meChatTone) + '"/>';
      out += '<text x="' + (gx + ava + 19) + '" y="43" font-family="sans-serif" font-size="9" fill="rgba(38,36,31,.56)">' + xmlEsc(chatText) + '</text>';
      if (moodText) {
        const mw = Math.round(svgTextW(chatText, 9)) + 8;
        out += '<text x="' + (gx + ava + 19 + mw) + '" y="43" font-family="sans-serif" font-size="9" fill="rgba(38,36,31,.56)">' +
          xmlEsc((look.meMoodEmoji || '') + ' ' + moodText) + '</text>';
      }
    }

    /* 日期：聊天 / 短信居中给一个，私信不画 */
    if (src !== 'dm') {
      const dateText = svgDay(shot.at) + ' ' + svgTime(shot.at);
      const dateW = Math.round(svgTextW(dateText, 10)) + 22;
      const dx = Math.round((W - dateW) / 2);
      const light = hasBg || !isChat;
      out += '<rect x="' + dx + '" y="66" width="' + dateW + '" height="21" rx="10.5" fill="' +
        (light ? 'rgba(255,255,255,.5)' : 'rgba(36,36,32,.24)') + '" stroke="' +
        (light ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.14)') + '"/>';
      out += '<text x="' + (dx + dateW / 2) + '" y="80" text-anchor="middle" font-family="sans-serif" font-size="10" letter-spacing="1" fill="' +
        (light ? 'rgba(38,36,31,.6)' : 'rgba(255,255,255,.72)') + '">' + xmlEsc(dateText) + '</text>';
    }

    /* 先算每条高度，再从最新一条往上装，装不下就丢掉更早的 */
    let rows = shot.msgs.slice(-6).map(function (m) {
      const mine = m && m.from === 'me';
      if (m && m.kind === 'sticker') {
        const t = String(m.text || '表情');
        const img = shotSvgImg(m && m.img);
        if (img) return { mine: mine, kind: 'sticker', img: img, lines: [t], w: 82, h: 82, fs: 26, at: Number(m.at) || Date.now() };
        return { mine: mine, kind: 'sticker', lines: [t], w: Math.max(40, svgTextW(t, 26) + 4), h: 34, fs: 26, at: Number(m.at) || Date.now() };
      }
      if (m && m.kind === 'voice') {
        const t = '▶ 0:' + String(Math.max(1, Number(m.dur) || 4)).padStart(2, '0');
        return { mine: mine, kind: 'voice', lines: [t], w: 92, h: 36, fs: 12, at: Number(m.at) || Date.now() };
      }
      if (m && m.kind === 'image') {
        const img = shotSvgImg(m && m.img);
        return { mine: mine, kind: 'image', img: img, lines: ['图片'], w: 128, h: 92, fs: 11, at: Number(m.at) || Date.now() };
      }
      const lines = svgWrap((m && m.text) || '', fs, maxTextW - padX * 2);
      let tw = 0;
      lines.forEach(function (l) { tw = Math.max(tw, svgTextW(l, fs)); });
      const w = Math.min(maxTextW, Math.ceil(tw) + padX * 2);
      return { mine: mine, kind: 'text', lines: lines, w: w, h: lines.length * lineH + padY * 2, fs: fs, at: Number(m && m.at) || Date.now() };
    });
    const avail = H - contentTop - 24;
    let total = 0;
    const keep = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const add = rows[i].h + metaH + (keep.length ? gap : 0);
      if (keep.length && total + add > avail) break;
      total += add;
      keep.unshift(rows[i]);
    }
    rows = keep;
    let y = Math.max(contentTop, H - 24 - total);
    rows.forEach(function (r, ri) {
      const edge = isChat ? 48 : 14;
      const bx = r.mine ? edge : W - edge - r.w;
      if (isChat) {
        const ax = r.mine ? 14 : W - 14 - ava;
        const avaImg = r.mine ? meAva : peerAva;
        out += '<g transform="translate(' + ax + ' ' + (y + 2) + ')">' +
          '<rect x="0" y="0" width="' + ava + '" height="' + ava + '" rx="' + avatarR + '" fill="rgba(255,255,255,.9)" stroke="rgba(255,255,255,.95)"/>';
        if (avaImg) {
          out += '<image href="' + xmlEsc(avaImg) + '" x="0" y="0" width="' + ava + '" height="' + ava +
            '" preserveAspectRatio="xMidYMid slice" clip-path="url(#avaClip)"/>';
        } else out += svgPerson(2, 2, ava - 4);
        out += '</g>';
      }

      let bfill, bink, rx, bstroke;
      if (src === 'sms') {
        /* 梦角手机上：我的消息是左边灰色，梦角回的是右边蓝色 */
        bfill = r.mine ? '#e5e5ea' : '#248bf5';
        bink = r.mine ? '#000000' : '#ffffff';
        rx = 18; bstroke = 'none';
      } else if (src === 'dm') {
        bfill = r.mine ? '#eff3f4' : '#1d9bf0';
        bink = r.mine ? '#0f1419' : '#ffffff';
        rx = 18; bstroke = 'none';
      } else {
        bfill = look.bubbleOn ? svgColor(r.mine ? (look.inBg || 'rgba(255,255,255,.9)') : (look.outBg || 'rgba(240,236,226,.94)'), alpha)
          : (r.mine ? 'rgba(255,255,255,.96)' : 'rgba(255,255,255,.9)');
        bink = look.bubbleOn ? (r.mine ? (look.inInk || '#26241f') : (look.outInk || '#26241f')) : '#1c1b18';
        rx = (r.kind === 'voice' || r.kind === 'image') ? 16 : (look.bubbleOn ? Math.max(8, Math.min(28, Number(look.radius) || 18)) : 18);
        bstroke = 'rgba(255,255,255,.6)';
      }
      if (r.kind === 'sticker') {
        if (r.img) {
          out += '<image href="' + xmlEsc(r.img) + '" x="' + bx + '" y="' + y + '" width="' + r.w + '" height="' + r.h +
            '" preserveAspectRatio="xMidYMid meet"/>';
        } else {
          out += '<text x="' + (r.mine ? bx : bx + r.w) + '" y="' + (y + 24) + '" text-anchor="' +
            (r.mine ? 'start' : 'end') + '" font-family="sans-serif" font-size="26">' + xmlEsc(r.lines[0]) + '</text>';
        }
      } else {
        out += '<rect x="' + bx + '" y="' + y + '" width="' + r.w + '" height="' + r.h + '" rx="' + rx +
          '" fill="' + bfill + '" stroke="' + bstroke + '"/>';
        if (r.kind === 'image') {
          if (r.img) {
            const ix = bx + 3, iy = y + 3, iw = r.w - 6, ih = r.h - 6;
            const cid = 'shotImgClip' + ri;
            out += '<defs><clipPath id="' + cid + '"><rect x="' + ix + '" y="' + iy + '" width="' + iw + '" height="' + ih +
              '" rx="12"/></clipPath></defs>' +
              '<image href="' + xmlEsc(r.img) + '" x="' + ix + '" y="' + iy + '" width="' + iw + '" height="' + ih +
              '" preserveAspectRatio="xMidYMid meet" clip-path="url(#' + cid + ')"/>';
          } else {
            out += '<rect x="' + (bx + 6) + '" y="' + (y + 6) + '" width="' + (r.w - 12) + '" height="' + (r.h - 12) +
              '" rx="12" fill="' + (isChat ? 'rgba(210,207,200,.9)' : 'rgba(255,255,255,.35)') + '"/>';
            out += '<text x="' + (bx + r.w / 2) + '" y="' + (y + r.h / 2 + 4) +
              '" text-anchor="middle" font-family="sans-serif" font-size="11" letter-spacing="1" fill="' +
              (isChat ? 'rgba(38,36,31,.4)' : bink) + '">图片</text>';
          }
        } else {
          const tx = bx + padX, ty = y + padY + fs;
          out += '<text font-family="sans-serif" font-size="' + fs + '" fill="' + bink + '">';
          r.lines.forEach(function (l, i) {
            out += '<tspan x="' + tx + '" y="' + (ty + i * lineH) + '">' + xmlEsc(l) + '</tspan>';
          });
          out += '</text>';
        }
      }
      const meta = isChat ? (svgTime(r.at || shot.at) + ' ' + (r.mine ? '已读' : '已送达')) : svgTime(r.at || shot.at);
      out += '<text x="' + (r.mine ? bx + 4 : bx + r.w - 4) + '" y="' + (y + r.h + 12) + '" text-anchor="' +
        (r.mine ? 'start' : 'end') + '" font-family="sans-serif" font-size="9" letter-spacing=".5" fill="' +
        (isChat ? 'rgba(60,56,50,.56)' : 'rgba(60,60,67,.6)') + '">' +
        xmlEsc(meta) + '</text>';
      y += r.h + metaH + gap;
    });

    out += '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out);
  }
  async function saveShotToAlbum(ev) {
    const rawShots = Array.isArray(ev && ev.shots) && ev.shots.length ? ev.shots : (ev && ev.shot ? [ev.shot] : []);
    if (!rawShots.length) return false;
    const p = contact();
    if (!p) return false;
    /* 等媒体库读完再画 SVG：否则 mref 还没进内存，相册截图里的图片会缺 */
    const M = window.Y && window.Y.store && window.Y.store.media;
    if (M && M.ready && typeof M.ready.then === 'function') {
      try { await M.ready; } catch (e) {}
    }
    const key = 'yanio.phone.shots.v1.' + p.id;
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    const baseAt = Number(ev.due) || Date.now();
    const firstLook = (rawShots[0] && rawShots[0].look && typeof rawShots[0].look === 'object') ? rawShots[0].look : {};
    let any = false;
    rawShots.forEach(function (shot, idx) {
      const look = (shot.look && typeof shot.look === 'object') ? shot.look : firstLook;
      const sh = (shot.look && typeof shot.look === 'object') ? shot : Object.assign({}, shot, { look: look });
      const src = buildShotSvg(sh);
      if (!src) return;
      const at = baseAt + idx;
      const shotSrc = sh.source === 'sms' ? 'sms' : sh.source === 'dm' ? 'dm' : 'chat';
      if (arr.some(function (x) { return x && x.shotAt === at && x.shotSrc === shotSrc; })) return;
      const who = look.meName || myName();
      const write = function (storedSrc) {
        arr.unshift({
          id: H.uid('ps'),
          album: '截图',
          name: shotSrc === 'sms' ? '短信截图' : shotSrc === 'dm' ? '私信截图' : '聊天截图',
          note: '和' + who + (shotSrc === 'sms' ? '的短信' : shotSrc === 'dm' ? '的私信' : '的聊天'),
          at: at,
          src: storedSrc,
          shotAt: at,
          shotSrc: shotSrc
        });
        if (arr.length > 24) arr = arr.slice(0, 24);
        try {
          localStorage.setItem(key, JSON.stringify(arr));
          any = true;
          return true;
        } catch (e) {
          try {
            arr = arr.slice(0, 8);
            localStorage.setItem(key, JSON.stringify(arr));
            any = true;
            return true;
          } catch (e2) { return false; }
        }
      };
      /* 截图 SVG 可能带壁纸，体积很大：超过小图阈值就进 IndexedDB，只把 mref 留在列表里，
         别让截图把 localStorage 顶满，连带设置 / 头像都写不进去 */
      if (M && M.put && M.isRef && src.length > 16000) {
        const name = 'phone-shot-' + (Date.now() + idx).toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        any = true;
        M.put(name, src, true).then(function (ref) {
          write(M.isRef(ref) ? ref : src);
        }, function () { write(src); });
      } else {
        any = write(src) || any;
      }
    });
    return any;
  }

  function onUserMessage(source, msg, threadMsgs) {
    const c = conf();
    if (!c.shotEnabled) return false;
    if (!isTextish(msg)) return false;
    if (shotCountToday() >= (Number(c.shotDailyMax) || 0)) return false;
    const cool = Math.max(0, Number(c.shotCooldownMin) || 0) * 60000;
    if (cool && Date.now() - (Number(state.lastShotAt) || 0) < cool) return false;
    if (!chance(shotProb(c, source))) return false;
    const p = contact();
    if (!p) return false;
    const shots = buildShots(source, msg, threadMsgs, c);
    if (!shots.length) return false;
    const caption = decorate(pickShotCaption(p.id, c, recentTexts(30)), c, false, p.id);
    if (!caption) { remindEmptyCards('shot'); return false; }
    const photos = pickCardPhotos(p.id, c.shotImageProb, c.shotImageMax);
    state.lastShotAt = Date.now();
    const lo = Math.max(1, Number(c.shotMinSec) || 5);
    const hi = Math.max(lo, Number(c.shotMaxSec) || lo);
    const ev = {
      kind: 'shot', by: p.name, byId: p.id,
      text: caption,
      shots: shots,
      saveAlbum: !!c.shotAlbumEnabled && chance(Number(c.shotAlbumProb)),
      due: Date.now() + rnd(lo, hi) * 1000
    };
    if (photos.length) ev.photos = photos;
    queue(ev);
    save();
    schedule();
    return true;
  }

  /* 聊天页新消息：只在「我」刚发出文字时触发一次。
     示例对话的时间可能比当前时间晚，所以按消息条数判断新消息，不按 at。 */
  let chatSeenCount = 0;
  function readChatDoc() {
    try { return JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null'); } catch (e) { return null; }
  }
  function markChatSeen(doc) {
    chatSeenCount = doc && Array.isArray(doc.messages) ? doc.messages.length : 0;
  }
  function scanChatDoc(doc) {
    if (!doc || !Array.isArray(doc.messages)) return;
    const n = doc.messages.length;
    if (n < chatSeenCount) { chatSeenCount = n; return; }
    if (n === chatSeenCount) return;
    const fresh = doc.messages.slice(chatSeenCount).filter(function (m) {
      return m && m.from === 'me' && isTextish(m);
    });
    chatSeenCount = n;
    if (!fresh.length) return;
    const last = fresh[fresh.length - 1];
    const idx = doc.messages.lastIndexOf(last);
    const upto = idx >= 0 ? doc.messages.slice(0, idx + 1) : doc.messages;
    onUserMessage('chat', last, upto);
  }
  try { markChatSeen(readChatDoc()); } catch (e) {}
  /* IndexedDB 兜底里的记录读回后同步已读条数，别把旧消息当新消息触发截图 */
  window.addEventListener('yanio-chat-hydrated', function () {
    try { markChatSeen(readChatDoc()); } catch (e) {}
  });
  window.addEventListener('storage', function (e) {
    if (!e || e.key !== 'yanio.chat.v1') return;
    try { scanChatDoc(JSON.parse(e.newValue || 'null')); } catch (err) {}
  });

  /* ---------------- 联系人主动发动态（言字卡发圈节奏） ---------------- */
  function nextSlot(now, c, posted) {
    let t = now + rnd(c.minPublishIntervalMin, c.maxPublishIntervalMin) * 60000;
    if (posted) t = Math.max(t, now + c.publishCooldownMin * 60000);
    return t;
  }

  /* 免打扰：TA 主动发圈让位（互动后的点赞 / 评论不受影响，那是对你动作的回应） */
  function dndOn() {
    try { return !!(window.Y && window.Y.system && window.Y.system.isDnd && window.Y.system.isDnd()); }
    catch (e) { return false; }
  }

  function ensureFeed() {
    const c = conf(), p = contact();
    if (!p) return;
    const now = Date.now();
    const next = Number(state.next[p.id]);
    const theirs = (H.S.moments || []).filter(function (m) {
      return m && m.byId === p.id && !/^test/i.test(String(m.id || ''));
    });
    const today = dayKey(now);
    const todayCount = theirs.filter(function (m) { return dayKey(m.at) === today; }).length;

    if (!c.postEnabled) {
      if (!isFinite(next) || next <= now) {
        state.next[p.id] = nextSlot(now, c, false);
        save();
      }
      schedule();
      return;
    }

    /* 言字卡首轮只摊起点、不当场投递：2~10 分钟后开始掷 */
    if (!isFinite(next)) {
      state.next[p.id] = now + rnd(120, 600) * 1000;
      save();
      schedule();
      return;
    }
    if (now < next) { schedule(); return; }

    /* 离开太久（>24h）的账不再补，只重新排期 */
    const stale = now - next > 24 * 3600e3;
    let posted = false;
    if (!stale && !dndOn() && todayCount < c.dailyMaxMoments && chance(c.publishProbability)) {
      const text = decorate(pickPostText(p.id, c, recentTexts(30)), c, false, p.id);
      if (text) {
        const postEv = { kind: 'post', by: p.name, byId: p.id, text: text, due: now };
        const photos = pickCardPhotos(p.id, c.postImageProb, c.postImageMax);
        if (photos.length) postEv.photos = photos;
        queue(postEv);
        flush();
        posted = true;
      } else {
        remindEmptyCards('post');
      }
    }

    const total = todayCount + (posted ? 1 : 0);
    state.next[p.id] = total >= c.dailyMaxMoments ? tomorrowAt(now) : nextSlot(now, c, posted);
    save();
    schedule();
  }

  /* 设置里「立刻试发一条」：用当前设置立刻生成一条动态 / 截图动态，不等发圈节奏 */
  function testPost(kind) {
    const p = contact();
    if (!p) return { ok: false, msg: '还没有联系人，先去聊天建立联系人' };
    const c = conf();
    const now = Date.now();
    if (kind === 'shot') {
      const text = decorate(pickShotCaption(p.id, c, []), c, false, p.id);
      if (!text) {
        return { ok: false, msg: '没有可用的截图配文，请到字卡库添加或启用字卡' };
      }
      const thread = [
        { from: 'me', kind: 'text', text: '今天路过那家店，想起你说想吃。', at: now - 240000 },
        { from: 'ta', kind: 'text', text: '哪家？是街角那家吗。', at: now - 180000 },
        { from: 'me', kind: 'text', text: '嗯，还开着，人不多。', at: now - 120000 },
        { from: 'ta', kind: 'text', text: '那下次一起去。', at: now - 60000 }
      ];
      const shots = buildShots('chat', thread[thread.length - 1], thread, c);
      if (!shots.length) return { ok: false, msg: '试发失败，请稍后再试' };
      const ev = { kind: 'shot', by: p.name, byId: p.id, text: text, shots: shots, due: now, test: 1 };
      const photos = pickCardPhotos(p.id, c.shotImageProb, c.shotImageMax);
      if (photos.length) ev.photos = photos;
      if (!apply(ev)) return { ok: false, msg: '试发失败，请稍后再试' };
      emit();
      return {
        ok: true,
        msg: '已试发一条截图动态' +
          (shots.length > 1 ? '（' + shots.length + ' 张截图）' : '') +
          (photos.length ? '（带 ' + photos.length + ' 张图）' : '') + '，去动态页看看'
      };
    }
    const text = decorate(pickPostText(p.id, c, []), c, false, p.id);
    if (!text) {
      return { ok: false, msg: '没有可用的发圈文字，请到字卡库添加或启用字卡' };
    }
    const ev = { kind: 'post', by: p.name, byId: p.id, text: text, due: now, test: 1 };
    const photos = pickCardPhotos(p.id, c.postImageProb, c.postImageMax);
    if (photos.length) ev.photos = photos;
    if (!apply(ev)) return { ok: false, msg: '试发失败，请稍后再试' };
    emit();
    return {
      ok: true,
      msg: '已试发一条动态' + (photos.length ? '（带 ' + photos.length + ' 张图）' : '') + '，去动态页看看'
    };
  }

  /* 设置里刚打开「自己发动态」时，不用等满一轮间隔 */
  function kick() {
    const p = contact();
    if (!p) return;
    state.next[p.id] = Date.now() + rnd(15, 45) * 1000;
    save();
    ensureFeed();
  }

  /* ---------------- 启动 ---------------- */
  /* 旧的图片字卡如果还是超长 data:image 内嵌图，分批转进 IndexedDB（mref），
     避免之后带图动态把整串 dataURL 再写进动态记录、把 localStorage 顶满 */
  const migratedImageOwners = {};
  const migratingImageOwners = {};
  let imageMigrateRetryAt = 0;
  let imageMigrateRetryDelay = 30000;
  let imageMigrateRetryTimer = 0;
  function scheduleImageMigrateRetry(delay) {
    if (imageMigrateRetryTimer) return;
    imageMigrateRetryTimer = setTimeout(function () {
      imageMigrateRetryTimer = 0;
      try { migrateLargeCardImages(); } catch (e) {}
    }, delay || 30000);
  }
  async function migrateLargeCardImages() {
    const M = window.Y && window.Y.materials;
    const store = window.Y && window.Y.store;
    const media = store && store.media;
    if (!M || !media || !media.put || !media.isRef) return;
    const p = contact();
    if (!p) return;
    const owner = p.id;
    const pid = String(owner || '');
    if (!pid || migratingImageOwners[pid] || migratedImageOwners[pid]) return;
    if (Date.now() < imageMigrateRetryAt) return;
    migratingImageOwners[pid] = 1;
    let failed = 0;
    try {
      const paths = ['import.表情包', 'import.图片'];
      for (let pi = 0; pi < paths.length; pi++) {
        const path = paths[pi];
        let list = [];
        try { list = (M.imported(owner, path) || []).slice(); } catch (e) { list = []; }
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          const src = it && it.src ? String(it.src) : '';
          if (!/^data:image\//i.test(src) || src.length <= 16000) continue;
          try {
            const name = 'card-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
            const ref = await media.put(name, src, true);
            if (!ref || !media.isRef(ref)) throw new Error('media put failed');
            const ok = M.updateText(owner, path, it.id || '', (it.text || it.title || it.name || ''), { src: ref });
            if (!ok) {
              /* 字卡没写回成功：删掉刚建的图，避免留孤儿，下次重试重新生成 */
              try {
                if (media.remove) media.remove(media.nameFrom ? media.nameFrom(ref) : String(ref).replace(/^mref:/, ''));
              } catch (e) {}
              failed++;
            }
          } catch (e) { failed++; }
        }
      }
    } finally {
      delete migratingImageOwners[pid];
    }
    if (!failed) {
      migratedImageOwners[pid] = 1;
      imageMigrateRetryAt = 0;
      imageMigrateRetryDelay = 30000;
    } else {
      /* 单次失败不标已迁移：稍后自动重试（30s 起，指数退避最多 5 分钟），不用刷新页面 */
      const wait = imageMigrateRetryDelay;
      imageMigrateRetryAt = Date.now() + wait;
      imageMigrateRetryDelay = Math.min(300000, wait * 2);
      scheduleImageMigrateRetry(wait);
    }
  }
  window.addEventListener('yanio:contacts-changed', function () {
    setTimeout(function () {
      try { ensureFeed(); } catch (e) {}
      try { migrateLargeCardImages(); } catch (e) {}
    }, 120);
  });
  /* 大字卡库从 IndexedDB 读完后再补一次迁移：避免启动 900ms 时还没加载完就被标记已迁移 */
  window.addEventListener('yanio-material-ready', function () {
    Object.keys(migratedImageOwners).forEach(function (k) { delete migratedImageOwners[k]; });
    imageMigrateRetryAt = 0;
    setTimeout(function () { try { migrateLargeCardImages(); } catch (e) {} }, 150);
  });
  /* 字卡库里改了字卡（尤其是把文字字卡全关掉）时立刻检查，别等到下一个发圈排期才提醒 */
  let cardCheckTimer = 0;
  window.addEventListener('yanio-materials-updated', function () {
    if (cardCheckTimer) clearTimeout(cardCheckTimer);
    cardCheckTimer = setTimeout(function () {
      cardCheckTimer = 0;
      try {
        const p = contact();
        if (!p) return;
        const c = conf();
        if (!c.postEnabled) return;
        if (!pickPostText(p.id, c, [])) remindEmptyCards('post');
      } catch (e) {}
    }, 400);
  });

  setTimeout(function () {
    try {
      flush();
      ensureFeed();
    } catch (e) {}
    try { migrateLargeCardImages(); } catch (e) {}
  }, 900);

  /* 页面一直开着也要到点发圈：一分钟一拍 */
  setInterval(function () {
    try {
      flush();
      ensureFeed();
    } catch (e) {}
  }, 60000);

  H.social = {
    KEY: KEY,
    contact: contact,
    ensureFeed: ensureFeed,
    flush: flush,
    onMyPost: onMyPost,
    onMyComment: onMyComment,
    onUserMessage: onUserMessage,
    testPost: testPost,
    kick: kick,
    reset: function () {
      state = { v: 2, pending: [], next: {}, lastShotAt: 0 };
      try { localStorage.removeItem(KEY); } catch (e) {}
    },
    pendingCount: function () { return state.pending.length; }
  };
})();
