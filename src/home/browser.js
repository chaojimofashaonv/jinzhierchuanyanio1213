/* yanio · 桌面：浏览器
   站内搜索：直接嵌手机版搜索结果（神马），全部在站内打开，不做跳转、不走代理。
   搜到的东西可以「发给 TA」，写进聊天记录（yanio.chat.v1）。 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc;
  const Y = window.Y || {};
  const RK = Y.recordkit || {};
  /* 联系人手机里直接跑桌面同一份原生浏览器页（H.pov==='ta'）：只读联系人手机本地搜索记录，不联网 */
  const POV = !!(H && H.pov === 'ta');

  const SEARCH = 'https://m.sm.cn/s?q=';
  const BILI_SEARCH = 'https://m.bilibili.com/search?keyword=';
  const BILI_VIDEO = 'https://www.bilibili.com/video/';
  const BILI_OPEN = 'https://m.bilibili.com/video/';
  const BILI_PLAYER = 'https://player.bilibili.com/player.html?bvid=';
  const IS_MOBILE = /Mobile|Android|iPhone|iPad|HarmonyOS/i.test(navigator.userAgent || '');

  const ICON = {
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    reload: '<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M19.4 4.4v4.4H15"/>',
    open: '<path d="M9 15 15.4 8.6"/><path d="M10.2 8.6h5.2v5.2"/>',
    share: '<path d="M12 15.2V4.4"/><path d="M8.5 7.6 12 4.1l3.5 3.5"/><path d="M5.6 13.4v5.4h12.8v-5.4"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.9"/>',
    search: '<circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4.3 4.3"/>',
    play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>';
  }

  /* ---------------- 地址 ---------------- */
  function looksLikeUrl(v) {
    if (/^https?:\/\//i.test(v)) return true;
    return /^[\w-]+(\.[a-z]{2,})(:\d+)?([/?#]|$)/i.test(v);
  }
  function targetOf(v) {
    if (/^https?:\/\//i.test(v)) return v;
    if (looksLikeUrl(v)) return 'https://' + v;
    return SEARCH + encodeURIComponent(v);
  }
  function isSearchUrl(url) {
    return String(url).indexOf(SEARCH) === 0;
  }
  function hostOf(url) {
    let h = url;
    try { h = new URL(url).host; } catch (e) {}
    return String(h || '').replace(/^www\./i, '');
  }
  function shortUrl(url) {
    return String(url).replace(/^https?:\/\//i, '').replace(/\/$/, '');
  }
  function contactName() {
    try {
      if (POV && H.identity && typeof H.identity.get === 'function') {
        const v = H.identity.get('chat');
        if (v && v.peer) return String(v.peer);
      }
      const c = H.contact && H.contact('chat');
      if (c && c.name) return c.name;
    } catch (e) {}
    return POV ? '你' : 'TA';
  }

  /* ---------------- B 站（官方链接 / 官方播放器） ---------------- */
  function biliId(v) {
    const s = String(v || '');
    const bv = s.match(/BV[0-9A-Za-z]{10}/);
    if (bv) return { bvid: bv[0] };
    const av = s.match(/\bav(\d+)\b/i);
    if (av) return { aid: av[1] };
    return null;
  }
  function fmtNum(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + ' 亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万';
    return String(n);
  }
  function durText(sec) {
    sec = Number(sec) || 0;
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  let biliSeq = 0;
  let biliReq = 0;
  function biliFetch(idObj, cb) {
    const name = '__ybili' + (++biliSeq);
    const q = idObj.bvid ? 'bvid=' + encodeURIComponent(idObj.bvid) : 'aid=' + encodeURIComponent(idObj.aid);
    const s = document.createElement('script');
    let done = false;
    function finish(data) {
      if (done) return;
      done = true;
      try { delete window[name]; } catch (e) { window[name] = undefined; }
      if (s.parentNode) s.parentNode.removeChild(s);
      cb(data);
    }
    window[name] = function (res) { finish(res && res.code === 0 ? res.data : null); };
    s.onerror = function () { finish(null); };
    s.src = 'https://api.bilibili.com/x/web-interface/view?' + q + '&jsonp=jsonp&callback=' + name;
    document.head.appendChild(s);
    setTimeout(function () { finish(null); }, 8000);
  }

  /* ---------------- 一起看：联系人的弹幕 / 聊天 ---------------- */
  /* 内置兜底只在字卡库彻底没有可用卡时用；正常回话和其他聊天一样从
     字卡库「聊天 / 主字卡」抽，系统预设 + 自行添加都走同一套停用开关。 */
  const WATCH_LINES = [
    '这段我循环了好几遍', '你也在看吗', '别快进这一段', '画面好好看',
    '声音开小一点', '这里有点想哭', '一起看到结尾吧', '这个镜头我喜欢',
    '刚刚卡了一下', '记得喝水'
  ];
  const WATCH_REPLIES = [
    '嗯，我在看', '这一段我也喜欢', '你看得比我快', '刚刚走神了一下',
    '别跳，等下这段', '好，看到最后', '和你一起看感觉不一样', '记得眨眼', '我在'
  ];
  /* 与聊天页 cardSource / bankFor 同一套分类口径 */
  const WATCH_RULES = [
    { k: ['晚安', '睡了', '困', '睡觉', '好梦'], b: 'night' },
    { k: ['累', '忙', '加班', '辛苦', '烦'], b: 'work' },
    { k: ['想', '喜欢', '爱', '心动', '贴贴'], b: 'miss' },
    { k: ['冷', '降温', '下雨', '天气', '风', '雪'], b: 'snow' },
    { k: ['吃', '饿', '饭', '咖啡', '奶茶'], b: 'food' },
    { k: ['照片', '图', '拍', '好看'], b: 'photo' },
    { k: ['难受', '不开心', '生气', '难过', '哭'], b: 'mood' },
    { k: ['谢谢', '感谢', '在吗', '在干嘛', '干嘛'], b: 'idle' }
  ];
  const WATCH_BANK_PATHS = {
    night: ['reply.晚安'],
    work: ['reply.工作', 'reply.累了'],
    miss: ['reply.想你'],
    snow: ['reply.天气'],
    food: ['reply.吃饭'],
    photo: ['reply.照片'],
    mood: ['reply.难过'],
    idle: ['reply.疑问', 'reply.闲聊', 'reply.通用'],
    poetic: ['reply.通用'],
    warm: ['reply.通用']
  };
  const STK_CATS = [
    { key: 'kao', name: '颜文字', kind: 'text', path: 'import.颜文字' },
    { key: 'emoji', name: 'emoji', kind: 'emoji', path: 'import.emoji' },
    { key: 'sticker', name: '表情包', kind: 'sticker', path: 'import.表情包' },
    { key: 'image', name: '图片', kind: 'image', path: 'import.图片' }
  ];
  let watchStops = [];
  function watchStop() {
    var pn = document.querySelector('#panel');
    if (pn) pn.classList.remove('watch-fs');
    if (document.fullscreenElement) {
      try { document.exitFullscreen().catch(function () {}); } catch (e) {}
    }
    var bw = document.querySelector('#watch');
    if (bw && bw.parentNode === document.body) bw.parentNode.removeChild(bw);
    try { if (H.closePoke) H.closePoke(); } catch (e) {}
    for (let i = 0; i < watchStops.length; i++) {
      try { watchStops[i](); } catch (e) {}
    }
    watchStops = [];
  }
  function watchLater(fn, ms) {
    const id = setTimeout(fn, ms);
    watchStops.push(function () { clearTimeout(id); });
  }
  function pickLine(list) {
    return list[Math.floor(Math.random() * list.length)];
  }
  const WATCH_UI_KEY = 'yanio.watch.ui';
  function readWatchUi() {
    try {
      const raw = sessionStorage.getItem(WATCH_UI_KEY);
      const d = raw ? JSON.parse(raw) : null;
      return d && typeof d === 'object' ? d : {};
    } catch (e) { return {}; }
  }
  function saveWatchUi(patch) {
    try {
      const cur = readWatchUi();
      const next = Object.assign({}, cur, patch || {});
      sessionStorage.setItem(WATCH_UI_KEY, JSON.stringify(next));
      return next;
    } catch (e) { return patch || {}; }
  }
  const WATCH_REPLY_FALLBACK = {
    pace: { min: 1, max: 40, bubbles: 2 },
    rn: { on: true, pct: 20, tipOn: true, tipPct: 35 },
    poke: { on: true, pct: 10, fmt: 'std', tpl: '' },
    multi: { on: true, pct: 38, min: 2, max: 5, rand: true, syms: ['，', '。', '！', '？', '……', '——'] },
    media: { on: true, sticker: 10, image: 5, voice: 5, emoji: 8, bigEmoji: 30 },
    kao: { on: true, pct: 5 },
    quote: { on: true, pct: 30, selfPct: 15 }
  };
  const WATCH_QUIET = ['对方未读', '那头安静了下来', '对方正在想怎么回复 · 等一下', '这一轮字卡还没抽出来'];
  function watchReplyCfg() {
    try {
      if (window.Y && window.Y.reply) {
        const cfg = window.Y.reply.load();
        if (window.Y.reply.cfgFor) return window.Y.reply.cfgFor('chat', cfg);
        return cfg;
      }
    } catch (e) {}
    return WATCH_REPLY_FALLBACK;
  }
  function watchRoll(p) { return Number(p) > 0 && Math.random() * 100 < Number(p); }
  function watchSpan(a, b) {
    a = Number(a) || 0;
    b = Number(b);
    if (!isFinite(b) || b < a) b = a;
    return a + Math.random() * (b - a);
  }
  function watchMatId() {
    try {
      const d = readChat();
      return (d && d.profile && d.profile.id) || 'ta';
    } catch (e) { return 'ta'; }
  }
  /* 按聊天同一口径从字卡库取卡（含系统预设 + 自行添加，已关的不取） */
  function watchPool(paths) {
    const M = window.Y && window.Y.materials;
    if (!M || !M.pool) return [];
    const id = watchMatId();
    const out = [];
    const seen = {};
    try { if (M.invalidate) M.invalidate(); } catch (e) {}
    (Array.isArray(paths) ? paths : [paths]).forEach(function (path) {
      let list = [];
      try { list = M.pool(id, path) || []; } catch (e) { list = []; }
      list.forEach(function (card) {
        if (!card) return;
        const text = String(card.text || card.title || card.name || '').replace(/\s+/g, ' ').trim();
        const src = String(card.src || '').trim();
        const audio = String(card.audio || (card.media === '语音' ? card.src : '') || card.url || '').trim();
        if (!text && !src && !audio) return;
        const key = text + '\u0000' + src + '\u0000' + audio;
        if (seen[key]) return;
        seen[key] = 1;
        out.push({ text: text, src: src, audio: audio, dur: Number(card.dur) || 4, path: path, raw: card });
      });
    });
    return out;
  }
  function watchBankFor(text) {
    const s = String(text || '');
    for (let i = 0; i < WATCH_RULES.length; i++) {
      if (WATCH_RULES[i].k.some(function (k) { return s.indexOf(k) >= 0; })) return WATCH_RULES[i].b;
    }
    return Math.random() < .35 ? 'poetic' : 'idle';
  }
  function watchCardPool(userText) {
    /* 和聊天一样：先看「字卡库 → 聊天 → 主字卡」，没有就按最近一句选回复分类 */
    let pool = watchPool(['import.主字卡']);
    if (pool.length) return pool;
    const bank = watchBankFor(userText);
    pool = watchPool(WATCH_BANK_PATHS[bank] || WATCH_BANK_PATHS.idle);
    if (pool.length) return pool;
    /* 该分类全部被关掉时，再看其它聊天回复分类里有没有可用卡 */
    const M = window.Y && window.Y.materials;
    const paths = [];
    if (M && Array.isArray(M.PATHS)) {
      M.PATHS.forEach(function (p) {
        if (p && typeof p.path === 'string' && p.path.indexOf('reply.') === 0) paths.push(p.path);
      });
    }
    return paths.length ? watchPool(paths) : [];
  }
  function watchPickCards(userText, n) {
    let pool = watchCardPool(userText).filter(function (c) { return c && c.text; });
    let texts = pool.map(function (c) { return c.text; });
    if (!texts.length) texts = WATCH_REPLIES.slice();
    const out = [];
    let bag = texts.slice();
    while (out.length < n) {
      if (!bag.length) bag = texts.slice();
      const i = Math.floor(Math.random() * bag.length);
      out.push(bag.splice(i, 1)[0]);
    }
    return out;
  }
  function watchJoinCards(parts, cfg) {
    const list = parts.filter(function (x) { return x !== '' && x != null; });
    if (list.length <= 1) return list.join('');
    const ends = '，。！？…—、；：';
    const multi = (cfg && cfg.multi) || WATCH_REPLY_FALLBACK.multi;
    let out = String(list[0]);
    for (let i = 1; i < list.length; i++) {
      let sym = ' ';
      if (multi.rand && multi.syms && multi.syms.length) sym = pickLine(multi.syms);
      const prev = out.slice(-1);
      if (sym !== ' ' && sym !== '\n' && ends.indexOf(prev) >= 0) sym = ' ';
      out += sym + String(list[i]);
    }
    return out;
  }
  function watchPickMatItem(path, needSrc) {
    let list = watchPool([path]);
    if (needSrc) list = list.filter(function (c) { return !!c.src; });
    return list.length ? pickLine(list) : null;
  }
  function watchPickVoice() {
    const list = watchPool(['import.语音']).filter(function (c) { return !!c.audio; });
    if (!list.length) return null;
    const c = pickLine(list);
    return { kind: 'voice', dur: Math.max(1, Math.round(Number(c.dur) || 4)), audio: c.audio, text: c.text || '语音' };
  }
  function watchRollMedia(cfg) {
    const m = cfg && cfg.media;
    if (!m || m.on === false) return null;
    if (watchRoll(m.sticker)) {
      const card = watchPickMatItem('import.表情包');
      if (card && card.src) return { kind: 'image', img: card.src, text: card.text || '表情', sticker: 1 };
      if (card && card.text) return { kind: 'sticker', text: card.text };
    }
    if (watchRoll(m.image)) {
      const card = watchPickMatItem('import.图片', true);
      if (card) return { kind: 'image', img: card.src, text: card.text || '' };
    }
    if (watchRoll(m.voice)) {
      const v = watchPickVoice();
      if (v) return v;
    }
    if (watchRoll(m.emoji)) {
      const card = watchPickMatItem('import.emoji');
      if (card && card.text) {
        const out = { kind: 'emoji', text: card.text };
        if (watchRoll(m.bigEmoji)) out.big = 1;
        return out;
      }
      const emo = pickLine(['🌙', '☕️', '❄️', '🐈', '🫧', '🌿', '🍂', '💭']);
      return { kind: 'emoji', text: emo, big: watchRoll(m.bigEmoji) ? 1 : 0 };
    }
    return null;
  }
  function watchPickQuote(cfg, mine, ta) {
    if (!cfg || !cfg.quote || !cfg.quote.on || !watchRoll(cfg.quote.pct)) return null;
    if (ta && watchRoll(cfg.quote.selfPct)) return { from: 'ta', text: String(ta).slice(0, 60) };
    if (mine) return { from: 'me', text: String(mine).slice(0, 60) };
    return null;
  }
  function watchComposeOne(cfg, userText, quote) {
    const med = watchRollMedia(cfg);
    if (med) return med;
    const multi = (cfg && cfg.multi) || WATCH_REPLY_FALLBACK.multi;
    const n = (multi.on && watchRoll(multi.pct))
      ? Math.max(2, Number(multi.min) || 2) + Math.floor(Math.random() * Math.max(1, (Number(multi.max) || 5) - Math.max(2, Number(multi.min) || 2) + 1))
      : 1;
    const cards = watchPickCards(userText, n);
    if (!cards.length) return null;
    const item = { kind: 'text', text: watchJoinCards(cards, cfg) };
    if (quote) item.quote = quote;
    if (cfg && cfg.kao && cfg.kao.on && watchRoll(cfg.kao.pct)) {
      const kao = watchPickMatItem('import.颜文字');
      if (kao && kao.text) item.kao = kao.text;
    }
    return item;
  }
  function watchPickPokeForTa() {
    const list = watchPool(['import.拍一拍']);
    const card = list.length ? pickLine(list) : null;
    const action = card ? card.text : '';
    let key = '';
    if (card && card.raw) {
      const system = !!card.raw.system;
      const group = card.raw.group ? String(card.raw.group).trim() : (system ? '常用' : '未分组');
      key = (system ? 'preset' : 'added') + '::' + group;
    }
    let pf = { fmt: 'std', tpl: '' };
    try {
      const R = window.Y && window.Y.reply;
      if (R && R.pokeCfgFor) pf = R.pokeCfgFor(key, R.load());
    } catch (e) {}
    const out = { kind: 'poke', text: action, pokeFmt: pf.fmt || 'std' };
    if (out.pokeFmt === 'tpl' && pf.tpl) out.pokeTpl = String(pf.tpl).slice(0, 120);
    return out;
  }
  function watchQuietLine() {
    const pool = watchPool(['readno.已读不回原因']).map(function (c) { return c.text; }).filter(function (t) {
      return t && t.indexOf('阻挡') < 0 && t.indexOf('拦下') < 0 && t.indexOf('信号') < 0 && t.indexOf('盲区') < 0;
    });
    return pool.length ? pickLine(pool) : pickLine(WATCH_QUIET);
  }
  function watchPickDm() {
    const pool = watchCardPool('').filter(function (c) { return c && c.text && !c.src; });
    const text = pool.length ? pickLine(pool).text : pickLine(WATCH_LINES);
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  }
  function watchChatNames() {
    let me = '用户';
    try {
      const d = readChat();
      const p = (d && d.profile) || {};
      me = String(p.me || '').trim() || '用户';
    } catch (e) {}
    if (!me || me === '序' || me === '我') me = '用户';
    return { me: me, peer: contactName() };
  }
  function watchMediaSrc(ref) {
    if (!ref) return '';
    if (String(ref).indexOf('mref:') !== 0) return String(ref);
    const m = window.Y && window.Y.store && window.Y.store.media;
    try { if (m && m.src) return m.src(ref) || ''; } catch (e) {}
    return '';
  }
  function hydrateWatchImgs(root) {
    const m = window.Y && window.Y.store && window.Y.store.media;
    if (!m || !root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('img[data-wref]'), function (img) {
      const ref = img.getAttribute('data-wref');
      if (!ref || img.dataset.wloading === '1') return;
      img.dataset.wloading = '1';
      let name = ref;
      try { name = m.nameFrom ? m.nameFrom(ref) : String(ref).replace(/^mref:/, ''); } catch (e) {}
      if (m.getRaw) {
        m.getRaw(name).then(function (v) {
          if (v && img.isConnected) {
            img.src = v;
            img.removeAttribute('data-wref');
          }
        }, function () {});
      }
    });
  }
  function watchPokeLine(m, who, names) {
    const R = window.Y && window.Y.reply;
    if (R && R.pokeSay) {
      return R.pokeSay(m.from, m.text || '', names, m.pokeFmt || 'std', m.pokeTpl || '');
    }
    const n = names || { me: '用户', peer: who || '联系人' };
    const a = String(m.text || '').trim();
    const from = m.from === 'me' ? n.me : n.peer;
    const other = m.from === 'me' ? n.peer : n.me;
    if (!a) return from + ' 拍了拍 ' + other;
    if (m.pokeFmt === 'raw') return a;
    const act = a.replace(/^我/, '');
    if (m.pokeFmt === 'subj') return from + ' ' + act;
    if (m.pokeFmt === 'tpl') {
      const t = String(m.pokeTpl || '').trim() || '{拍} {动作}';
      return t.replace(/\{我\}/g, n.me).replace(/\{TA\}/g, n.peer)
        .replace(/\{拍\}/g, from).replace(/\{被拍\}/g, other).replace(/\{动作\}/g, act);
    }
    return from + ' ' + act.replace(/你(?!们)/g, other);
  }

  /* ---------------- 分享 ---------------- */
  /* 聊天 / 短信 / 私信里的链接卡点过来：先记下网址，面板一打开就直接开它 */
  let pendingUrl = '';
  function readChat() {
    let d = null;
    try { d = window.Y.store.chat(); } catch (e) {}
    if (!d || typeof d !== 'object') d = {};
    if (!Array.isArray(d.messages)) d.messages = [];
    if (!d.profile) {
      d.profile = { id: 'ta', name: '联系人', me: '用户', status: 'yanio · 在线', avatarImg: '', signature: '' };
    }
    if (!d.meta) d.meta = { used: {}, lastReplyAt: 0, statusAt: Date.now() };
    if (!d.v) d.v = 1;
    return d;
  }
  function sendShare(page, note) {
    const d = readChat();
    const title = page.q || hostOf(page.url);
    const id = 'web-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    d.messages.push({
      id: id,
      from: POV ? 'ta' : 'me',
      viaPhone: POV ? 1 : undefined,
      kind: 'card',
      text: title + (note ? ' · ' + note : ''),
      card: {
        label: page.search ? '浏览器 · 搜索结果' : '浏览器 · 网页',
        no: '',
        quote: title,
        foot: hostOf(page.url),
        seal: '网',
        note: note || ''
      },
      url: page.url,
      at: Date.now(),
      fav: false,
      taFav: 0
    });
    let ok = false;
    try { ok = window.Y.store.saveChat(d); } catch (e) { ok = false; }
    if (!ok) {
      H.toast('聊天记录这次没发出去，请稍后再试');
      return false;
    }
    H.toast('已发给 ' + contactName() + ' · 在聊天里能看到');
    return true;
  }

  function closeShare() {
    const old = document.querySelector('.share-layer');
    if (old) old.remove();
  }
  function shareSheet(page) {
    closeShare();
    const who = contactName();
    const label = page.search ? '浏览器 · 搜索结果' : '浏览器 · 网页';
    const title = page.q || hostOf(page.url);

    const layer = document.createElement('div');
    layer.className = 'share-layer';
    layer.innerHTML =
      '<div class="share-backdrop" data-share-cancel></div>' +
      '<section class="share-sheet" role="dialog" aria-modal="true" aria-label="发给 ' + esc(who) + '">' +
        '<div class="share-grab"></div>' +
        '<div class="share-head"><b>发给 ' + esc(who) + '</b><span>' + esc(label) + '</span></div>' +
        '<div class="share-card">' +
          '<span class="share-card-tag">' + (page.search ? '搜索结果' : '网页') + '</span>' +
          '<b class="share-card-title">' + esc(title) + '</b>' +
          '<span class="share-card-url">' + esc(shortUrl(page.url)) + '</span>' +
        '</div>' +
        '<label class="share-note"><input id="share-note" type="search" maxlength="40" placeholder="加一句话（可选）" autocomplete="off"></label>' +
        '<div class="share-actions">' +
          '<button type="button" class="ghost" data-share-cancel>取消</button>' +
          '<button type="button" class="primary" data-share-send>发送</button>' +
        '</div>' +
      '</section>';
    const shell = H.overlayRoot || document.querySelector('.home') || document.body;
    shell.appendChild(layer);

    const input = layer.querySelector('#share-note');
    const send = layer.querySelector('[data-share-send]');

    function onKey(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
    function close() {
      document.removeEventListener('keydown', onKey, true);
      closeShare();
    }
    function doSend() {
      const note = input.value.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (sendShare(page, note)) close();
    }
    layer.querySelectorAll('[data-share-cancel]').forEach(b => b.addEventListener('click', close));
    send.addEventListener('click', doSend);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSend(); } });
    document.addEventListener('keydown', onKey, true);
  }

  /* ---------------- 浏览器 ---------------- */
  function buildBrowser(el) {
    el.innerHTML =
      '<div class="rp-sec rp-page pg-browser">' +
        '<div id="b-hero">' + (POV
          ? H.hero('BROWSER', 'TA 的浏览器',
              '联系人手机里搜过的东西和当时看到的页面摘要；只读本机记录，不联网。')
          : H.hero('BROWSER', '站内搜一搜',
              '搜点什么，或者粘贴链接 / BV 号。结果在站内打开，顺手也能发给 TA。')) + '</div>' +
        '<div class="rp-card browser-bar">' +
          '<input class="id-input" id="b-q" type="search" placeholder="搜索、粘贴链接或 BV 号…" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
          '<button class="id-btn" id="b-go" type="button">搜索</button>' +
        '</div>' +
        '<div id="b-out"></div>' +
      '</div>';
    const out = $('#b-out', el), q = $('#b-q', el), heroEl = $('#b-hero', el);
    const browserState = RK.createState();
    function showHero(on) { if (heroEl) heroEl.hidden = !on; }

    function userHistRows(list, parsed) {
      if (!list.length) {
        return '<div class="id-empty">' + (RK.stateHasFilter(browserState) ? '没有匹配的搜索记录。' : '还没有搜索记录。搜点什么，或者直接输入网址。') + '</div>';
      }
      return '<div class="hist-list">' + list.map(function (s) {
        const hi = parsed ? RK.highlight(s, parsed) : esc(s);
        return '<div class="rp-card hist-row">' +
          '<button class="hist-main" type="button" data-q="' + esc(s) + '">' + icon('clock') + '<span>' + hi + '</span></button>' +
          '<button class="hist-share" type="button" data-share-q="' + esc(s) + '" aria-label="把这条发给 TA" title="发给 TA">' + icon('share') + '</button>' +
        '</div>';
      }).join('') + '</div>';
    }
    function bindUserHistRows() {
      out.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
        q.value = b.dataset.q;
        search(b.dataset.q);
      }));
      out.querySelectorAll('[data-share-q]').forEach(b => b.addEventListener('click', () => {
        const v = b.dataset.shareQ;
        const url = targetOf(v);
        shareSheet({ q: v, url: url, search: isSearchUrl(url) });
      }));
    }
    function renderUserHist() {
      const list = H.S.searches;
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function () { return Date.now(); },
        fields: function (s) { return [s, '搜索记录']; }
      }).list;
      const box = out.querySelector('#b-hist-list');
      if (box) {
        box.innerHTML = userHistRows(filtered, RK.parseQuery(browserState.query));
        bindUserHistRows();
      }
      const cnt = out.querySelector('.pg-browser [data-rk-count]');
      if (cnt) cnt.textContent = RK.countText(filtered.length, list.length, RK.stateHasFilter(browserState));
    }
    function history() {
      watchStop();
      showHero(true);
      if (POV && H.povBrowserList) { renderPovHistory(); return; }
      const list = H.S.searches;
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function () { return Date.now(); },
        fields: function (s) { return [s, '搜索记录']; }
      }).list;
      const wui = POV ? null : readWatchUi();
      const resumeHtml = (wui && (wui.bvid || wui.aid))
        ? '<button class="rp-card watch-resume" type="button" id="b-watch-resume">' +
            '<span class="wr-k">继续上次一起看</span>' +
            '<b class="wr-title">' + esc(String(wui.title || 'B 站视频')) + '</b>' +
            '<span class="wr-go">打开 →</span>' +
          '</button>'
        : '';
      out.innerHTML =
        resumeHtml +
        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>01</span>搜索记录' + (list.length ? ' · ' + list.length : '') + '</h4>' +
          RK.barHtml({
            id: 'b-hist-q',
            state: browserState,
            total: list.length,
            shown: filtered.length,
            placeholder: '筛选搜索记录… 多词/“短语”/-排除',
            dateRange: false
          }) +
          '<div id="b-hist-list">' + userHistRows(filtered, RK.parseQuery(browserState.query)) + '</div>' +
        '</div>' +
        '<p class="rp-hint lib-tiny">搜索会真的联网，结果直接开在站内 · 记录只保存在这台设备上。</p>';
      const rb = $('#b-watch-resume', out);
      if (rb) rb.addEventListener('click', function () {
        const u = readWatchUi();
        if (!u) return;
        if (u.bvid) watch(null, { bvid: u.bvid });
        else if (u.aid) watch(null, { aid: u.aid });
      });
      bindUserHistRows();
      if (RK.bind) RK.bind(out, { state: browserState, onChange: renderUserHist });
    }

    function povHistRows(list, parsed) {
      if (!list.length) {
        return '<div class="id-empty">' + (RK.stateHasFilter(browserState) ? '没有匹配的搜索记录。' : '还没有搜索记录。搜点什么，或者直接输入网址。') + '</div>';
      }
      const groups = RK.groups(list, { ts: function (s) { return s.at; }, state: browserState });
      return RK.groupsHtml(groups, {
        state: browserState,
        dayItemsClass: 'hist-list',
        renderItem: function (s) {
          const hi = parsed ? RK.highlight(s.q || '', parsed) : esc(s.q);
          return '<div class="rp-card hist-row">' +
            '<button class="hist-main" type="button" data-povrec="' + esc(s.id) + '">' + icon('clock') + '<span>' + hi + '</span></button>' +
          '</div>';
        }
      });
    }
    function bindPovHistRows() {
      out.querySelectorAll('[data-povrec]').forEach(function (b) {
        b.addEventListener('click', function () {
          const rec = H.povBrowserList().filter(function (x) { return x.id === b.dataset.povrec; })[0];
          if (rec) openPovRecord(rec);
        });
      });
    }
    function renderPovHist() {
      const list = H.povBrowserList();
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function (s) { return s.at; },
        fields: function (s) { return [s.q || '', s.cat || '', s.note || '', s.at || '']; }
      }).list;
      const box = out.querySelector('#b-hist-list');
      if (box) {
        box.innerHTML = povHistRows(filtered, RK.parseQuery(browserState.query));
        bindPovHistRows();
      }
      const cnt = out.querySelector('.pg-browser [data-rk-count]');
      if (cnt) cnt.textContent = RK.countText(filtered.length, list.length, RK.stateHasFilter(browserState));
    }
    function renderPovHistory() {
      const list = H.povBrowserList();
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function (s) { return s.at; },
        fields: function (s) { return [s.q || '', s.cat || '', s.note || '', s.at || '']; }
      }).list;
      out.innerHTML =
        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>01</span>搜索记录' + (list.length ? ' · ' + list.length : '') + '</h4>' +
          RK.barHtml({
            id: 'b-hist-q',
            state: browserState,
            total: list.length,
            shown: filtered.length,
            placeholder: '搜搜索词、分类或日期… 多词/“短语”/-排除'
          }) +
          '<div id="b-hist-list">' + povHistRows(filtered, RK.parseQuery(browserState.query)) + '</div>' +
        '</div>' +
        '<p class="rp-hint lib-tiny">这是联系人手机浏览器里留下的搜索记录 · 只看本机，不联网。</p>';
      bindPovHistRows();
      if (RK.bind) RK.bind(out, { state: browserState, onChange: renderPovHist });
    }

    function povResults(qText) {
      const M = window.Y && window.Y.materials;
      const rows = (M && M.DEF && M.DEF.results) || [];
      if (!rows.length) return [];
      const U = window.Y && window.Y.util;
      const start = (U && U.hash ? U.hash(qText) : 0) % rows.length;
      return [rows[start], rows[(start + 2) % rows.length], rows[(start + 4) % rows.length]].filter(Boolean);
    }

    function openPovRecord(rec) {
      watchStop();
      showHero(false);
      const U = window.Y && window.Y.util;
      const when = U && U.dateLabel ? U.dateLabel(rec.at, true) : (U && U.hm ? U.hm(rec.at) : '');
      const picked = povResults(rec.q || '');
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host">' + esc(rec.cat || '网页') + '</span><span></span>' +
        '</div>' +
        '<div class="web-stage">' +
          '<div class="web-screen b-local"><div class="b-local-scroll">' +
            '<div class="b-local-head"><span>' + esc((rec.cat || '网页') + ' · ' + when) + '</span>' +
              '<b>' + esc(rec.q || '') + '</b>' +
              (rec.note ? '<small>' + esc(rec.note) + '</small>' : '') + '</div>' +
            picked.map(function (r) {
              return '<div class="b-local-res"><h4>' + esc(r.title || '') + '</h4><p>' + esc(r.text || '') + '</p><span>' + esc(rec.q || '') + ' · 搜索记录</span></div>';
            }).join('') +
          '</div></div>' +
          '<p class="web-note">这是联系人当时看到的页面摘要，留在手机浏览器记录里 · 不联网</p>' +
        '</div>';
      const back = $('#b-back', out);
      if (back) back.addEventListener('click', history);
    }

    function search(text) {
      const v = (text != null ? text : q.value).trim();
      if (!v) { q.focus(); return; }
      if (POV && H.povBrowserAdd) {
        const rec = H.povBrowserAdd(v);
        q.value = '';
        if (rec) openPovRecord(rec);
        return;
      }
      H.S.searches = [v].concat(H.S.searches.filter(x => x !== v)).slice(0, 8);
      H.save();
      /* B 站：链接 / BV 号直接看官方播放器；「b站 关键词」走 B 站搜索页 */
      const bili = biliId(v);
      if (bili) return openBili(bili);
      const kw = v.match(/^(?:b站|bilibili|哔哩哔哩)[\s:：]*(.+)$/i);
      if (kw) return biliSearch(kw[1].trim());
      const url = targetOf(v);
      page({ q: v, url: url, search: isSearchUrl(url) });
    }

    function biliSearch(keyword) {
      if (!keyword) { q.focus(); return; }
      page({
        q: keyword,
        url: BILI_SEARCH + encodeURIComponent(keyword),
        search: true,
        note: IS_MOBILE ? '' : '当前是桌面浏览器，B 站会按 UA 跳 PC 版；用手机打开就是手机版'
      });
    }

    function openBili(idObj) {
      const req = ++biliReq;
      showHero(false);
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host">bilibili.com</span><span></span>' +
        '</div>' +
        '<div class="bili"><p class="bili-wait">正在读取视频信息…</p></div>';
      $('#b-back', out).addEventListener('click', history);
      biliFetch(idObj, function (info) {
        /* 用户已经离开这个等待页 / 开了另一个视频：迟到的回调不能盖回当前页面 */
        if (req !== biliReq || !out.isConnected || !out.querySelector('.bili-wait')) return;
        paintBili(info, idObj);
      });
    }

    function paintBili(info, idObj) {
      watchStop();
      showHero(false);
      const bvid = (info && info.bvid) || idObj.bvid || '';
      const title = (info && info.title) || 'B 站视频';
      const url = bvid ? (BILI_VIDEO + bvid) : (BILI_VIDEO + 'av' + idObj.aid);
      const openUrl = bvid ? (BILI_OPEN + bvid) : (BILI_OPEN + 'av' + idObj.aid);
      const cover = info && info.pic ? String(info.pic).replace(/^http:/i, 'https:') : '';
      const owner = info && info.owner ? info.owner.name : '';
      const stat = (info && info.stat) || {};
      current = { q: title, title: title, url: url, search: false };

      const meta = [owner,
        stat.view != null ? fmtNum(stat.view) + ' 播放' : '',
        stat.danmaku != null ? fmtNum(stat.danmaku) + ' 弹幕' : ''
      ].filter(Boolean).join(' · ');

      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host" title="' + esc(url) + '">bilibili.com</span>' +
          '<div class="web-tools">' +
            '<a class="web-icon" href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="在 B 站打开" title="新标签">' + icon('open') + '</a>' +
            '<button class="web-share" id="b-share" type="button">' + icon('share') + '<span>发给 TA</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="bili">' +
          (cover ? '<figure class="bili-cover"><img src="' + esc(cover) + '" alt="" referrerpolicy="no-referrer" onerror="this.closest(\'figure\').style.display=\'none\'"><span>' + esc(durText(info && info.duration)) + '</span></figure>' : '') +
          '<h1 class="bili-title">' + esc(title) + '</h1>' +
          (meta ? '<div class="bili-meta">' + esc(meta) + '</div>' : '') +
          (bvid
            ? '<div class="bili-player"><iframe src="' + esc(BILI_PLAYER + encodeURIComponent(bvid) + '&page=1&high_quality=1&danmaku=0&autoplay=0') +
              '" title="' + esc(title) + '" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>'
            : '<p class="bili-wait">没取到视频信息，<a href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站打开</a></p>') +
          '<div class="bili-actions">' +
            '<button id="bili-watch" type="button">' + icon('play') + '<span>一起看</span></button>' +
            '<button id="bili-share" type="button">' + icon('share') + '<span>发给 TA</span></button>' +
            '<a href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站打开</a>' +
          '</div>' +
          '<p class="bili-note">官方播放器嵌入 · 内容版权归 UP 主与 B 站，分享只发原链接</p>' +
        '</div>';

      $('#b-back', out).addEventListener('click', history);
      $('#b-share', out).addEventListener('click', () => shareSheet(current));
      $('#bili-share', out).addEventListener('click', () => shareSheet(current));
      $('#bili-watch', out).addEventListener('click', () => watch(info, idObj));
    }

    /* ---- 一起看：站内播放 + 联系人弹幕 + 聊天 ---- */
    function watch(info, idObj) {
      watchStop();
      showHero(false);
      const bvid = (info && info.bvid) || idObj.bvid || '';
      const aid = !bvid ? (idObj.aid || '') : '';
      const videoKey = bvid || ('av' + aid);
      const savedUi = readWatchUi();
      const savedSame = !!(savedUi && savedUi.key === videoKey && savedUi.startAt &&
        Date.now() - Number(savedUi.startAt) < 6 * 3600 * 1000);
      const sessionStart = savedSame ? Number(savedUi.startAt) : Date.now();
      let title = (info && info.title) || (savedSame && savedUi.title) || 'B 站视频';
      const url = bvid ? (BILI_VIDEO + bvid) : (BILI_VIDEO + 'av' + aid);
      const openUrl = bvid ? (BILI_OPEN + bvid) : (BILI_OPEN + 'av' + aid);
      const who = contactName();
      const duration = (info && Number(info.duration)) || (savedSame && Number(savedUi.dur)) || 0;
      let scope = (savedUi && savedUi.scope === 'all') ? 'all' : 'session';
      let dmOn = !savedUi || savedUi.dm !== false;
      let watchEpoch = 0;
      current = { q: title, title: title, url: url, search: false };
      function saveUi() {
        saveWatchUi({
          key: videoKey,
          bvid: bvid,
          aid: bvid ? '' : String(aid || ''),
          title: title,
          startAt: sessionStart,
          scope: scope,
          dm: dmOn,
          dur: duration || 0,
          at: Date.now()
        });
      }
      saveUi();
      const src = BILI_PLAYER + encodeURIComponent(bvid) +
        '&page=1&high_quality=1&danmaku=0&autoplay=1&as_wide=1' +
        '&hideCoverInfo=1&hideDanmakuButton=1&noFullScreenButton=1' +
        '&noShareButton=1&noRecommendButton=1&noRelated=1&noEndPage=1&noLogo=1';

      out.innerHTML =
        '<div class="web-top watch-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>视频</span></button>' +
          '<span class="web-host" title="' + esc(url) + '">' + esc(title) + '</span>' +
          '<div class="web-tools">' +
            '<button class="web-icon" id="b-share" type="button" aria-label="把这条发给 TA">' + icon('share') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="watch" id="watch">' +
          '<div class="watch-stage">' +
            (bvid ? '<iframe id="watch-frame" src="' + esc(src) + '" title="' + esc(title) + '" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="eager" referrerpolicy="no-referrer"></iframe>' : '') +
            '<div class="dm-layer" id="dm-layer"></div>' +
          '</div>' +
          '<div class="watch-btns">' +
            '<button class="dm-toggle on" id="dm-toggle" type="button">弹幕</button>' +
            '<button class="dm-toggle watch-chat-btn" id="watch-chat-btn" type="button">聊天</button>' +
            '<button class="dm-toggle watch-orient-btn" id="watch-orient" type="button">竖屏</button>' +
            '<button class="dm-toggle" id="watch-reload" type="button">重播</button>' +
            '<button class="dm-toggle" id="watch-fs" type="button">全屏</button>' +
          '</div>' +
          '<div class="watch-rotate-tip">把手机横过来看</div>' +
          '<div class="watch-head">' +
            '<div><b>' + esc(title) + '</b><span>和 ' + esc(who) + ' 一起看 · 后台听声请用播放器小窗或在 B 站打开</span></div>' +
            '<a class="watch-open" href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站</a>' +
          '</div>' +
          '<div class="watch-chat">' +
            '<div class="wc-head"><b>' + esc(who) + '</b><span>边看边聊 · 发的话也会进聊天记录</span>' +
              '<button class="wc-scope" id="wc-scope" type="button">本次</button></div>' +
            '<div class="wc-list" id="wc-list"></div>' +
            '<div class="wc-typing" id="wc-typing" hidden><span class="who">' + esc(who) + '</span><span class="wc-typing-dots" aria-label="正在输入"><i></i><i></i><i></i></span></div>' +
            '<div class="wc-input">' +
              '<button class="wc-tool" id="wc-stk" type="button" aria-label="表情包" title="表情包">表情</button>' +
              '<button class="wc-tool" id="wc-poke" type="button" aria-label="拍一拍" title="拍一拍">拍</button>' +
              '<input id="wc-text" type="search" maxlength="60" placeholder="说点什么…" autocomplete="off">' +
              '<button id="wc-send" type="button">发送</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const listEl = $('#wc-list', out);
      const typingEl = $('#wc-typing', out);
      const scopeBtn = $('#wc-scope', out);
      const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      let wcLimit = 30;
      let lastMineText = '';
      let lastTaText = '';
      let replyQueue = [];
      let replyDraining = false;
      let watchAudio = null;
      let watchAudioBtn = null;
      let dmLaneAt = [0, 0, 0, 0, 0];

      function showTyping(on) {
        if (!typingEl) return;
        typingEl.hidden = !on;
        if (on) {
          const w = typingEl.querySelector('.who');
          if (w) w.textContent = who;
        }
      }
      function stopWatchAudio() {
        if (watchAudio) {
          try { watchAudio.pause(); } catch (e) {}
          watchAudio = null;
        }
        if (watchAudioBtn) {
          watchAudioBtn.classList.remove('playing');
          const ic = watchAudioBtn.querySelector('.wc-voice-ic');
          if (ic) ic.textContent = '▶';
          watchAudioBtn = null;
        }
      }
      function audioSrcAsync(ref, cb) {
        if (!ref) { cb(''); return; }
        if (String(ref).indexOf('mref:') !== 0) { cb(String(ref)); return; }
        const m = window.Y && window.Y.store && window.Y.store.media;
        try { if (m && m.src) { const s = m.src(ref); if (s) { cb(s); return; } } } catch (e) {}
        if (m && m.getRaw) {
          let name = ref;
          try { name = m.nameFrom ? m.nameFrom(ref) : String(ref).replace(/^mref:/, ''); } catch (e) {}
          m.getRaw(name).then(function (v) { cb(v || ''); }, function () { cb(''); });
          return;
        }
        cb('');
      }
      function playWatchAudio(btn, ref) {
        const same = !!(watchAudio && watchAudioBtn === btn);
        stopWatchAudio();
        if (same) return;
        audioSrcAsync(ref, function (srcUrl) {
          if (!srcUrl) {
            if (H.toast) H.toast('这条语音没有可播放的音频');
            return;
          }
          if (!document.querySelector('#watch')) return;
          const a = new Audio(srcUrl);
          watchAudio = a;
          watchAudioBtn = btn;
          btn.classList.add('playing');
          const ic = btn.querySelector('.wc-voice-ic');
          if (ic) ic.textContent = '■';
          a.onended = function () { if (watchAudio === a) stopWatchAudio(); };
          try {
            const p = a.play();
            if (p && p.catch) p.catch(function () { if (watchAudio === a) stopWatchAudio(); });
          } catch (e) { stopWatchAudio(); }
        });
      }

      function renderMsgs(keepPos) {
        const d = readChat();
        const names = watchChatNames();
        const oldH = listEl.scrollHeight;
        const oldTop = listEl.scrollTop;
        const stickerRefs = {};
        try {
          watchPool(['import.表情包']).forEach(function (c) {
            if (!c.src) return;
            stickerRefs[c.src] = 1;
            if (c.src.indexOf('mref:') === 0) stickerRefs[c.src.slice(5)] = 1;
          });
        } catch (e) {}
        function stickerOf(m, ref) {
          if (!m) return false;
          if (m.sticker || m.kind === 'sticker') return true;
          if (!ref || m.kind !== 'image') return false;
          if (stickerRefs[ref]) return true;
          if (ref.indexOf('mref:') === 0 && stickerRefs[ref.slice(5)]) return true;
          return false;
        }
        function quoteHtml(m) {
          const q = m && m.quote;
          if (!q) return '';
          let pic = '';
          if (q.img) {
            const qref = String(q.img);
            const qsrc = watchMediaSrc(qref);
            pic = '<span class="wc-quote-pic"><img' +
              (qsrc ? ' src="' + esc(qsrc) + '"' : ' data-wref="' + esc(qref) + '"') +
              ' alt=""></span>';
          }
          const qwho = q.from === 'me' ? '我' : esc(who);
          return '<div class="wc-quote"><b>' + qwho + '</b>' + pic +
            (q.text ? '<span>' + esc(String(q.text)) + '</span>' : '') + '</div>';
        }
        function linkOf(m, text) {
          const L = window.Y && window.Y.links;
          let lu = (m && m.url) ? String(m.url) : '';
          if (!lu && L && L.first) {
            try { lu = L.first(text || '') || ''; } catch (e) { lu = ''; }
          }
          if (!lu || !/^https?:\/\//i.test(lu)) return '';
          return '<button type="button" class="wc-link" data-wlink="' + esc(lu) + '">' + esc(shortUrl(lu)) + '</button>';
        }
        const kinds = ['text', 'emoji', 'sticker', 'image', 'pic', 'gif', 'poke', 'card', 'voice', 'quiet'];
        const all = d.messages.filter(function (m) {
          if (!m) return false;
          const k = m.kind || (m.from === 'sys' ? 'quiet' : 'text');
          if (kinds.indexOf(k) < 0) return false;
          if (scope === 'session' && (Number(m.at) || 0) < sessionStart) return false;
          if (k === 'text' && !m.text && !m.quote) return false;
          if ((k === 'image' || k === 'pic' || k === 'gif' || k === 'sticker') && !(m.img || m.src) && !m.text) return false;
          if (k === 'quiet' && !m.text) return false;
          return true;
        });
        const total = all.length;
        const hasMore = total > wcLimit;
        const msgs = hasMore ? all.slice(total - wcLimit) : all;
        const moreHtml = hasMore
          ? '<button class="wc-more" type="button" data-wc-more>加载更早的 ' + Math.min(30, total - wcLimit) + ' 条</button>'
          : '';
        const bodyHtml = msgs.map(function (m) {
          const k = m.kind || (m.from === 'sys' ? 'quiet' : 'text');
          const mine = m.from === 'me';
          const rowCls = 'wc-row ' + (mine ? 'me' : '');
          const whoHtml = '<span class="who">' + (mine ? '我' : esc(who)) + '</span>';
          const timeHtml = '<time>' + H.hm(m.at) + '</time>';
          if (k === 'quiet' || m.from === 'sys') {
            return '<div class="wc-row sys quiet">' +
              '<span class="txt">' + esc(m.text || '') + '</span>' + timeHtml +
            '</div>';
          }
          if (k === 'poke') {
            return '<div class="wc-row sys">' +
              '<span class="txt">' + esc(watchPokeLine(m, who, names)) + '</span>' +
              timeHtml +
            '</div>';
          }
          if (k === 'image' || k === 'pic' || k === 'gif' || (k === 'sticker' && (m.img || m.src))) {
            const ref = String(m.img || m.src || '');
            const fast = watchMediaSrc(ref);
            let art = '';
            if (!ref && m.art) {
              try {
                const A = window.Y && window.Y.art;
                if (A && A.photo) art = A.photo(m.art) || '';
              } catch (e) {}
            }
            const srcUrl = fast || art;
            if (ref || srcUrl) {
              const isSticker = stickerOf(m, ref);
              return '<div class="' + rowCls + '">' + whoHtml +
                '<span class="txt wc-media"><span class="wc-pic-wrap' + (isSticker ? ' sticker' : '') + '">' +
                  '<img' + (srcUrl ? ' src="' + esc(srcUrl) + '"' : ' data-wref="' + esc(ref) + '"') +
                  ' alt="' + (isSticker ? '表情包' : '图片') + '" loading="lazy" decoding="async">' +
                '</span></span>' + timeHtml +
              '</div>';
            }
            if (!m.text) return '';
            return '<div class="' + rowCls + '">' + whoHtml +
              '<span class="txt wc-sticker">' + esc(m.text) + '</span>' + timeHtml +
            '</div>';
          }
          if (k === 'sticker') {
            return '<div class="' + rowCls + '">' + whoHtml +
              '<span class="txt wc-sticker">' + esc(m.text || '表情') + '</span>' + timeHtml +
            '</div>';
          }
          if (k === 'emoji') {
            return '<div class="' + rowCls + '">' + whoHtml +
              '<span class="txt' + (m.big ? ' wc-bigemoji' : '') + '">' + esc(m.text) + '</span>' + timeHtml +
            '</div>';
          }
          if (k === 'voice') {
            const dur = Math.max(1, Math.round(Number(m.dur) || 4));
            const durText = '0:' + String(Math.min(59, dur)).padStart(2, '0');
            const audio = String(m.audio || '');
            if (audio) {
              return '<div class="' + rowCls + '">' + whoHtml +
                '<span class="txt"><button type="button" class="wc-voice" data-waudio="' + esc(audio) + '">' +
                  '<span class="wc-voice-ic">▶</span><span>' + durText + '</span>' +
                '</button></span>' + timeHtml +
              '</div>';
            }
            return '<div class="' + rowCls + '">' + whoHtml +
              '<span class="txt wc-voice-off">语音 ' + durText + '</span>' + timeHtml +
            '</div>';
          }
          if (k === 'card') {
            const c = m.card || {};
            const cardText = String(c.quote || m.text || '[字卡]');
            return '<div class="' + rowCls + '">' + whoHtml +
              '<span class="txt">' + quoteHtml(m) +
                '<span class="wc-card-txt">' + esc(cardText) + '</span>' +
                (c.note ? '<span class="wc-card-note">' + esc(c.note) + '</span>' : '') +
                linkOf(m, cardText) +
              '</span>' + timeHtml +
            '</div>';
          }
          return '<div class="' + rowCls + '">' + whoHtml +
            '<span class="txt">' + quoteHtml(m) + esc(m.text || '') +
              (m.kao ? '<span class="wc-kao">' + esc(m.kao) + '</span>' : '') +
              linkOf(m, m.text) +
            '</span>' + timeHtml +
          '</div>';
        }).join('');
        const empty = (scope === 'session' && d.messages.length)
          ? '本次一起看还没有聊天，说一句吧。'
          : '还没有聊过，说一句一起看吧。';
        listEl.innerHTML = bodyHtml ? (moreHtml + bodyHtml) : ('<p class="wc-empty">' + empty + '</p>');
        hydrateWatchImgs(listEl);
        if (keepPos) {
          requestAnimationFrame(function () {
            if (!listEl.isConnected) return;
            listEl.scrollTop = oldTop + (listEl.scrollHeight - oldH);
          });
        } else {
          listEl.scrollTop = listEl.scrollHeight;
        }
      }

      function spawnDm(text) {
        if (REDUCED || !dmOn || document.hidden) return;
        const layer = document.querySelector('#dm-layer');
        const toggle = document.querySelector('#dm-toggle');
        if (!layer || !text || !toggle || !toggle.classList.contains('on')) return;
        if (layer.children.length >= 6) return;
        let s = String(text).replace(/\s+/g, ' ').trim();
        if (!s) return;
        if (s.length > 36) s = s.slice(0, 35) + '…';
        const now = Date.now();
        let lane = 0;
        for (let i = 1; i < dmLaneAt.length; i++) {
          if (dmLaneAt[i] < dmLaneAt[lane]) lane = i;
        }
        if (now - (dmLaneAt[lane] || 0) < 900) return;
        dmLaneAt[lane] = now;
        const dm = document.createElement('span');
        dm.className = 'dm';
        dm.textContent = s;
        dm.style.top = (8 + lane * 13) + '%';
        dm.style.animationDuration = (7 + Math.random() * 4).toFixed(1) + 's';
        layer.appendChild(dm);
        dm.addEventListener('animationend', function () { dm.remove(); });
      }

      function pushMsg(from, payload) {
        const item = (typeof payload === 'string')
          ? { kind: 'text', text: payload }
          : Object.assign({ kind: 'text', text: '' }, payload || {});
        const d = readChat();
        const at = Date.now();
        const m = {
          id: 'watch-' + at.toString(36) + Math.random().toString(36).slice(2, 5),
          from: from,
          kind: item.kind || (from === 'sys' ? 'quiet' : 'text'),
          text: String(item.text == null ? '' : item.text),
          at: at
        };
        const ref = String(item.img || item.src || '').trim();
        if (ref) m.img = ref;
        if (item.sticker) m.sticker = 1;
        if (item.big) m.big = 1;
        if (item.kao) m.kao = item.kao;
        if (item.quote) m.quote = item.quote;
        if (item.pokeFmt) m.pokeFmt = item.pokeFmt;
        if (item.pokeTpl) m.pokeTpl = item.pokeTpl;
        if (item.audio) m.audio = item.audio;
        if (item.dur) m.dur = item.dur;
        if (item.card) m.card = item.card;
        if (item.url) m.url = item.url;
        if (item.event) m.event = item.event;
        if (item.taText) m.taText = item.taText;
        d.messages.push(m);
        if (!d.meta) d.meta = {};
        d.meta.lastReplyAt = at;
        try { window.Y.store.saveChat(d); } catch (e) {}
        renderMsgs();
        if (from === 'ta' && (m.kind === 'text' || m.kind === 'emoji') && m.text) spawnDm(m.text);
        return m;
      }

      function watchDelay(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
      }
      async function respondWatch(job, epoch) {
        const cfg = watchReplyCfg();
        let pace = (window.Y && window.Y.reply && window.Y.reply.paceFor)
          ? window.Y.reply.paceFor('chat', cfg)
          : (cfg && cfg.pace);
        if (!pace) pace = WATCH_REPLY_FALLBACK.pace;
        let waitMs = watchSpan(pace.min, pace.max) * 1000;
        if (waitMs < 350) waitMs = 350;
        const silent = !!(cfg.rn && cfg.rn.on && watchRoll(cfg.rn.pct));
        const poke = !silent && !!(cfg.poke && cfg.poke.on && watchRoll(cfg.poke.pct));
        if (silent || poke) waitMs = Math.min(waitMs, 4200);
        if (!silent) showTyping(true);
        await watchDelay(Math.max(250, waitMs));
        if (epoch !== watchEpoch || !document.querySelector('#watch')) return;
        if (silent) {
          showTyping(false);
          await watchDelay(600 + Math.random() * 600);
          if (epoch !== watchEpoch || !document.querySelector('#watch')) return;
          const line = watchQuietLine();
          pushMsg('sys', { kind: 'quiet', text: line, taText: line });
          return;
        }
        if (poke) {
          await watchDelay(380 + Math.random() * 420);
          if (epoch !== watchEpoch || !document.querySelector('#watch')) return;
          showTyping(false);
          pushMsg('ta', watchPickPokeForTa());
          return;
        }
        const quote = watchPickQuote(cfg, job.text || lastMineText, lastTaText);
        const bubbles = Math.max(1, Math.min(5, Number(pace.bubbles) || 2));
        const count = 1 + Math.floor(Math.random() * bubbles);
        for (let i = 0; i < count; i++) {
          showTyping(true);
          await watchDelay(420 + Math.random() * 620);
          if (epoch !== watchEpoch || !document.querySelector('#watch')) { showTyping(false); return; }
          showTyping(false);
          const item = watchComposeOne(cfg, job.text || lastMineText, i === 0 ? quote : null);
          if (!item) continue;
          pushMsg('ta', item);
          if (item.kind === 'text' && item.text) lastTaText = item.text;
        }
      }
      function drainReplies() {
        if (replyDraining) return;
        replyDraining = true;
        const epoch = watchEpoch;
        (async function () {
          while (replyQueue.length) {
            if (epoch !== watchEpoch || !document.querySelector('#watch')) break;
            const job = replyQueue.shift();
            try { await respondWatch(job, epoch); }
            catch (e) { showTyping(false); }
          }
          replyDraining = false;
          if (replyQueue.length && epoch === watchEpoch) drainReplies();
        })();
      }
      function scheduleTaReply(text) {
        replyQueue.push({ text: text || '' });
        drainReplies();
      }

      function send() {
        const inp = $('#wc-text', out);
        const text = inp.value.replace(/\s+/g, ' ').trim();
        if (!text) { inp.focus(); return; }
        inp.value = '';
        lastMineText = text;
        pushMsg('me', { kind: 'text', text: text });
        scheduleTaReply(text);
      }

      /* ---- 表情包：和聊天 / 短信共用字卡库的颜文字 / emoji / 表情包 / 图片 ---- */
      let stkLayer = null;
      let stkFlat = [];
      let stkPosCats = {};
      let stkPosTimer = 0;
      function closeStk() {
        if (stkPosTimer) { clearTimeout(stkPosTimer); stkPosTimer = 0; }
        if (stkLayer) saveStkPosNow();
        if (stkLayer) { stkLayer.remove(); stkLayer = null; }
        stkFlat = [];
      }
      function readStkPos() {
        try {
          const d = JSON.parse(localStorage.getItem('yanio.stk.v1') || 'null');
          if (d && typeof d === 'object') return d;
        } catch (e) {}
        return {};
      }
      function stkItemsOf(path, book) {
        const M = window.Y && window.Y.materials;
        const id = watchMatId();
        const out = [];
        if (!M || !M.pool) return out;
        let cards = [];
        try { if (M.invalidate) M.invalidate(); cards = M.pool(id, path, book) || []; } catch (e) { cards = []; }
        cards.forEach(function (card) {
          if (!card) return;
          const text = String(card.text || card.title || card.name || '').trim();
          const src = String(card.src || '').trim();
          if (!text && !src) return;
          out.push({
            kind: src ? 'image' : (card.kind || ''),
            src: src,
            text: text || '表情包',
            group: String(card.group || '').trim() || '未分组'
          });
        });
        return out;
      }
      function readStkBig() {
        try {
          const st = window.Y && window.Y.store;
          const p = st && st.prefs ? (st.prefs() || {}) : {};
          return !!p.emojiBig;
        } catch (e) { return false; }
      }
      function saveStkBig(on) {
        try {
          const st = window.Y && window.Y.store;
          if (!st || !st.savePrefs) return;
          const p = st.prefs() || {};
          if (on) p.emojiBig = 1;
          else delete p.emojiBig;
          st.savePrefs(p);
        } catch (e) {}
      }
      function readStkAutoClose() {
        try {
          const st = window.Y && window.Y.store;
          const p = st && st.prefs ? (st.prefs() || {}) : {};
          return p.stkAutoClose !== false && p.stkAutoClose !== 0;
        } catch (e) { return true; }
      }
      function saveStkAutoClose(on) {
        try {
          const st = window.Y && window.Y.store;
          if (!st || !st.savePrefs) return;
          const p = st.prefs() || {};
          p.stkAutoClose = on ? 1 : 0;
          st.savePrefs(p);
        } catch (e) {}
      }
      function saveStkPosNow() {
        if (!stkLayer) return;
        const grid = stkLayer.querySelector('.wcstk-grid');
        const catBtn = stkLayer.querySelector('.wcstk-cat.on');
        const bookBtn = stkLayer.querySelector('.wcstk-book.on');
        const groupBtn = stkLayer.querySelector('.wcstk-gchip.on');
        const curBook = bookBtn && bookBtn.dataset.wstkBook === 'added' ? 'added' : 'preset';
        const curCat = catBtn ? catBtn.dataset.wstkCat : '';
        const curGroup = groupBtn ? groupBtn.dataset.wstkGroup : 'all';
        const curScroll = grid ? Math.max(0, Math.round(grid.scrollTop || 0)) : 0;
        if (curCat) stkPosCats[curBook + ':' + curCat] = { group: curGroup, scroll: curScroll };
        const state = {
          book: curBook,
          cat: curCat,
          group: curGroup,
          scroll: curScroll,
          cats: stkPosCats
        };
        try {
          const cur = readStkPos();
          if (cur && typeof cur === 'object') {
            Object.keys(cur).forEach(function (k) {
              if (k !== 'book' && k !== 'cat' && k !== 'group' && k !== 'scroll' && k !== 'cats' && state[k] == null) state[k] = cur[k];
            });
          }
          localStorage.setItem('yanio.stk.v1', JSON.stringify(state));
        } catch (e) {}
      }
      function scheduleStkPos() {
        if (stkPosTimer) clearTimeout(stkPosTimer);
        stkPosTimer = setTimeout(function () { stkPosTimer = 0; saveStkPosNow(); }, 160);
      }
      function openStk() {
        if (stkLayer) { closeStk(); return; }
        const w = document.querySelector('#watch');
        if (!w) return;
        const saved = readStkPos();
        stkPosCats = (saved.cats && typeof saved.cats === 'object' && !Array.isArray(saved.cats)) ? saved.cats : {};
        let book = saved.book === 'added' ? 'added' : 'preset';
        let catKey = String(saved.cat || '');
        let cat = null;
        for (let i = 0; i < STK_CATS.length; i++) {
          if (STK_CATS[i].key === catKey) { cat = STK_CATS[i]; break; }
        }
        const savedCat = cat;
        function firstNonEmpty() {
          for (let i = 0; i < STK_CATS.length; i++) {
            if (STK_CATS[i].key === 'emoji' && stkItemsOf(STK_CATS[i].path, book).length) return STK_CATS[i];
          }
          for (let i = 0; i < STK_CATS.length; i++) {
            if (stkItemsOf(STK_CATS[i].path, book).length) return STK_CATS[i];
          }
          return null;
        }
        if (cat && !stkItemsOf(cat.path, book).length) {
          const alt = firstNonEmpty();
          if (alt) cat = alt;
        }
        if (!cat) cat = firstNonEmpty() || savedCat || STK_CATS[1] || STK_CATS[0];
        let group = 'all';
        const posKey = book + ':' + cat.key;
        if (stkPosCats[posKey] && typeof stkPosCats[posKey] === 'object' && stkPosCats[posKey].group) {
          group = String(stkPosCats[posKey].group || 'all');
        } else if (!catKey || (savedCat && savedCat.key === cat.key && saved.group)) {
          group = String(saved.group || 'all');
        }
        let stkBig = readStkBig();
        let stkAutoClose = readStkAutoClose();
        const layer = document.createElement('div');
        layer.className = 'wcstk-layer';
        layer.innerHTML =
          '<div class="wcstk-back" data-wstk-close></div>' +
          '<section class="wcstk-sheet" role="dialog" aria-modal="true" aria-label="表情包">' +
            '<header class="wcstk-head">' +
              '<b>表情</b>' +
              '<div class="wcstk-books" role="tablist" aria-label="字卡来源">' +
                '<button type="button" class="wcstk-book" data-wstk-book="preset">系统预设字卡</button>' +
                '<button type="button" class="wcstk-book" data-wstk-book="added">自行添加字卡</button>' +
              '</div>' +
              '<button type="button" class="wcstk-x" data-wstk-close aria-label="关闭表情">×</button>' +
            '</header>' +
            '<nav class="wcstk-cats" aria-label="表情分类"></nav>' +
            '<div class="wcstk-groups" hidden></div>' +
            '<div class="wcstk-grid"></div>' +
            '<div class="wcstk-gpick" hidden>' +
              '<header class="wcstk-gpick-head"><b>选择分组</b><button type="button" class="wcstk-gpick-x" data-wstk-gpickclose aria-label="关闭分组选择">×</button></header>' +
              '<input type="search" class="wcstk-gpick-q" placeholder="搜索分组名…" autocomplete="off">' +
              '<div class="wcstk-gpick-list"></div>' +
            '</div>' +
            '<div class="wcstk-foot">' +
              '<button type="button" class="wcstk-mode" data-wstk-mode>发送后关闭</button>' +
              '<button type="button" class="wcstk-mode" data-wstk-big>小气泡</button>' +
              '<span>点一下直接发送 · 和聊天共用字卡库</span>' +
            '</div>' +
          '</section>';
        w.appendChild(layer);
        stkLayer = layer;

        function stkGroupsOf(items) {
          const groups = [], map = {};
          items.forEach(function (it) {
            if (!map[it.group]) { map[it.group] = []; groups.push(it.group); }
            map[it.group].push(it);
          });
          return { names: groups, map: map };
        }
        function paintMode() {
          const b = stkLayer && stkLayer.querySelector('[data-wstk-mode]');
          if (!b) return;
          b.textContent = stkAutoClose ? '发送后关闭' : '发送后保持';
          b.classList.toggle('on', stkAutoClose);
          b.setAttribute('aria-pressed', stkAutoClose ? 'true' : 'false');
        }
        function paintBig() {
          const b = stkLayer && stkLayer.querySelector('[data-wstk-big]');
          if (!b) return;
          b.textContent = stkBig ? '大表情' : '小气泡';
          b.classList.toggle('on', stkBig);
          b.setAttribute('aria-pressed', stkBig ? 'true' : 'false');
        }
        function restorePosScroll() {
          const pos = stkPosCats[book + ':' + cat.key];
          const y = pos ? Number(pos.scroll) || 0 : 0;
          const g = stkLayer && stkLayer.querySelector('.wcstk-grid');
          if (!g || !(y > 0)) return;
          requestAnimationFrame(function () { if (g && g.isConnected) g.scrollTop = y; });
        }
        function paintGpick(q) {
          const list = stkLayer && stkLayer.querySelector('.wcstk-gpick-list');
          if (!list) return;
          const items = stkItemsOf(cat.path, book);
          const gm = stkGroupsOf(items);
          const norm = String(q || '').trim().toLowerCase();
          const rows = [{ name: 'all', label: '全部', count: items.length }].concat(gm.names.map(function (g) {
            return { name: g, label: g, count: gm.map[g].length };
          })).filter(function (x) {
            return !norm || String(x.label).toLowerCase().indexOf(norm) >= 0;
          });
          if (!rows.length) { list.innerHTML = '<div class="wcstk-gempty">没有匹配的分组</div>'; return; }
          list.innerHTML = rows.map(function (x) {
            return '<button type="button" class="wcstk-grow' + (group === x.name ? ' on' : '') +
              '" data-wstk-gset="' + esc(x.name) + '"><span>' + esc(x.label) + '</span><em>' + x.count + ' 张</em></button>';
          }).join('');
        }
        function closeGpick() {
          const g = stkLayer && stkLayer.querySelector('.wcstk-gpick');
          if (g) g.hidden = true;
        }
        function saveCatPos() {
          const grid = stkLayer && stkLayer.querySelector('.wcstk-grid');
          stkPosCats[book + ':' + cat.key] = {
            group: group,
            scroll: grid ? Math.max(0, Math.round(grid.scrollTop || 0)) : 0
          };
        }
        function paint() {
          if (!stkLayer) return;
          const items = stkItemsOf(cat.path, book);
          const gm = stkGroupsOf(items);
          const groups = gm.names;
          if (group !== 'all' && !gm.map[group]) group = 'all';
          if (group !== 'all' && !(gm.map[group] && gm.map[group].length)) group = 'all';
          const catsEl = stkLayer.querySelector('.wcstk-cats');
          if (catsEl) {
            catsEl.innerHTML = STK_CATS.map(function (c) {
              const n = stkItemsOf(c.path, book).length;
              return '<button type="button" class="wcstk-cat' + (c.key === cat.key ? ' on' : '') +
                '" data-wstk-cat="' + esc(c.key) + '">' + esc(c.name) + '<i>' + n + '</i></button>';
            }).join('');
          }
          const booksEl = stkLayer.querySelector('.wcstk-books');
          if (booksEl) {
            Array.prototype.forEach.call(booksEl.querySelectorAll('[data-wstk-book]'), function (b) {
              const on = b.dataset.wstkBook === book;
              b.classList.toggle('on', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
          }
          const groupsEl = stkLayer.querySelector('.wcstk-groups');
          if (groupsEl) {
            if (groups.length > 1) {
              groupsEl.hidden = false;
              let ghtml = '<button type="button" class="wcstk-gchip' + (group === 'all' ? ' on' : '') +
                '" data-wstk-group="all">全部 · ' + items.length + '</button>';
              if (groups.length > 8) {
                if (group !== 'all') {
                  ghtml += '<button type="button" class="wcstk-gchip on" data-wstk-group="' + esc(group) + '">' +
                    esc(group) + ' · ' + gm.map[group].length + '</button>';
                }
                ghtml += '<button type="button" class="wcstk-gchip wcstk-gmore" data-wstk-gpickopen="1">选分组 · ' + groups.length + '</button>';
              } else {
                ghtml += groups.map(function (g) {
                  return '<button type="button" class="wcstk-gchip' + (group === g ? ' on' : '') +
                    '" data-wstk-group="' + esc(g) + '">' + esc(g) + ' · ' + gm.map[g].length + '</button>';
                }).join('');
              }
              groupsEl.innerHTML = ghtml;
            } else {
              groupsEl.hidden = true;
              groupsEl.innerHTML = '';
            }
          }
          const gridEl = stkLayer.querySelector('.wcstk-grid');
          if (!gridEl) return;
          stkFlat = [];
          if (!items.length) {
            const empty = cat.key === 'sticker'
              ? '还没有表情包 · 去字卡库「表情包」上传图片'
              : cat.key === 'image'
                ? '还没有图片 · 去字卡库「图片」加字卡'
                : cat.key === 'kao'
                  ? '还没有颜文字 · 去字卡库「颜文字」加一张'
                  : '还没有 emoji · 去字卡库「emoji」加一个';
            gridEl.innerHTML = '<div class="wcstk-empty">' + esc(empty) + '</div>';
            return;
          }
          const shown = group === 'all' ? items : (gm.map[group] || []);
          let html = '';
          let lastGroup = '';
          shown.forEach(function (it) {
            if (group === 'all' && groups.length > 1 && it.group !== lastGroup) {
              lastGroup = it.group;
              html += '<div class="wcstk-gtitle"><b>' + esc(it.group) + '</b></div>';
            }
            const idx = stkFlat.length;
            stkFlat.push(Object.assign({ catKind: cat.kind }, it));
            let inner = '';
            if (it.src) {
              const fast = watchMediaSrc(it.src);
              inner = '<img' + (fast ? ' src="' + esc(fast) + '"' : ' data-wref="' + esc(it.src) + '"') +
                ' alt="" loading="lazy" decoding="async">';
            } else {
              const txt = String(it.text || '');
              let cls = '';
              if (cat.kind === 'text') cls = ' kao';
              else if (txt.length > 2 && !/\p{Extended_Pictographic}/u.test(txt)) cls = ' small';
              inner = '<span class="wcstk-txt' + cls + '">' + esc(txt) + '</span>';
            }
            html += '<button type="button" class="wcstk-item" data-wstk-i="' + idx + '" aria-label="发送表情">' + inner + '</button>';
          });
          gridEl.innerHTML = html;
          hydrateWatchImgs(gridEl);
          gridEl.scrollTop = 0;
        }

        layer.addEventListener('scroll', function (e) {
          if (e.target && e.target.classList && e.target.classList.contains('wcstk-grid')) {
            saveCatPos();
            scheduleStkPos();
          }
        }, true);
        layer.addEventListener('click', function (e) {
          if (e.target.closest('[data-wstk-close]')) { closeStk(); return; }
          if (e.target.closest('[data-wstk-gpickclose]')) { closeGpick(); return; }
          if (e.target.closest('[data-wstk-gpickopen]')) {
            const g = stkLayer.querySelector('.wcstk-gpick');
            if (g) {
              g.hidden = false;
              const q = g.querySelector('.wcstk-gpick-q');
              if (q) q.value = '';
              paintGpick('');
            }
            return;
          }
          const gset = e.target.closest('[data-wstk-gset]');
          if (gset) {
            group = gset.dataset.wstkGset || 'all';
            closeGpick();
            paint();
            saveCatPos();
            scheduleStkPos();
            return;
          }
          if (e.target.closest('[data-wstk-mode]')) {
            stkAutoClose = !stkAutoClose;
            saveStkAutoClose(stkAutoClose);
            paintMode();
            return;
          }
          if (e.target.closest('[data-wstk-big]')) {
            stkBig = !stkBig;
            saveStkBig(stkBig);
            paintBig();
            return;
          }
          const bk = e.target.closest('[data-wstk-book]');
          if (bk) {
            const next = bk.dataset.wstkBook === 'added' ? 'added' : 'preset';
            if (next !== book) {
              saveCatPos();
              book = next;
              group = 'all';
              const alt = firstNonEmpty();
              if (alt) cat = alt;
              const pk = book + ':' + cat.key;
              if (stkPosCats[pk] && stkPosCats[pk].group) group = String(stkPosCats[pk].group || 'all');
              paint();
              restorePosScroll();
              scheduleStkPos();
            }
            return;
          }
          const cb = e.target.closest('[data-wstk-cat]');
          if (cb) {
            const key = cb.dataset.wstkCat;
            const next = STK_CATS.filter(function (c) { return c.key === key; })[0];
            if (next && next !== cat) {
              saveCatPos();
              cat = next;
              group = 'all';
              const pk = book + ':' + cat.key;
              if (stkPosCats[pk] && stkPosCats[pk].group) group = String(stkPosCats[pk].group || 'all');
              paint();
              restorePosScroll();
              scheduleStkPos();
            }
            return;
          }
          const gb = e.target.closest('[data-wstk-group]');
          if (gb) {
            group = gb.dataset.wstkGroup || 'all';
            paint();
            saveCatPos();
            scheduleStkPos();
            return;
          }
          const itemBtn = e.target.closest('[data-wstk-i]');
          if (itemBtn) {
            const it = stkFlat[Number(itemBtn.dataset.wstkI)];
            if (it) sendStkItem(it);
          }
        });
        layer.addEventListener('input', function (e) {
          if (e.target && e.target.classList && e.target.classList.contains('wcstk-gpick-q')) {
            paintGpick(e.target.value);
          }
        });
        paintMode();
        paintBig();
        paint();
        restorePosScroll();
        requestAnimationFrame(function () { if (stkLayer) stkLayer.classList.add('show'); });
      }
      function sendStkItem(it) {
        if (!it) return;
        if (it.src) {
          const isSticker = it.catKind === 'sticker' || it.kind === 'sticker';
          lastMineText = '表情';
          pushMsg('me', { kind: 'image', img: it.src, text: it.text || '表情包', sticker: isSticker ? 1 : 0 });
        } else {
          const txt = String(it.text || '').trim();
          if (!txt) return;
          const isEmoji = it.catKind === 'emoji' || it.catKind === 'sticker' || it.kind === 'emoji' || it.kind === 'sticker';
          let big = readStkBig();
          lastMineText = isEmoji ? '表情' : txt;
          if (isEmoji) pushMsg('me', big ? { kind: 'emoji', text: txt, big: 1 } : { kind: 'emoji', text: txt });
          else pushMsg('me', { kind: 'text', text: txt });
        }
        if (!readStkAutoClose()) {
          saveCatPos();
          scheduleStkPos();
        } else {
          closeStk();
        }
        scheduleTaReply(lastMineText);
      }
      function sendPoke(action, fmt, tpl) {
        const f = fmt || 'std';
        const item = { kind: 'poke', text: String(action || '').trim(), pokeFmt: f };
        if (f === 'tpl' && tpl) item.pokeTpl = String(tpl).slice(0, 120);
        lastMineText = item.text || '拍了拍你';
        pushMsg('me', item);
        scheduleTaReply(lastMineText);
      }

      function ambient() {
        if (!document.querySelector('#dm-layer')) { watchStop(); return; }
        if (!document.hidden) spawnDm(watchPickDm());
        watchLater(ambient, 7500 + Math.random() * 6000);
      }

      function paintDmToggle() {
        const b = document.querySelector('#dm-toggle');
        if (!b) return;
        b.classList.toggle('on', dmOn);
        b.textContent = dmOn ? '弹幕' : '弹幕关';
        if (!dmOn) {
          const l = document.querySelector('#dm-layer');
          if (l) l.innerHTML = '';
        }
      }
      function paintScopeBtn() {
        if (!scopeBtn) return;
        scopeBtn.textContent = scope === 'all' ? '全部' : '本次';
        scopeBtn.classList.toggle('all', scope === 'all');
        scopeBtn.title = scope === 'all'
          ? '当前显示全部聊天记录，点击只看本次一起看'
          : '当前只看本次一起看，点击显示全部聊天记录';
      }

      listEl.addEventListener('click', function (e) {
        const more = e.target.closest('[data-wc-more]');
        if (more) { wcLimit += 30; renderMsgs(true); return; }
        const ln = e.target.closest('[data-wlink]');
        if (ln) {
          const u = ln.dataset.wlink || '';
          if (u && /^https?:\/\//i.test(u)) {
            if (H.openUrl) H.openUrl(u);
            else window.open(u, '_blank', 'noopener');
          }
          return;
        }
        const vb = e.target.closest('[data-waudio]');
        if (vb) playWatchAudio(vb, vb.dataset.waudio || '');
      });
      if (scopeBtn) scopeBtn.addEventListener('click', function () {
        scope = scope === 'all' ? 'session' : 'all';
        wcLimit = 30;
        saveUi();
        paintScopeBtn();
        renderMsgs();
      });
      document.querySelector('#dm-toggle').addEventListener('click', function () {
        dmOn = !dmOn;
        saveUi();
        paintDmToggle();
      });
      paintDmToggle();
      paintScopeBtn();
      renderMsgs();
      $('#b-back', out).addEventListener('click', function () { watchStop(); paintBili(info, idObj); });
      $('#b-share', out).addEventListener('click', function () { shareSheet(current); });
      $('#wc-stk', out).addEventListener('click', function (e) { e.preventDefault(); openStk(); });
      $('#wc-poke', out).addEventListener('click', function (e) {
        e.preventDefault();
        closeStk();
        if (!H.openPoke) { if (H.toast) H.toast('拍一拍还没准备好'); return; }
        const n = watchChatNames();
        H.openPoke({
          skin: 'sms',
          me: n.me,
          peer: n.peer,
          send: function (action, fmt, tpl) { sendPoke(action, fmt, tpl); }
        });
        /* 原生全屏只显示 #watch 内部，把拍一拍浮层挪进全屏元素里才看得见 */
        const fse = document.fullscreenElement;
        if (fse) {
          const pk = document.querySelector('.desk-poke-sheet');
          if (pk && pk.parentNode !== fse) fse.appendChild(pk);
        }
      });
      const onWatchKey = function (e) {
        if (e.key === 'Escape' && stkLayer) {
          const gp = stkLayer.querySelector('.wcstk-gpick');
          if (gp && !gp.hidden) { gp.hidden = true; e.preventDefault(); return; }
          e.preventDefault();
          closeStk();
        }
      };
      document.addEventListener('keydown', onWatchKey);
      watchStops.push(function () {
        document.removeEventListener('keydown', onWatchKey);
        watchEpoch++;
        stopWatchAudio();
        showTyping(false);
        closeStk();
      });
      function setWatchFs(on) {
        const w = document.querySelector('#watch');
        if (!w) return;
        w.classList.toggle('fs', on);
        w.classList.toggle('landscape', on);
        const btn = document.querySelector('#watch-fs');
        if (btn) btn.textContent = on ? '退出' : '全屏';
        const panel = document.querySelector('#panel');
        if (panel) panel.classList.toggle('watch-fs', on);
        const ob = document.querySelector('#watch-orient');
        if (ob) ob.textContent = on ? '竖屏' : '横屏';
        if (!on) w.classList.remove('chat-open');
      }
      function unlockOrient() {
        try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      }
      function onFsChange() {
        const w = document.querySelector('#watch');
        if (w && w.classList.contains('fs') && !document.fullscreenElement) {
          setWatchFs(false);
          unlockOrient();
        }
      }
      document.addEventListener('fullscreenchange', onFsChange);
      watchStops.push(function () { document.removeEventListener('fullscreenchange', onFsChange); });

      document.querySelector('#watch-fs').addEventListener('click', function () {
        const w = document.querySelector('#watch');
        const on = !w.classList.contains('fs');
        setWatchFs(on);
        if (on) {
          try { if (w.requestFullscreen) w.requestFullscreen().catch(function () {}); } catch (e) {}
          setTimeout(function () {
            try {
              if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
            } catch (e) {}
          }, 150);
          /* 原生全屏被拒时退回到 body，保证铺满窗口；成功则不动，免得视频重载 */
          setTimeout(function () {
            const w2 = document.querySelector('#watch');
            if (!w2 || !w2.classList.contains('fs')) return;
            if (!document.fullscreenElement && w2.parentNode !== document.body) {
              document.body.appendChild(w2);
              w2.dataset.bodyMounted = '1';
            }
          }, 400);
          H.toast('全屏了 · 自动播放中');
          setTimeout(function () { renderMsgs(); }, 60);
        } else {
          if (document.fullscreenElement) {
            try { document.exitFullscreen().catch(function () {}); } catch (e) {}
          }
          const w2 = document.querySelector('#watch');
          if (w2 && w2.dataset.bodyMounted) {
            delete w2.dataset.bodyMounted;
            out.appendChild(w2);
          }
          unlockOrient();
        }
      });
      document.querySelector('#watch-orient').addEventListener('click', function () {
        const w = document.querySelector('#watch');
        const on = w.classList.toggle('landscape');
        this.textContent = on ? '竖屏' : '横屏';
      });
      document.querySelector('#watch-reload').addEventListener('click', function () {
        const f = document.querySelector('#watch-frame');
        if (f) f.src = src + '&autoplay=1&_=' + Date.now();
      });
      document.querySelector('#watch-chat-btn').addEventListener('click', function () {
        document.querySelector('#watch').classList.toggle('chat-open');
        setTimeout(function () { renderMsgs(); }, 60);
      });
      $('#wc-send', out).addEventListener('click', send);
      $('#wc-text', out).addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); send(); }
      });

      /* 样式卡还没回来就点了「一起看」：补一次标题 */
      if (!info) {
        biliFetch(idObj, function (got) {
          if (!got || !document.querySelector('.watch-head')) return;
          const t = got.title || title;
          current.title = t;
          current.q = t;
          title = t;
          saveUi();
          const h = document.querySelector('.web-host');
          if (h) h.textContent = t;
          const b = document.querySelector('.watch-head b');
          if (b) b.textContent = t;
        });
      }

      if (!REDUCED) watchLater(ambient, 2600);
      const wd = setInterval(function () {
        if (!document.querySelector('#dm-layer') || (H.panel && H.panel.hidden)) { clearInterval(wd); watchStop(); }
      }, 1200);
      watchStops.push(function () { clearInterval(wd); });
    }

    function page(st) {
      watchStop();
      showHero(false);
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host" title="' + esc(st.url) + '">' + esc(hostOf(st.url)) + '</span>' +
          '<div class="web-tools">' +
            '<button class="web-icon" id="b-reload" type="button" aria-label="重新载入" title="重新载入">' + icon('reload') + '</button>' +
            '<a class="web-icon" href="' + esc(st.url) + '" target="_blank" rel="noopener noreferrer" aria-label="在新标签打开" title="新标签">' + icon('open') + '</a>' +
            '<button class="web-share" id="b-share" type="button" aria-label="把这条发给 TA">' + icon('share') + '<span>发给 TA</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="web-stage">' +
          '<div class="web-screen">' +
            '<div class="web-load" id="b-load"><i class="web-spin"></i><b>正在打开网页…</b></div>' +
            /* 不给 allow-downloads：不少分享页（如 xhslink.com）在移动端会直接拉 APK，沙箱里下载会被浏览器拦掉，只留页面本身 */
            '<iframe class="web-frame" id="b-frame" src="' + esc(st.url) + '" title="' + esc(st.q) + '" loading="eager" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-presentation"></iframe>' +
            '<button class="web-float-close" id="b-float-close" type="button" aria-label="关闭网页" title="关闭网页，回到搜索记录">×</button>' +
          '</div>' +
          '<p class="web-note">' + esc(st.note || '结果直接开在站内 · 个别网站不允许被嵌进来，打不开时点右上角「新标签」') + '</p>' +
        '</div>';

      const frame = $('#b-frame', out), load = $('#b-load', out);
      let hidden = false;
      function loaded() { if (hidden) return; hidden = true; load.classList.add('gone'); }
      frame.addEventListener('load', () => setTimeout(loaded, 200));
      setTimeout(loaded, 9000);

      $('#b-back', out).addEventListener('click', history);
      $('#b-reload', out).addEventListener('click', () => {
        hidden = false;
        load.classList.remove('gone');
        frame.src = st.url;
      });
      $('#b-share', out).addEventListener('click', () => shareSheet(st));
      const floatClose = $('#b-float-close', out);
      if (floatClose) floatClose.addEventListener('click', history);
    }

    $('#b-go', el).addEventListener('click', () => search());
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    if (pendingUrl) {
      const u = pendingUrl;
      pendingUrl = '';
      q.value = u;
      search(u);
    } else {
      history();
    }
  }

  /* 站内别处要「打开这个网址」时走这里（链接卡是第一个用户） */
  H.openUrl = function (url) {
    const u = String(url || '').trim();
    if (!/^https?:\/\//i.test(u)) return;
    pendingUrl = u;
    H.openApp('browser');
  };

  H.register('browser', { title: '浏览器', build: buildBrowser });
})();
