/* yanio · 桌面：设置
   个人资料 + 回复设置（参考序字卡，参数存在 yanio.reply.v1） */
(function () {
  const H = window.Home;
  const esc = H.esc;
  const Y = window.Y;

  let settingsTab = 'reply';
  function R() { return Y.reply.load(); }
  function M() { return Y.momentsConfig.load(); }
  function get(o, path) {
    return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o);
  }
  function set(o, path, v) {
    const keys = path.split('.');
    let cur = o;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = v;
  }

  function sw(path, on, small) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') + (small ? ' small' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-rp-switch="' + path + '"><i></i></button>';
  }
  function num(path, val, min, max) {
    return '<input class="rp-input" type="number" inputmode="numeric" min="' + min + '" max="' + max +
      '" value="' + val + '" data-rp-num="' + path + '">';
  }
  function tile(label, ctrl) {
    return '<div class="rp-tile"><span class="rp-tile-k">' + label + '</span>' +
      '<div class="rp-num">' + ctrl + '</div></div>';
  }
  function card(id, title, sum, on, inner) {
    return '<div class="rp-card" data-rp-row="' + id + '">' +
      '<div class="rp-top">' +
        '<span class="rp-name">' + title + '</span>' +
        (sum ? '<span class="rp-badge" data-rp-sum="' + id + '">' + sum + '</span>' : '') +
        (on == null ? '' : sw(id + '.on', on)) +
      '</div>' +
      (inner ? '<div class="rp-fields">' + inner + '</div>' : '') +
    '</div>';
  }
  function group(key, no, title, inner) {
    return '<div class="rp-group" data-rp-group="' + key + '">' +
      '<h4 class="rp-gt"><span>' + no + '</span>' + title + '</h4>' + inner + '</div>';
  }
  function line(label, hint, ctrl, col) {
    return '<div class="rp-line' + (col ? ' col' : '') + '"><span class="rp-k">' + label +
      (hint ? '<small>' + hint + '</small>' : '') + '</span>' + ctrl + '</div>';
  }

  function summaries(o) {
    return {
      pace: o.pace.min + '~' + o.pace.max + ' 秒 · 最多 ' + o.pace.bubbles + ' 条',
      name: o.name.on ? (o.name.mode === 'fast' ? '开 · 立即回一条' : '开 · 按回复节奏') : '关 · 名字不可点',
      rn: o.rn.on ? (o.rn.pct + '%' + (o.rn.tipOn ? ' · 换说明语 ' + o.rn.tipPct + '%' : ' · 固定一句')) : '关',
      multi: o.multi.on ? (o.multi.pct + '% · ' + o.multi.min + '~' + o.multi.max + ' 张 · ' + (o.multi.rand ? '随机标点' : '固定空格')) : '关',
      poke: o.poke.on ? o.poke.pct + '%' : '关',
      media: o.media.on ? ('表情包 ' + o.media.sticker + ' · 图 ' + o.media.image + ' · 语音 ' + o.media.voice + ' · emoji ' + o.media.emoji) : '关',
      kao: o.kao.on ? o.kao.pct + '%' : '关',
      quote: o.quote.on ? ('你的 ' + o.quote.pct + '% · 自己 ' + o.quote.selfPct + '%') : '关',
      recall: o.recall.on ? (o.recall.pct + '% · 补发 ' + o.recall.refixPct + '%') : '关'
    };
  }

  /* ---------------- 联系人：主动消息 / 监视转发 ---------------- */
  function rsw(key, on, small) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') + (small ? ' small' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-relay-switch="' + key + '"><i></i></button>';
  }
  function rnum(key, val, min, max) {
    return '<input class="rp-input" type="number" inputmode="numeric" min="' + min + '" max="' + max +
      '" value="' + val + '" data-relay-num="' + key + '">';
  }
  function relaySum(o) {
    const p = o.proactive, f = o.fwd;
    return {
      proactive: p.on ? (p.pct + '% · 闲置 ' + p.idle + ' 小时 · ' + p.min + '~' + p.max + ' 秒') : '关',
      fwd: f.on ? (f.pct + '% · ' + (((f.chat ? '聊天 ' : '') + (f.sms ? '短信/私信' : '')).trim() || '没有来源') + ' · 冷却 ' + f.cool + ' 分') : '关'
    };
  }
  function relayHtml() {
    if (!H.relay) return '';
    const o = H.relay.load();
    const p = o.proactive, f = o.fwd, s = relaySum(o);
    return group('g-relay', '05', '参数',
      '<div class="rp-card" data-relay-card="proactive">' +
        '<div class="rp-top">' +
          '<span class="rp-name">主动找我</span>' +
          '<span class="rp-badge" data-relay-sum="proactive">' + s.proactive + '</span>' +
          rsw('proactive.on', p.on) +
        '</div>' +
        '<div class="rp-fields">' +
          '<div class="rp-grid">' +
            tile('概率', rnum('proactive.pct', p.pct, 0, 100) + '<em>%</em>') +
            tile('闲置', rnum('proactive.idle', p.idle, 1, 48) + '<em>小时</em>') +
          '</div>' +
          '<div class="rp-grid">' +
            tile('最早等', rnum('proactive.min', p.min, 5, 300) + '<em>秒</em>') +
            tile('最晚等', rnum('proactive.max', p.max, 5, 300) + '<em>秒</em>') +
          '</div>' +
          '<p class="rp-hint">超过闲置时间没动静时，TA 有概率主动发一条；动态私信右上角的小星星可以立刻戳一条。</p>' +
        '</div>' +
      '</div>' +
      '<div class="rp-card" data-relay-card="fwd">' +
        '<div class="rp-top">' +
          '<span class="rp-name">跨页转发</span>' +
          '<span class="rp-badge" data-relay-sum="fwd">' + s.fwd + '</span>' +
          rsw('fwd.on', f.on) +
        '</div>' +
        '<div class="rp-fields">' +
          '<div class="rp-grid">' +
            tile('概率', rnum('fwd.pct', f.pct, 0, 100) + '<em>%</em>') +
            tile('冷却', rnum('fwd.cool', f.cool, 1, 720) + '<em>分钟</em>') +
          '</div>' +
          line('监视聊天', '你说的话转到短信 / 私信', rsw('fwd.chat', f.chat, true)) +
          line('监视短信 / 私信', '你在两边说的话转到聊天', rsw('fwd.sms', f.sms, true)) +
          '<p class="rp-hint">长按消息可以手动转发，不受概率和冷却影响。</p>' +
        '</div>' +
      '</div>' +
      '<button class="rp-reset" type="button" id="relay-reset">恢复联系人设置默认值</button>'
    );
  }

  function relayPageHtml() {
    return '<div class="rp-sec">' +
      '<div class="rp-hero">' +
        '<span class="rp-hero-k">WATCH</span>' +
        '<h3 class="rp-hero-t">TA 的监视</h3>' +
        '<p class="rp-hero-p">主动消息和跨页转发。概率、闲置、等待、冷却都在这里；保存立即生效。</p>' +
      '</div>' +
      relayHtml() +
    '</div>';
  }

  function syncRelay(el) {
    if (!H.relay) return;
    const o = H.relay.load();
    const s = relaySum(o);
    el.querySelectorAll('[data-relay-sum]').forEach(function (node) {
      const txt = s[node.dataset.relaySum];
      if (txt != null) node.textContent = txt;
    });
    el.querySelectorAll('[data-relay-switch]').forEach(function (btn) {
      const on = !!get(o, btn.dataset.relaySwitch);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.querySelectorAll('[data-relay-num]').forEach(function (input) {
      if (document.activeElement === input) return;
      const v = get(o, input.dataset.relayNum);
      if (v != null && String(input.value) !== String(v)) input.value = v;
    });
    el.querySelectorAll('[data-relay-card]').forEach(function (card) {
      const g = o[card.dataset.relayCard];
      card.classList.toggle('off', !(g && g.on));
    });
  }

  function bindRelay(el) {
    if (!H.relay) return;
    el.addEventListener('click', function (e) {
      const sw = e.target.closest('[data-relay-switch]');
      if (sw) {
        e.preventDefault();
        const o = H.relay.load();
        const path = sw.dataset.relaySwitch;
        set(o, path, !get(o, path));
        H.relay.save(o);
        syncRelay(el);
        return;
      }
      if (e.target.closest('#relay-reset')) {
        if (!confirm('把主动消息和转发设置恢复默认值？不会动聊天和短信记录。')) return;
        H.relay.reset();
        syncRelay(el);
        H.toast('联系人设置已恢复默认');
      }
    });
    el.addEventListener('input', function (e) {
      const input = e.target.closest('[data-relay-num]');
      if (!input) return;
      const o = H.relay.load();
      set(o, input.dataset.relayNum, input.value);
      H.relay.save(o);
      syncRelay(el);
    });
    el.addEventListener('change', function (e) {
      const input = e.target.closest('[data-relay-num]');
      if (!input) return;
      const o = H.relay.load();
      set(o, input.dataset.relayNum, input.value);
      const out = H.relay.save(o);
      syncRelay(el);
      const v = get(out, input.dataset.relayNum);
      input.value = v;
    });
  }

  /* ---------------- 头像和昵称库 ----------------
     聊天 / 动态 / 短信共用这一份身份：
     - 昵称与头像存 yanio.chat.style.v1（聊天设置同一个键）；
     - 昵称同时写回 yanio.chat.v1 的 profile，旧聊天页与手机读得到；
     - 通讯录昵称单独存 st.smsName，留空就跟随联系人昵称。 */
  const STYLE_KEY = 'yanio.chat.style.v1';
  const CHAT_KEY = 'yanio.chat.v1';
  const LIB_MAX = 12;
  const NICK_MAX = 12;
  /* 只认本机压缩出来的 base64 位图 / SVG：拼进 style 属性时不会带引号或括号 */
  const IMG_RE = /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i;
  /* 自动换形象：到点先掷概率，中了才从库里挑一张 / 一个。
     默认 TA 开着（库里至少两张 / 两个才会真的换），我自己默认关。 */
  const SWAP_DEFAULT = {
    peer: { on: true, pct: 30, min: 240, max: 720, avatar: true, nick: true, next: 0 },
    me: { on: false, pct: 30, min: 240, max: 720, avatar: true, nick: true, next: 0 }
  };
  function intVal(v, def, min, max) {
    const n = Number(v);
    if (!isFinite(n)) return def;
    return Math.max(min, Math.min(max, Math.round(n)));
  }
  function rndInt(a, b) {
    a = Math.max(1, Number(a) || 1);
    b = Math.max(a, Number(b) || a);
    return a + Math.floor(Math.random() * (b - a + 1));
  }

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function styleDoc() {
    const o = readJSON(STYLE_KEY);
    return o && typeof o === 'object' ? o : {};
  }
  function chatDoc() {
    const d = readJSON(CHAT_KEY);
    return d && Array.isArray(d.messages) ? d : null;
  }
  function initial(name, fallback) {
    const s = String(name || '').trim();
    if (!s) return fallback;
    const ch = Array.from(s)[0];
    return /[a-z]/i.test(ch) ? ch.toUpperCase() : ch;
  }
  function identName(which) {
    const st = styleDoc(), d = chatDoc(), p = (d && d.profile) || {};
    if (which === 'me') return String(p.me || st.me || '用户').trim() || '用户';
    if (which === 'sms') {
      return String(st.smsName || '').trim() || String(p.name || st.peer || '联系人').trim() || '联系人';
    }
    return String(p.name || st.peer || '联系人').trim() || '联系人';
  }
  function identAvatar(which) {
    const st = styleDoc();
    const v = which === 'me' ? st.meAvatar : st.peerAvatar;
    return typeof v === 'string' && IMG_RE.test(v) ? v : '';
  }
  /* 头像库条目：新格式 {src, who:'me'|'peer'|'both'}；
     早先版本存的是字符串，读的时候统一补成 both。 */
  function libEntries(st) {
    const raw = st && st.avaLib;
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.forEach(function (x) {
      let src = '', who = 'both';
      if (typeof x === 'string') src = x;
      else if (x && typeof x === 'object') {
        src = x.src;
        who = x.who === 'me' || x.who === 'peer' ? x.who : 'both';
      }
      if (typeof src !== 'string' || src.length >= 420000 || !IMG_RE.test(src)) return;
      if (!out.some(function (e) { return e.src === src; })) out.push({ src: src, who: who });
    });
    return out.slice(0, LIB_MAX);
  }
  /* 昵称库：改过 / 用过的名字会自动收进来，最多 12 个 */
  function nickList(st, which) {
    const raw = st && st.nickLib && st.nickLib[which];
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.forEach(function (x) {
      const s = String(x || '').trim().slice(0, 12);
      if (s && out.indexOf(s) < 0) out.push(s);
    });
    return out.slice(0, NICK_MAX);
  }
  function nickChips(st, which) {
    const list = nickList(st, which);
    const cur = identName(which);
    const all = list.slice();
    if (cur && all.indexOf(cur) < 0) all.unshift(cur);
    if (all.length <= 1) {
      return '<p class="id-note">改一次昵称后会自动收进昵称库；存下两个就能随机换。</p>';
    }
    return all.map(function (name) {
      const on = name === cur;
      const inLib = list.indexOf(name) >= 0;
      return '<span class="id-chip' + (on ? ' on' : '') + '">' +
        '<button type="button" data-id-nick-set="' + which + '" data-id-nick-name="' + esc(name) + '">' + esc(name) + '</button>' +
        (inLib ? '<button type="button" class="x" data-id-nick-del="' + which + '" data-id-nick-name="' + esc(name) + '" aria-label="删除昵称">×</button>' : '') +
      '</span>';
    }).join('');
  }
  function pickAvatar(st, which) {
    const cur = which === 'me' ? st.meAvatar : st.peerAvatar;
    const pool = libEntries(st).filter(function (e) {
      return (e.who === which || e.who === 'both') && e.src !== cur;
    });
    if (!pool.length) return '';
    return pool[Math.floor(Math.random() * pool.length)].src;
  }
  function pickNick(st, which) {
    const cur = identName(which);
    const pool = nickList(st, which).filter(function (n) { return n !== cur; });
    if (!pool.length) return '';
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function swapState(st) {
    const raw = st && st.swap && typeof st.swap === 'object' ? st.swap : {};
    const out = {};
    ['peer', 'me'].forEach(function (w) {
      const d = SWAP_DEFAULT[w];
      const o = raw[w] && typeof raw[w] === 'object' ? raw[w] : {};
      out[w] = {
        on: o.on != null ? !!o.on : d.on,
        pct: intVal(o.pct, d.pct, 0, 100),
        min: intVal(o.min, d.min, 1, 10080),
        max: intVal(o.max, d.max, 1, 10080),
        avatar: o.avatar != null ? !!o.avatar : d.avatar,
        nick: o.nick != null ? !!o.nick : d.nick,
        next: Number(o.next) > 0 ? Number(o.next) : 0
      };
      if (out[w].max < out[w].min) out[w].max = out[w].min;
    });
    return out;
  }
  function putSwap(st, owner, cfg) {
    if (!st.swap || typeof st.swap !== 'object') st.swap = {};
    st.swap[owner] = cfg;
  }
  function swapSum(c) {
    if (!c.on) return '关';
    const what = (c.avatar ? '头像' : '') + (c.avatar && c.nick ? ' + ' : '') + (c.nick ? '昵称' : '');
    /* 「头像 + 昵称」用不换行空格整段带走，窄屏折行时不会把「昵称」单独甩到下一行 */
    return c.pct + '% · ' + c.min + '~' + c.max + ' 分钟 · ' + (what || '未选内容').replace(/ \+ /g, '\u00A0+\u00A0');
  }
  function setSwapOn(owner) {
    const st = styleDoc();
    const sw = swapState(st);
    const c = sw[owner];
    c.on = !c.on;
    c.next = c.on ? Date.now() + rndInt(c.min, c.max) * 60000 : 0;
    putSwap(st, owner, c);
    writeJSON(STYLE_KEY, st);
  }
  function setSwapFlag(path) {
    const parts = path.split('.');
    const owner = parts[0], flag = parts[1];
    if (!SWAP_DEFAULT[owner] || (flag !== 'avatar' && flag !== 'nick')) return null;
    const st = styleDoc();
    const sw = swapState(st);
    const c = sw[owner];
    c[flag] = !c[flag];
    putSwap(st, owner, c);
    writeJSON(STYLE_KEY, st);
    return c;
  }
  function setSwapNum(path, raw) {
    const parts = path.split('.');
    const owner = parts[0], key = parts[1];
    if (!SWAP_DEFAULT[owner] || ['pct', 'min', 'max'].indexOf(key) < 0) return null;
    const st = styleDoc();
    const sw = swapState(st);
    const c = sw[owner];
    c[key] = intVal(raw, c[key], key === 'pct' ? 0 : 1, key === 'pct' ? 100 : 10080);
    if (c.max < c.min) { if (key === 'min') c.max = c.min; else c.min = c.max; }
    putSwap(st, owner, c);
    writeJSON(STYLE_KEY, st);
    return c;
  }

  /* 到点：先掷概率；中了才从各自的库里挑新头像 / 新昵称，然后重新计时 */
  function maybeSwap(owner) {
    const st0 = styleDoc();
    const c = swapState(st0)[owner];
    const now = Date.now();
    if (!c.on) {
      if (c.next) {
        const s = styleDoc();
        const cc = swapState(s)[owner];
        cc.next = 0;
        putSwap(s, owner, cc);
        writeJSON(STYLE_KEY, s);
      }
      return;
    }
    if (!c.next) {
      c.next = now + rndInt(c.min, c.max) * 60000;
      const s = styleDoc();
      putSwap(s, owner, c);
      writeJSON(STYLE_KEY, s);
      return;
    }
    if (now < c.next) return;
    if (Math.random() * 100 < c.pct) {
      if (c.avatar) {
        const src = pickAvatar(styleDoc(), owner);
        if (src) setIdentAvatar(owner, src, { pool: true });
      }
      if (c.nick) {
        const name = pickNick(styleDoc(), owner);
        if (name) setIdentName(owner, name, false);
      }
    }
    const s = styleDoc();
    const cc = swapState(s)[owner];
    cc.next = now + rndInt(cc.min, cc.max) * 60000;
    putSwap(s, owner, cc);
    writeJSON(STYLE_KEY, s);
  }
  function tickSwap() {
    ['peer', 'me'].forEach(function (w) {
      try { maybeSwap(w); } catch (e) {}
    });
  }

  /* 通知聊天 / 动态 / 桌面照片墙：身份变了 */
  function afterIdentity() {
    try { if (H.widgets && H.widgets.refresh) H.widgets.refresh(); } catch (e) {}
    try { if (H.ensureContactThread) H.ensureContactThread(); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('yanio:identity')); } catch (e) {}
  }

  function rememberNick(st, which, name) {
    const s = String(name || '').trim().slice(0, 12);
    if (!s || s === (which === 'me' ? '用户' : '联系人')) return;
    const list = nickList(st, which).filter(function (n) { return n !== s; });
    list.unshift(s);
    if (!st.nickLib || typeof st.nickLib !== 'object') st.nickLib = {};
    st.nickLib[which] = list.slice(0, NICK_MAX);
  }

  function setIdentName(which, value, remember) {
    const st = styleDoc();
    const v = String(value || '').trim();
    if (which === 'sms') {
      st.smsName = v;
    } else {
      const val = v || (which === 'me' ? '用户' : '联系人');
      /* 改完把新旧名字都收进昵称库，换过一次就有两个可以轮换 */
      if (remember) {
        const old = identName(which);
        rememberNick(st, which, val);
        if (old && old !== val) rememberNick(st, which, old);
      }
      if (which === 'me') st.me = val; else st.peer = val;
      const d = chatDoc();
      if (d && d.profile) {
        if (which === 'me') d.profile.me = val; else d.profile.name = val;
        writeJSON(CHAT_KEY, d);
      }
    }
    writeJSON(STYLE_KEY, st);
    afterIdentity();
  }

  function setIdentAvatar(which, data, opts) {
    const st = styleDoc();
    if (which === 'me') st.meAvatar = data || ''; else st.peerAvatar = data || '';
    /* 手动上传 / 从库里点选：把这张图归到对应的人；自动轮换只挑不登记 */
    if (data && !(opts && opts.pool)) {
      const lib = libEntries(st);
      const hit = lib.filter(function (e) { return e.src === data; })[0];
      if (hit) {
        if (hit.who !== 'both' && hit.who !== which) {
          hit.who = 'both';
          st.avaLib = lib;
        }
      } else {
        lib.unshift({ src: data, who: which });
        st.avaLib = lib.slice(0, LIB_MAX);
      }
    }
    if (!writeJSON(STYLE_KEY, st)) return false;
    afterIdentity();
    return true;
  }

  let webpOK = null;
  function canWebp() {
    if (webpOK !== null) return webpOK;
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      webpOK = c.toDataURL('image/webp', .8).indexOf('data:image/webp') === 0;
    } catch (e) { webpOK = false; }
    return webpOK;
  }
  /* 头像按正方形居中裁切：聊天里是 cover，先裁好就不会在圆角里变形 */
  function encodeSquare(img, maxSide, quality) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const side = Math.min(iw, ih);
    const w = Math.max(1, Math.min(maxSide, side));
    const c = document.createElement('canvas');
    c.width = c.height = w;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
    try {
      ctx.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, w, w);
      let url = canWebp() ? c.toDataURL('image/webp', quality) : c.toDataURL('image/png');
      if (url.indexOf('data:image/webp') !== 0 && url.length > 420000 && canWebp()) {
        url = c.toDataURL('image/webp', quality * .9);
      }
      return url;
    } catch (e) { return ''; }
  }
  function readAvatarFile(file, which) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { H.toast('请选择一张图片'); return; }
    if (file.size > 12 * 1024 * 1024) { H.toast('图片太大，换一张 12MB 以内的'); return; }
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const sizes = [320, 256, 192, 144, 96];
        for (let i = 0; i < sizes.length; i++) {
          const data = encodeSquare(img, sizes[i], .9);
          if (data && data.length < 420000 && setIdentAvatar(which, data)) {
            H.toast(which === 'me' ? '我的头像已更新' : '联系人头像已更新');
            if (identityEl) syncIdentity(identityEl);
            return;
          }
        }
        H.toast('这张图处理后还是太大，或本地空间不够，换一张小一点的吧');
      };
      img.onerror = function () { H.toast('这张图片读不出来，换一张试试'); };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  let identityEl = null;
  let pendingAvatar = null;
  let nameTimer = null;
  let pendingName = null;
  let numTimer = null;
  let numPending = null;

  function identCard(which, title, hint, placeholder, withUpload) {
    return '<div class="rp-card id-card" data-id-card="' + which + '">' +
      '<div class="id-profile">' +
        '<span class="id-ava" data-id-ava="' + which + '"><i>' + esc(initial(identName(which), which === 'me' ? '用' : '联')) + '</i></span>' +
        '<div class="id-main">' +
          '<label class="id-field"><span>' + title + '<small>' + hint + '</small></span>' +
            '<input class="id-input" type="text" maxlength="12" data-id-name="' + which + '" placeholder="' + esc(placeholder) + '">' +
          '</label>' +
          (withUpload ? '<div class="id-chips" data-id-chips="' + which + '">' + nickChips(styleDoc(), which) + '</div>' : '') +
          (withUpload
            ? '<div class="id-acts">' +
                '<button class="id-btn" type="button" data-id-up="' + which + '">上传头像</button>' +
                '<button class="id-btn ghost" type="button" data-id-default="' + which + '" hidden>恢复默认</button>' +
              '</div>'
            : '<p class="id-note">头像跟随上面的联系人头像。</p>') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function libHtml(lib) {
    if (!lib.length) return '<p class="id-empty" style="grid-column:1/-1">还没有头像。上传一张后会收进这里，下次换头像就不用再找图了。</p>';
    return lib.map(function (item, i) {
      const who = item.who === 'me' ? '我' : item.who === 'peer' ? 'TA' : '共用';
      return '<div class="id-lib-item">' +
        '<span class="id-lib-pic" style="background-image:url(' + item.src + ')"></span>' +
        '<span class="id-lib-tag">' + who + '</span>' +
        '<div class="id-lib-acts">' +
          '<button type="button" data-id-lib-me="' + i + '">我</button>' +
          '<button type="button" data-id-lib-peer="' + i + '">TA</button>' +
          '<button type="button" class="del" data-id-lib-del="' + i + '" aria-label="从头像库删除">×</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function swapOn(owner, on) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-id-swap-on="' + owner + '"><i></i></button>';
  }
  function swapFlag(owner, flag, on) {
    return '<button type="button" class="rp-switch small' + (on ? ' on' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-id-swap-flag="' + owner + '.' + flag + '"><i></i></button>';
  }
  function swapNum(owner, key, val, max) {
    return '<input class="rp-input" type="number" inputmode="numeric" min="' + (key === 'pct' ? 0 : 1) +
      '" max="' + max + '" value="' + val + '" data-id-swap-num="' + owner + '.' + key + '">';
  }
  function swapCard(owner, title, c) {
    return '<div class="rp-card id-swap-card" data-id-swap-card="' + owner + '">' +
      '<div class="rp-top">' +
        '<span class="rp-name">' + title + '</span>' +
        '<span class="rp-badge" data-id-swap-sum="' + owner + '">' + swapSum(c) + '</span>' +
        swapOn(owner, c.on) +
      '</div>' +
      '<div class="rp-fields">' +
        '<div class="rp-grid" style="grid-template-columns:repeat(3,1fr)">' +
          tile('概率', swapNum(owner, 'pct', c.pct, 100) + '<em>%</em>') +
          tile('最短', swapNum(owner, 'min', c.min, 10080) + '<em>分钟</em>') +
          tile('最长', swapNum(owner, 'max', c.max, 10080) + '<em>分钟</em>') +
        '</div>' +
        line('换头像', '从属于这个人的头像库里抽一张', swapFlag(owner, 'avatar', c.avatar)) +
        line('换昵称', '从昵称库里抽一个', swapFlag(owner, 'nick', c.nick)) +
      '</div>' +
    '</div>';
  }

  function identityHtml() {
    const st = styleDoc();
    const sw = swapState(st);
    return '<div class="rp-sec id-sec">' +
      '<div class="rp-hero">' +
        '<span class="rp-hero-k">IDENTITY</span>' +
        '<h3 class="rp-hero-t">头像和昵称库</h3>' +
        '<p class="rp-hero-p">聊天和动态共用这一份昵称与头像；短信 / 通讯录可以单独起一个称呼。昵称改完立即同步，头像会压成小图存在本机，并自动收进下面的头像库。</p>' +
      '</div>' +
      '<div class="rp-jump">' +
        '<button type="button" data-id-jump="id-g-me">我</button>' +
        '<button type="button" data-id-jump="id-g-peer">联系人</button>' +
        '<button type="button" data-id-jump="id-g-sms">通讯录</button>' +
        '<button type="button" data-id-jump="id-g-swap">自动更换</button>' +
        '<button type="button" data-id-jump="id-g-lib">头像库</button>' +
      '</div>' +

      group('id-g-me', '01', '我',
        identCard('me', '我的昵称', '聊天、动态里显示的名字', '用户', true)) +

      group('id-g-peer', '02', '联系人',
        identCard('peer', '联系人昵称', '聊天、动态里 TA 的名字', '联系人', true)) +

      group('id-g-sms', '03', '通讯录',
        identCard('sms', '通讯录昵称', '短信、通话和动态私信里的名字', '跟随联系人昵称', false) +
        '<p class="id-hint">留空就跟随上面的联系人昵称；填了以后只改短信 / 通讯录这一边。</p>') +

      group('id-g-swap', '04', '自动更换',
        swapCard('peer', 'TA 会自己换', sw.peer) +
        swapCard('me', '我也会换', sw.me) +
        '<p class="id-hint">到点先掷概率，中了才换；头像只从属于这个人的库图里抽，昵称从昵称库抽，不会连着两次一样。库里只有一张 / 一个时不会换，刚开启时先等一个间隔。</p>') +

      group('id-g-lib', '05', '头像库',
        '<div class="rp-card id-lib-card">' +
          '<div class="id-lib" data-id-lib>' + libHtml(libEntries(st)) + '</div>' +
          '<p class="id-hint">点小图底部的「我 / TA」直接把这张图换上；× 只从库里删掉，不影响当前头像。</p>' +
        '</div>') +

      '<button class="rp-reset" type="button" id="id-reset">恢复头像和昵称默认值</button>' +
      '<input type="file" accept="image/*" data-id-file hidden>' +
    '</div>';
  }

  function paintIdentityAvatar(which, data, name, fallback) {
    if (!identityEl) return;
    const node = identityEl.querySelector('[data-id-ava="' + which + '"]');
    if (!node) return;
    node.classList.toggle('has-img', !!data);
    node.style.backgroundImage = data ? 'url("' + data + '")' : '';
    const i = node.querySelector('i');
    if (i) i.textContent = initial(name, fallback);
    const rm = identityEl.querySelector('[data-id-default="' + which + '"]');
    if (rm) rm.hidden = !data;
  }

  function syncIdentity(el) {
    identityEl = el;
    const st = styleDoc();
    const meN = identName('me'), peerN = identName('peer');
    const inputs = {
      me: meN,
      peer: peerN,
      sms: String(st.smsName || '')
    };
    el.querySelectorAll('[data-id-name]').forEach(function (input) {
      if (document.activeElement === input) return;
      const v = inputs[input.dataset.idName];
      if (v != null && input.value !== v) input.value = v;
      if (input.dataset.idName === 'sms') input.placeholder = '跟随联系人昵称 · ' + peerN;
    });
    el.querySelectorAll('[data-id-chips]').forEach(function (node) {
      node.innerHTML = nickChips(st, node.dataset.idChips);
    });
    paintIdentityAvatar('me', identAvatar('me'), meN, '用');
    paintIdentityAvatar('peer', identAvatar('peer'), peerN, '联');
    paintIdentityAvatar('sms', identAvatar('peer'), peerN, '联');
    const lib = el.querySelector('[data-id-lib]');
    if (lib) lib.innerHTML = libHtml(libEntries(st));
    syncSwap(el, st);
  }

  function syncSwap(el, st) {
    const sw = swapState(st || styleDoc());
    ['peer', 'me'].forEach(function (w) {
      const c = sw[w];
      const sum = el.querySelector('[data-id-swap-sum="' + w + '"]');
      if (sum) sum.textContent = swapSum(c);
      const on = el.querySelector('[data-id-swap-on="' + w + '"]');
      if (on) {
        on.classList.toggle('on', c.on);
        on.setAttribute('aria-checked', c.on ? 'true' : 'false');
      }
      el.querySelectorAll('[data-id-swap-flag]').forEach(function (btn) {
        const parts = btn.dataset.idSwapFlag.split('.');
        if (parts[0] !== w) return;
        const v = !!c[parts[1]];
        btn.classList.toggle('on', v);
        btn.setAttribute('aria-checked', v ? 'true' : 'false');
      });
      el.querySelectorAll('[data-id-swap-num]').forEach(function (input) {
        const parts = input.dataset.idSwapNum.split('.');
        if (parts[0] !== w || document.activeElement === input) return;
        const v = c[parts[1]];
        if (v != null && String(input.value) !== String(v)) input.value = v;
      });
      const card = el.querySelector('[data-id-swap-card="' + w + '"]');
      if (card) card.classList.toggle('off', !c.on);
    });
  }

  function commitPendingName() {
    if (!pendingName) return;
    const p = pendingName;
    pendingName = null;
    if (nameTimer) { clearTimeout(nameTimer); nameTimer = null; }
    setIdentName(p.which, p.value, p.remember);
    if (identityEl) syncIdentity(identityEl);
  }
  function scheduleName(which, value) {
    pendingName = { which: which, value: value, remember: false };
    if (nameTimer) clearTimeout(nameTimer);
    nameTimer = setTimeout(commitPendingName, 300);
  }

  function bindIdentity(el) {
    el.addEventListener('click', function (e) {
      const jump = e.target.closest('[data-id-jump]');
      if (jump) {
        const g = el.querySelector('[data-rp-group="' + jump.dataset.idJump + '"]');
        if (g) {
          const top = el.scrollTop + g.getBoundingClientRect().top - el.getBoundingClientRect().top - 6;
          el.scrollTop = top;
        }
        return;
      }
      const up = e.target.closest('[data-id-up]');
      if (up) {
        pendingAvatar = up.dataset.idUp;
        const file = el.querySelector('[data-id-file]');
        if (file) { file.value = ''; file.click(); }
        return;
      }
      const def = e.target.closest('[data-id-default]');
      if (def) {
        if (setIdentAvatar(def.dataset.idDefault, '')) {
          syncIdentity(el);
          H.toast('已恢复默认头像');
        } else {
          H.toast('本地空间不够，暂时改不了头像');
        }
        return;
      }
      const swapOnBtn = e.target.closest('[data-id-swap-on]');
      if (swapOnBtn) {
        setSwapOn(swapOnBtn.dataset.idSwapOn);
        syncIdentity(el);
        return;
      }
      const swapFlagBtn = e.target.closest('[data-id-swap-flag]');
      if (swapFlagBtn) {
        if (setSwapFlag(swapFlagBtn.dataset.idSwapFlag)) syncIdentity(el);
        return;
      }
      const chipSet = e.target.closest('[data-id-nick-set]');
      if (chipSet) {
        setIdentName(chipSet.dataset.idNickSet, chipSet.dataset.idNickName, true);
        syncIdentity(el);
        return;
      }
      const chipDel = e.target.closest('[data-id-nick-del]');
      if (chipDel) {
        const which = chipDel.dataset.idNickDel;
        const name = chipDel.dataset.idNickName;
        const st = styleDoc();
        const list = nickList(st, which).filter(function (n) { return n !== name; });
        if (!st.nickLib || typeof st.nickLib !== 'object') st.nickLib = {};
        st.nickLib[which] = list;
        writeJSON(STYLE_KEY, st);
        syncIdentity(el);
        return;
      }
      const libMe = e.target.closest('[data-id-lib-me]');
      const libPeer = e.target.closest('[data-id-lib-peer]');
      const libDel = e.target.closest('[data-id-lib-del]');
      if (libMe || libPeer || libDel) {
        const lib = libEntries(styleDoc());
        const i = Number((libMe || libPeer || libDel).dataset[libMe ? 'idLibMe' : libPeer ? 'idLibPeer' : 'idLibDel']);
        const src = lib[i] && lib[i].src;
        if (!src) return;
        if (libDel) {
          const st = styleDoc();
          st.avaLib = lib.filter(function (x) { return x.src !== src; });
          writeJSON(STYLE_KEY, st);
          syncIdentity(el);
          H.toast('已从头像库移除');
          return;
        }
        if (setIdentAvatar(libMe ? 'me' : 'peer', src)) {
          syncIdentity(el);
          H.toast(libMe ? '我的头像已更新' : '联系人头像已更新');
        } else {
          H.toast('本地空间放不下这张头像，换一张小一点的吧');
        }
        return;
      }
      if (e.target.closest('#id-reset')) {
        if (!confirm('把头像和昵称恢复成默认值？头像库 / 昵称库会留着，聊天记录不动。')) return;
        const st = styleDoc();
        st.peer = '联系人';
        st.me = '用户';
        st.smsName = '';
        st.peerAvatar = '';
        st.meAvatar = '';
        writeJSON(STYLE_KEY, st);
        const d = chatDoc();
        if (d && d.profile) {
          d.profile.name = '联系人';
          d.profile.me = '用户';
          writeJSON(CHAT_KEY, d);
        }
        afterIdentity();
        syncIdentity(el);
        H.toast('头像和昵称已恢复默认');
      }
    });

    el.addEventListener('input', function (e) {
      const input = e.target.closest('[data-id-name]');
      if (input) {
        scheduleName(input.dataset.idName, input.value);
        return;
      }
      const sn = e.target.closest('[data-id-swap-num]');
      if (sn) queueSwapNum(sn.dataset.idSwapNum, sn.value);
    });

    el.addEventListener('change', function (e) {
      const file = e.target.closest('[data-id-file]');
      if (file) {
        const f = file.files && file.files[0];
        file.value = '';
        if (pendingAvatar) readAvatarFile(f, pendingAvatar);
        pendingAvatar = null;
        return;
      }
      const input = e.target.closest('[data-id-name]');
      if (input) {
        pendingName = { which: input.dataset.idName, value: input.value, remember: true };
        commitPendingName();
        return;
      }
      const sn = e.target.closest('[data-id-swap-num]');
      if (sn) {
        flushSwapNum();
        syncSwap(el);
      }
    });

    /* 回车即算改完，顺手把这个昵称收进昵称库 */
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      const input = e.target.closest('[data-id-name]');
      if (!input) return;
      e.preventDefault();
      pendingName = { which: input.dataset.idName, value: input.value, remember: true };
      commitPendingName();
      input.blur();
    });
  }

  function queueSwapNum(path, raw) {
    numPending = { path: path, raw: raw };
    if (numTimer) clearTimeout(numTimer);
    numTimer = setTimeout(flushSwapNum, 300);
  }
  function flushSwapNum() {
    if (!numPending) return;
    const p = numPending;
    numPending = null;
    if (numTimer) { clearTimeout(numTimer); numTimer = null; }
    const c = setSwapNum(p.path, p.raw);
    if (c && identityEl) {
      const owner = p.path.split('.')[0];
      const sum = identityEl.querySelector('[data-id-swap-sum="' + owner + '"]');
      if (sum) sum.textContent = swapSum(c);
    }
  }

  /* ---------------- 动态设置（言字卡【朋友圈设置】口径） ---------------- */
  function mnum(key, val, min, max) {
    return '<input class="rp-input" type="number" inputmode="numeric" min="' + min + '" max="' + max +
      '" value="' + val + '" data-mm-num="' + key + '">';
  }
  function msw(key, on) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-mm-switch="' + key + '"><i></i></button>';
  }
  function msum(o) {
    return {
      post: (o.postEnabled ? '开' : '关') + ' · ' + o.publishProbability + '% · 每天最多 ' + o.dailyMaxMoments + ' 条',
      like: o.likeProbability + '% · ' + o.likeMinSec + '~' + o.likeMaxSec + ' 秒',
      comment: o.taCommentOnMyPostProbability + '% · ' + o.commentMinSec + '~' + o.commentMaxSec + ' 秒',
      reply: o.taReplyToMyCommentProbability + '% · ' + o.replyMinSec + '~' + o.replyMaxSec + ' 秒',
      content: '发圈 ' + o.useEmojiProb + '/' + o.useKaomojiProb + ' · 评论 ' + o.useEmojiInComment + '/' + o.useKaomojiInComment,
      shot: (o.shotEnabled ? '开' : '关') + ' · 聊天 ' + o.shotChatProb + '% · 短信 ' + o.shotSmsProb + '% · 私信 ' + o.shotDmProb + '%',
      album: (o.shotAlbumEnabled ? '开' : '关') + ' · ' + o.shotAlbumProb + '%'
    };
  }
  function mcard(id, title, sum, swHtml, inner) {
    return '<div class="rp-card" data-mm-row="' + id + '">' +
      '<div class="rp-top">' +
        '<span class="rp-name">' + title + '</span>' +
        (sum ? '<span class="rp-badge" data-mm-sum="' + id + '">' + sum + '</span>' : '') +
        (swHtml || '') +
      '</div>' +
      (inner ? '<div class="rp-fields">' + inner + '</div>' : '') +
    '</div>';
  }
  function momentsHtml(o) {
    const s = msum(o);
    return '<div class="rp-sec mm-sec">' +
      '<div class="rp-hero">' +
        '<span class="rp-hero-k">MOMENTS</span>' +
        '<h3 class="rp-hero-t">TA 怎么发动态</h3>' +
        '<p class="rp-hero-p">口径同言字卡【朋友圈设置】：TA 主动发圈，以及你发动态后 TA 的点赞与评论。只列 yanio 动态页真的会用到的格子（贴纸 / 图片 / 多卡暂未做）。改完立即生效。</p>' +
      '</div>' +
      '<div class="rp-jump">' +
        '<button type="button" data-mm-jump="mm-g-post">发圈节奏</button>' +
        '<button type="button" data-mm-jump="mm-g-react">TA 回应你</button>' +
        '<button type="button" data-mm-jump="mm-g-content">内容</button>' +
        '<button type="button" data-mm-jump="mm-g-shot">TA 会截图</button>' +
      '</div>' +

      group('mm-g-post', '01', 'TA 发圈',
        mcard('post', '会自己发动态', s.post, msw('postEnabled', o.postEnabled),
          '<div class="rp-grid">' +
            tile('到点就发的概率', mnum('publishProbability', o.publishProbability, 0, 100) + '<em>%</em>') +
            tile('每天最多', mnum('dailyMaxMoments', o.dailyMaxMoments, 0, 99) + '<em>条</em>') +
          '</div>' +
          '<div class="rp-line col"><span class="rp-k">发圈间隔<small>两条之间等多久</small></span>' +
            '<div class="rp-num">' + mnum('minPublishIntervalMin', o.minPublishIntervalMin, 1, 1440) + '<em>–</em>' +
            mnum('maxPublishIntervalMin', o.maxPublishIntervalMin, 1, 1440) + '<em>分钟</em></div></div>' +
          '<div class="rp-line"><span class="rp-k">发完一条歇一歇</span>' +
            '<div class="rp-num">' + mnum('publishCooldownMin', o.publishCooldownMin, 0, 1440) + '<em>分钟</em></div></div>' +
          '<p class="rp-hint">关掉「自己发动态」＝TA 不再主动发。首轮先等 2~10 分钟再开始掷概率。</p>')
      ) +

      group('mm-g-react', '02', 'TA 回应你',
        mcard('like', '来点赞', s.like, '',
          '<div class="rp-grid">' +
            tile('概率', mnum('likeProbability', o.likeProbability, 0, 100) + '<em>%</em>') +
            tile('间隔', mnum('likeMinSec', o.likeMinSec, 1, 3600) + '<em>–</em>' +
              mnum('likeMaxSec', o.likeMaxSec, 1, 3600) + '<em>秒</em>') +
          '</div>') +
        mcard('comment', '来评论', s.comment, '',
          '<div class="rp-grid">' +
            tile('概率', mnum('taCommentOnMyPostProbability', o.taCommentOnMyPostProbability, 0, 100) + '<em>%</em>') +
            tile('间隔', mnum('commentMinSec', o.commentMinSec, 1, 3600) + '<em>–</em>' +
              mnum('commentMaxSec', o.commentMaxSec, 1, 3600) + '<em>秒</em>') +
          '</div>' +
          '<p class="rp-hint">言字卡「来评论」出厂是 0（关闭）；这里默认 70，让 TA 会回你的动态。改回 0 就安静。</p>') +
        mcard('reply', '回你的评论', s.reply, '',
          '<div class="rp-grid">' +
            tile('概率', mnum('taReplyToMyCommentProbability', o.taReplyToMyCommentProbability, 0, 100) + '<em>%</em>') +
            tile('间隔', mnum('replyMinSec', o.replyMinSec, 1, 3600) + '<em>–</em>' +
              mnum('replyMaxSec', o.replyMaxSec, 1, 3600) + '<em>秒</em>') +
          '</div>' +
          '<p class="rp-hint">你在动态下面评论或回复 TA 之后，TA 会在这个间隔内回你一句；填 0 就只在聊天里回。评论下面的小箭头可以直接回复某一条。</p>')
      ) +

      group('mm-g-content', '03', '内容',
        mcard('content', '字卡后带点什么', s.content, '',
          '<div class="rp-grid">' +
            tile('发圈 emoji', mnum('useEmojiProb', o.useEmojiProb, 0, 100) + '<em>%</em>') +
            tile('发圈颜文字', mnum('useKaomojiProb', o.useKaomojiProb, 0, 100) + '<em>%</em>') +
            tile('评论 emoji', mnum('useEmojiInComment', o.useEmojiInComment, 0, 100) + '<em>%</em>') +
            tile('评论颜文字', mnum('useKaomojiInComment', o.useKaomojiInComment, 0, 100) + '<em>%</em>') +
          '</div>' +
          '<p class="rp-hint">按概率在一句字卡后面补一个 emoji 或颜文字；都不想要就填 0。</p>')
      ) +

      group('mm-g-shot', '04', 'TA 会截图',
        mcard('shot', '截图发到动态', s.shot, msw('shotEnabled', o.shotEnabled),
          '<div class="rp-grid">' +
            tile('聊天截图', mnum('shotChatProb', o.shotChatProb, 0, 100) + '<em>%</em>') +
            tile('短信截图', mnum('shotSmsProb', o.shotSmsProb, 0, 100) + '<em>%</em>') +
            tile('私信截图', mnum('shotDmProb', o.shotDmProb, 0, 100) + '<em>%</em>') +
            tile('每天最多', mnum('shotDailyMax', o.shotDailyMax, 0, 99) + '<em>条</em>') +
          '</div>' +
          '<div class="rp-line"><span class="rp-k">截图冷却<small>两次之间至少隔多久</small></span>' +
            '<div class="rp-num">' + mnum('shotCooldownMin', o.shotCooldownMin, 0, 1440) + '<em>分钟</em></div></div>' +
          '<div class="rp-line"><span class="rp-k">多久后发出来</span>' +
            '<div class="rp-num">' + mnum('shotMinSec', o.shotMinSec, 1, 3600) + '<em>–</em>' +
              mnum('shotMaxSec', o.shotMaxSec, 1, 3600) + '<em>秒</em></div></div>' +
          '<p class="rp-hint">你在聊天 / 短信 / 私信里发的话，TA 会按上面的概率截图，过一会儿把截图发到动态。只截文字，图片和语音不截。</p>') +
        mcard('album', '同时存进 TA 相册', s.album, msw('shotAlbumEnabled', o.shotAlbumEnabled),
          '<div class="rp-grid one">' +
            tile('概率', mnum('shotAlbumProb', o.shotAlbumProb, 0, 100) + '<em>%</em>') +
          '</div>' +
          '<p class="rp-hint">截图发动态的同时，有概率把同一张截图再存进 TA 手机的「截图」相册；填 0 就只发动态。</p>')
      ) +
      '<button class="rp-reset" type="button" id="mm-reset">恢复言字卡默认值</button>' +
    '</div>';
  }

  function syncMoments(el) {
    const o = M(), s = msum(o);
    el.querySelectorAll('[data-mm-sum]').forEach(function (node) {
      const txt = s[node.dataset.mmSum];
      if (txt != null) node.textContent = txt;
    });
    el.querySelectorAll('[data-mm-switch]').forEach(function (btn) {
      const key = btn.dataset.mmSwitch;
      const on = key === 'postEnabled' ? !!o.postEnabled : key === 'shotEnabled' ? !!o.shotEnabled : key === 'shotAlbumEnabled' ? !!o.shotAlbumEnabled : false;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.querySelectorAll('[data-mm-num]').forEach(function (input) {
      if (document.activeElement === input) return;
      const v = o[input.dataset.mmNum];
      if (v != null && String(input.value) !== String(v)) input.value = v;
    });
    el.querySelectorAll('[data-mm-row]').forEach(function (row) {
      const k = row.dataset.mmRow;
      if (k === 'post') row.classList.toggle('off', !o.postEnabled);
      if (k === 'shot') row.classList.toggle('off', !o.shotEnabled);
      if (k === 'album') row.classList.toggle('off', !o.shotAlbumEnabled);
    });
  }

  function bindMoments(el) {
    el.addEventListener('click', function (e) {
      const jump = e.target.closest('[data-mm-jump]');
      if (jump) {
        const g = el.querySelector('[data-rp-group="' + jump.dataset.mmJump + '"]');
        if (g) {
          const top = el.scrollTop + g.getBoundingClientRect().top - el.getBoundingClientRect().top - 6;
          el.scrollTop = top;
        }
        return;
      }
      const sw = e.target.closest('[data-mm-switch]');
      if (sw) {
        e.preventDefault();
        const key = sw.dataset.mmSwitch;
        const o = M();
        o[key] = !o[key];
        Y.momentsConfig.save(o);
        syncMoments(el);
        if (key === 'postEnabled' && o.postEnabled && H.social && H.social.kick) H.social.kick();
        return;
      }
      if (e.target.closest('#mm-reset')) {
        if (!confirm('把动态设置恢复成言字卡默认值？不会动已有动态和聊天记录。')) return;
        Y.momentsConfig.reset();
        syncMoments(el);
        if (H.social && H.social.kick) H.social.kick();
        H.toast('动态设置已恢复言字卡默认');
      }
    });
    el.addEventListener('input', function (e) {
      const input = e.target.closest('[data-mm-num]');
      if (!input) return;
      const o = M();
      o[input.dataset.mmNum] = input.value;
      Y.momentsConfig.save(o);
      syncMoments(el);
    });
    el.addEventListener('change', function (e) {
      const input = e.target.closest('[data-mm-num]');
      if (!input) return;
      const o = M();
      o[input.dataset.mmNum] = input.value;
      const out = Y.momentsConfig.save(o);
      syncMoments(el);
      const v = out[input.dataset.mmNum];
      if (v != null) input.value = v;
    });
  }

  function replyHtml(o) {
    const syms = Y.reply.SYMS;
    const labels = syms.map(function (x) {
      return x === ' ' ? '空格' : x === '\n' ? '换行' : x;
    });
    return '<div class="rp-sec">' +
      '<div class="rp-hero">' +
        '<span class="rp-hero-k">REPLY</span>' +
        '<h3 class="rp-hero-t">TA 怎么回你</h3>' +
        '<p class="rp-hero-p">回复节奏。改完立即生效；主动消息与跨页转发在「监视」页。</p>' +
      '</div>' +
      '<div class="rp-jump">' +
        '<button type="button" data-rp-jump="g-pace">节奏</button>' +
        '<button type="button" data-rp-jump="g-talk">回不回</button>' +
        '<button type="button" data-rp-jump="g-voice">怎么说话</button>' +
        '<button type="button" data-rp-jump="g-tail">余韵</button>' +
      '</div>' +

      group('g-pace', '01', '节奏',
        card('pace', '回复节奏', '', null,
          '<div class="rp-grid">' +
            tile('等待时长（秒）', num('pace.min', o.pace.min, 1, 600) + '<em>–</em>' + num('pace.max', o.pace.max, 1, 600)) +
            tile('一轮最多', num('pace.bubbles', o.pace.bubbles, 1, 5) + '<em>条</em>') +
          '</div>') +
        card('name', '点名字让 TA 接着说', '', o.name.on,
          '<div class="rp-seg" data-rp-seg="name.mode">' +
            '<button type="button" data-v="fast">立即回一条</button>' +
            '<button type="button" data-v="normal">按回复时长</button>' +
          '</div>' +
          '<p class="rp-hint">点顶栏联系人名字，让 TA 再补一句。立即回一条＝点完马上答；按回复时长＝照上面节奏等。</p>')
      ) +

      group('g-talk', '02', '回不回',
        card('rn', '已读不回', '', o.rn.on,
          '<div class="rp-grid">' +
            tile('概率', num('rn.pct', o.rn.pct, 0, 100) + '<em>%</em>') +
            tile('说明语概率', num('rn.tipPct', o.rn.tipPct, 0, 100) + '<em>%</em>') +
          '</div>' +
          line('换说明语', '不回时偶尔换一句小注', sw('rn.tipOn', o.rn.tipOn, true)) +
          '<p class="rp-hint">连着不回最多一次：上一轮没回，这一轮必回。</p>') +
        card('poke', '拍一拍代替回话', '', o.poke.on,
          '<div class="rp-grid one">' +
            tile('概率', num('poke.pct', o.poke.pct, 0, 100) + '<em>%</em>') +
          '</div>')
      ) +

      group('g-voice', '03', '怎么说话',
        card('multi', '多字卡拼句', '', o.multi.on,
          '<div class="rp-grid">' +
            tile('概率', num('multi.pct', o.multi.pct, 0, 100) + '<em>%</em>') +
            tile('张数', num('multi.min', o.multi.min, 2, 10) + '<em>–</em>' + num('multi.max', o.multi.max, 2, 10)) +
          '</div>' +
          line('拼接随机标点', '关着固定用空格', sw('multi.rand', o.multi.rand, true)) +
          line('拼接符号', '至少留一枚', '<div class="rp-syms">' + syms.map(function (x, i) {
            return '<button type="button" data-rp-sym="' + i + '"' + (o.multi.syms.indexOf(x) >= 0 ? ' class="on"' : '') + '>' + esc(labels[i]) + '</button>';
          }).join('') + '</div>', true)) +
        card('media', '整条换成图或语音', '', o.media.on,
          '<div class="rp-grid">' +
            tile('表情包', num('media.sticker', o.media.sticker, 0, 100) + '<em>%</em>') +
            tile('图片', num('media.image', o.media.image, 0, 100) + '<em>%</em>') +
            tile('语音', num('media.voice', o.media.voice, 0, 100) + '<em>%</em>') +
            tile('emoji', num('media.emoji', o.media.emoji, 0, 100) + '<em>%</em>') +
          '</div>' +
          '<p class="rp-hint">yanio 里图片不带气泡；一次只发一张，不会把多张图拼进同一条消息。</p>') +
        card('kao', '正文后附颜文字', '', o.kao.on,
          '<div class="rp-grid one">' +
            tile('概率', num('kao.pct', o.kao.pct, 0, 100) + '<em>%</em>') +
          '</div>')
      ) +

      group('g-tail', '04', '余韵',
        card('quote', '引用你的话', '', o.quote.on,
          '<div class="rp-grid">' +
            tile('引用你', num('quote.pct', o.quote.pct, 0, 100) + '<em>%</em>') +
            tile('引用自己', num('quote.selfPct', o.quote.selfPct, 0, 100) + '<em>%</em>') +
          '</div>') +
        card('recall', '撤回后又补发', '', o.recall.on,
          '<div class="rp-grid">' +
            tile('撤回', num('recall.pct', o.recall.pct, 0, 100) + '<em>%</em>') +
            tile('再补发', num('recall.refixPct', o.recall.refixPct, 0, 100) + '<em>%</em>') +
          '</div>')
      ) +

      '<button class="rp-reset" type="button" id="rp-reset">恢复回复设置默认值</button>' +
    '</div>';
  }

  /* ---------------- 同步界面 ---------------- */
  function sync(el) {
    const o = R();
    el.querySelectorAll('[data-rp-sum]').forEach(function (node) {
      const txt = s[node.dataset.rpSum];
      if (txt != null) node.textContent = txt;
    });
    el.querySelectorAll('[data-rp-switch]').forEach(function (btn) {
      const on = !!get(o, btn.dataset.rpSwitch);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.querySelectorAll('[data-rp-num]').forEach(function (input) {
      if (document.activeElement === input) return;
      const v = get(o, input.dataset.rpNum);
      if (v != null && String(input.value) !== String(v)) input.value = v;
    });
    el.querySelectorAll('[data-rp-seg]').forEach(function (seg) {
      const v = get(o, seg.dataset.rpSeg);
      seg.querySelectorAll('[data-v]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.v === v);
      });
    });
    el.querySelectorAll('[data-rp-row]').forEach(function (row) {
      const id = row.dataset.rpRow;
      if (id !== 'pace') row.classList.toggle('off', !get(o, id + '.on'));
    });
    const rowMulti = el.querySelector('[data-rp-row="multi"]');
    if (rowMulti) {
      rowMulti.querySelectorAll('[data-rp-sym]').forEach(function (b) {
        const sym = Y.reply.SYMS[Number(b.dataset.rpSym)];
        b.classList.toggle('on', o.multi.syms.indexOf(sym) >= 0);
      });
    }
  }

  function saveAndSync(el, o) {
    Y.reply.save(o);
    sync(el);
  }

  function bindReply(el) {
    el.addEventListener('click', function (e) {
      const jumpBtn = e.target.closest('[data-rp-jump]');
      if (jumpBtn) {
        const g = el.querySelector('[data-rp-group="' + jumpBtn.dataset.rpJump + '"]');
        if (g) {
          const top = el.scrollTop + g.getBoundingClientRect().top - el.getBoundingClientRect().top - 6;
          el.scrollTop = top;
        }
        return;
      }

      const swBtn = e.target.closest('[data-rp-switch]');
      if (swBtn) {
        e.preventDefault();
        const o = R();
        const path = swBtn.dataset.rpSwitch;
        const on = !get(o, path);
        set(o, path, on);
        Y.reply.save(o);
        sync(el);
        return;
      }

      const segBtn = e.target.closest('[data-rp-seg] button');
      if (segBtn) {
        const seg = segBtn.closest('[data-rp-seg]');
        const o = R();
        set(o, seg.dataset.rpSeg, segBtn.dataset.v);
        saveAndSync(el, o);
        return;
      }

      const symBtn = e.target.closest('[data-rp-sym]');
      if (symBtn) {
        const o = R();
        const sym = Y.reply.SYMS[Number(symBtn.dataset.rpSym)];
        const list = o.multi.syms.slice();
        const i = list.indexOf(sym);
        if (i >= 0) {
          if (list.length <= 1) { H.toast('至少留一枚拼接符号'); return; }
          list.splice(i, 1);
        } else {
          list.push(sym);
        }
        o.multi.syms = list;
        saveAndSync(el, o);
        return;
      }

      if (e.target.closest('#rp-reset')) {
        if (!confirm('把回复设置恢复成默认值？不会动个人资料和聊天记录。')) return;
        Y.reply.reset();
        sync(el);
        H.toast('回复设置已恢复默认');
      }
    });

    /* 边输边存：不等失焦，避免改完直接返回时数字没落盘 */
    el.addEventListener('input', function (e) {
      const input = e.target.closest('[data-rp-num]');
      if (!input) return;
      const o = R();
      set(o, input.dataset.rpNum, input.value);
      Y.reply.save(o);
      sync(el);
    });

    el.addEventListener('change', function (e) {
      const input = e.target.closest('[data-rp-num]');
      if (!input) return;
      const o = R();
      set(o, input.dataset.rpNum, input.value);
      const out = Y.reply.save(o);
      sync(el);
      const v = get(out, input.dataset.rpNum);
      input.value = v;
    });
  }

  /* ---------------- 状态：梦角换我的状态 ---------------- */
  function SC() { return Y.statusConfig ? Y.statusConfig.load() : { enabled: true, directProb: 15, requestProb: 25, cooldownMin: 30 }; }
  function ssw(key, on) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') +
      '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-st-switch="' + key + '"><i></i></button>';
  }
  function snum(key, val, min, max) {
    return '<input class="rp-input" type="number" inputmode="numeric" min="' + min + '" max="' + max +
      '" value="' + val + '" data-st-num="' + key + '">';
  }
  function statusSum(c) {
    return c.enabled ? (c.directProb + '% 直接 · ' + c.requestProb + '% 申请 · 冷却 ' + c.cooldownMin + ' 分') : '关';
  }
  function statusPageHtml() {
    const c = SC();
    return '<div class="rp-sec">' +
      '<div class="rp-hero">' +
        '<span class="rp-hero-k">STATUS</span>' +
        '<h3 class="rp-hero-t">状态</h3>' +
        '<p class="rp-hero-p">梦角可以悄悄用他的状态 / 心情字卡换你的状态，也可以申请让你自己换。概率和冷却都在这里。</p>' +
      '</div>' +
      '<div class="rp-group" data-rp-group="status">' +
        '<h4 class="rp-gt"><span>06</span>梦角换我的状态</h4>' +
        '<div class="rp-card" data-st-card="auto">' +
          '<div class="rp-top">' +
            '<span class="rp-name">自动触发</span>' +
            '<span class="rp-badge" data-st-sum="auto">' + statusSum(c) + '</span>' +
            ssw('enabled', c.enabled) +
          '</div>' +
          '<div class="rp-fields">' +
            '<div class="rp-grid">' +
              tile('直接更换', snum('directProb', c.directProb, 0, 100) + '<em>%</em>') +
              tile('申请更换', snum('requestProb', c.requestProb, 0, 100) + '<em>%</em>') +
            '</div>' +
            '<div class="rp-grid">' +
              tile('最短间隔', snum('cooldownMin', c.cooldownMin, 1, 720) + '<em>分钟</em>') +
            '</div>' +
            '<p class="rp-hint">梦角每回一条消息后掷一次。直接更换会用他的状态 / 心情字卡改你的状态；申请更换会弹窗让你自己挑。冷却时间内不重复触发。</p>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<button class="rp-reset" type="button" id="status-reset">恢复状态设置默认值</button>' +
    '</div>';
  }
  function syncStatus(el) {
    if (!Y.statusConfig) return;
    const c = SC();
    const sum = el.querySelector('[data-st-sum="auto"]');
    if (sum) sum.textContent = statusSum(c);
    el.querySelectorAll('[data-st-switch]').forEach(function (b) {
      const on = !!c[b.dataset.stSwitch];
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.querySelectorAll('[data-st-num]').forEach(function (i) {
      if (document.activeElement !== i) i.value = c[i.dataset.stNum];
    });
  }
  function bindStatus(el) {
    if (!Y.statusConfig) return;
    el.addEventListener('click', function (e) {
      const sw = e.target.closest('[data-st-switch]');
      if (sw) {
        const c = SC();
        c[sw.dataset.stSwitch] = !c[sw.dataset.stSwitch];
        Y.statusConfig.save(c);
        syncStatus(el);
        return;
      }
      if (e.target.closest('#status-reset')) {
        Y.statusConfig.reset();
        syncStatus(el);
        H.toast('状态设置已恢复默认');
      }
    });
    function saveNum(input) {
      const c = SC();
      c[input.dataset.stNum] = input.value;
      const out = Y.statusConfig.save(c);
      c[input.dataset.stNum] = out[input.dataset.stNum];
      syncStatus(el);
    }
    el.addEventListener('input', function (e) {
      const i = e.target.closest('[data-st-num]');
      if (i) saveNum(i);
    });
    el.addEventListener('change', function (e) {
      const i = e.target.closest('[data-st-num]');
      if (i) saveNum(i);
    });
  }

  /* ---------------- 设置 ---------------- */
  function tabsHtml() {
    return '<div class="rp-seg set-tabs" data-set-tabs>' +
      '<button type="button" data-set-tab="identity"' + (settingsTab === 'identity' ? ' class="on"' : '') + '>形象</button>' +
      '<button type="button" data-set-tab="reply"' + (settingsTab === 'reply' ? ' class="on"' : '') + '>回复</button>' +
      '<button type="button" data-set-tab="moments"' + (settingsTab === 'moments' ? ' class="on"' : '') + '>动态</button>' +
      '<button type="button" data-set-tab="status"' + (settingsTab === 'status' ? ' class="on"' : '') + '>状态</button>' +
      '<button type="button" data-set-tab="relay"' + (settingsTab === 'relay' ? ' class="on"' : '') + '>监视</button>' +
    '</div>';
  }

  function paintSettings(el) {
    const view = el.querySelector('#set-view');
    if (!view) return;
    if (settingsTab === 'identity') {
      view.innerHTML = identityHtml();
      syncIdentity(el);
    } else if (settingsTab === 'moments') {
      view.innerHTML = momentsHtml(M());
      syncMoments(el);
    } else if (settingsTab === 'relay') {
      view.innerHTML = relayPageHtml();
      syncRelay(el);
    } else if (settingsTab === 'status') {
      view.innerHTML = statusPageHtml();
      syncStatus(el);
    } else {
      view.innerHTML = replyHtml(R());
      sync(el);
    }
    el.querySelectorAll('[data-set-tab]').forEach(function (btn) {
      btn.classList.toggle('on', btn.dataset.setTab === settingsTab);
    });
  }

  function bindTabs(el) {
    el.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-set-tab]');
      if (!btn) return;
      commitPendingName();
      const tab = btn.dataset.setTab;
      settingsTab = tab === 'moments' || tab === 'relay' || tab === 'identity' || tab === 'status' ? tab : 'reply';
      el.scrollTop = 0;
      paintSettings(el);
    });
  }

  function buildSettings(el) {
    settingsTab = 'identity';
    el.innerHTML = tabsHtml() + '<div id="set-view"></div>';
    /* 面板元素会复用：事件只绑一次，避免重复打开设置后开关被点两次抵消 */
    if (!el.dataset.settingsBound) {
      el.dataset.settingsBound = '1';
      bindIdentity(el);
      bindReply(el);
      bindRelay(el);
      bindMoments(el);
      bindStatus(el);
      bindTabs(el);
    }
    paintSettings(el);
  }

  /* 自动轮换把名字 / 头像写进同一个键；设置面板开着就顺手翻新一下 */
  window.addEventListener('yanio:identity', function () {
    if (identityEl && H.current === 'settings') syncIdentity(identityEl);
  });
  window.addEventListener('storage', function (e) {
    if (e && e.key === STYLE_KEY && identityEl && H.current === 'settings') syncIdentity(identityEl);
  });

  /* 自动换形象：每 30 秒看一次有没有到点；回到页面时也补一次 */
  setInterval(tickSwap, 30000);
  setTimeout(tickSwap, 1500);
  window.addEventListener('focus', tickSwap);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) tickSwap();
  });

  H.register('settings', { title: '设置', build: buildSettings });
})();
