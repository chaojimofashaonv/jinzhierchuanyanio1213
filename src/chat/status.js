/* ============================================================
   联系人状态：聊天状态 + 心情状态（两张独立字卡库）
   - 系统预设字卡 + 自行添加字卡一起参与随机
   - 状态按联系人独立保存，不随页面刷新重置
   - 只有超过持续时间后才重新抽取
   ============================================================ */
(function(){
  "use strict";

  var CONTACT_ID = 'ta';
  var CHAT_KEY = 'yanio.status.chat.cards.v1';
  var MOOD_KEY = 'yanio.status.mood.cards.v1';
  var STATE_KEY = 'yanio.status.state.v1';
  var STATUS_DISABLED_KEY = 'yanio.status.disabled.v1';

  /* ---------- 系统预设：聊天状态 ---------- */
  var CHAT_PRESETS = [
    { text: '在线', tone: 'online', weight: 50 },
    { text: '刚刚在线', tone: 'justnow', weight: 5 },
    { text: '正在上线', tone: 'connecting', weight: 0 },
    { text: '重新连接中', tone: 'connecting', weight: 0 },
    { text: '忙碌', tone: 'busy', weight: 10 },
    { text: '请勿打扰', tone: 'dnd', weight: 5 },
    { text: '暂时离开', tone: 'away', weight: 10 },
    { text: '稍后回复', tone: 'later', weight: 5 },
    { text: '休息中', tone: 'rest', weight: 8 },
    { text: '隐身', tone: 'invisible', weight: 3 },
    { text: '离线', tone: 'offline', weight: 4 }
  ].map(function(c, i){
    c.id = 'sys-chat-' + i;
    c.system = true;
    return c;
  });

  /* ---------- 系统预设：心情状态 ---------- */
  var MOOD_GROUPS = [
    ['开心愉快', [['😊','开心'], ['😄','高兴'], ['🥰','愉快'], ['🤩','兴奋'], ['😆','快乐'], ['💕','满足'], ['🎉','惊喜'], ['☀️','幸福']]],
    ['甜蜜心动', [['💗','心动'], ['🥰','甜蜜'], ['☺️','害羞'], ['💭','想念'], ['💓','期待'], ['💞','温柔'], ['❤️','眷恋'], ['💘','爱意满满']]],
    ['平静放松', [['😌','平静'], ['🌷','安心'], ['🍃','放松'], ['☕','悠闲'], ['💤','慵懒'], ['🌤️','惬意'], ['🤍','宁静'], ['🌙','安稳']]],
    ['活泼有趣', [['😏','调皮'], ['⚡','活跃'], ['🤔','好奇'], ['✨','兴致勃勃'], ['😜','淘气'], ['😎','得意'], ['🐾','俏皮'], ['🌟','精神不错']]],
    ['低落情绪', [['😔','失落'], ['😢','难过'], ['🥺','委屈'], ['🌧️','低落'], ['😕','郁闷'], ['🌫️','惆怅'], ['💧','伤心'], ['🫥','孤单']]],
    ['疲惫状态', [['😴','疲惫'], ['🥱','困倦'], ['💤','想睡'], ['😪','没精神'], ['🛌','懒洋洋'], ['😵','迷迷糊糊'], ['🌙','有些累']]],
    ['其他情绪', [['😳','紧张'], ['🙈','害羞'], ['🤷','犹豫'], ['😮','惊讶'], ['😑','无聊'], ['🫧','发呆'], ['😣','烦躁'], ['📖','专注']]]
  ];

  var MOOD_PRESETS = [];
  MOOD_GROUPS.forEach(function(group, gi){
    group[1].forEach(function(m, mi){
      MOOD_PRESETS.push({
        id: 'sys-mood-' + gi + '-' + mi,
        text: m[1],
        emoji: m[0],
        group: group[0],
        system: true
      });
    });
  });

  var status = document.getElementById('status');
  var sheet = null;
  var meSheet = null;
  var requestSheet = null;
  var lastAutoId = '';
  var noteShown = '';
  var POV = /(?:^|[?&])pov=ta(?:&|$)/.test(location.search);
  var ME_ID = 'me';
  /* 真实预览：照常渲染当前状态，但绝不改写状态存储 */
  var PREVIEW = !!window.YANIO_PREVIEW;

  function readJSON(key, fallback){
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch(e) { return fallback; }
  }
  function writeJSON(key, value){
    if(PREVIEW) return false;
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch(e){
      try { console.warn('[yanio] 状态写入失败', key, e); } catch(err) {}
      return false;
    }
  }
  function weightNum(v, def){
    var n = Number(v);
    var fallback = def == null ? 1 : def;
    if(!isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  }
  function customList(key){
    var list = readJSON(key, []);
    return Array.isArray(list) ? list.filter(function(c){
      return c && typeof c.text === 'string' && c.text.trim();
    }) : [];
  }

  /* ---------- 合并系统预设与自定义字卡 ---------- */
  function statusDisabled(){
    var d = readJSON(STATUS_DISABLED_KEY, {});
    return d && typeof d === 'object' ? d : {};
  }
  /* 整组关闭时看例外启用白名单；预设与自定义同规则（与桌面字卡库一致） */
  function cardOff(dis, gKey, mapKey, onKey, c){
    if(dis[gKey]) return !(dis[onKey] && dis[onKey][c.id]);
    return !!(dis[mapKey] && dis[mapKey][c.id]);
  }

  function allChatCards(){
    var dis = statusDisabled();
    var out = CHAT_PRESETS.filter(function(c){ return !cardOff(dis, 'chatGroup', 'chatCards', 'chatOn', c); }).map(function(c){
      var map = (dis.chatWeights && typeof dis.chatWeights === 'object') ? dis.chatWeights : {};
      var w = Object.prototype.hasOwnProperty.call(map, String(c.id)) ? weightNum(map[String(c.id)], weightNum(c.weight, 5)) : weightNum(c.weight, 5);
      return Object.assign({}, c, { weight: w });
    });
    var seen = {};
    out.forEach(function(c){ seen[c.text] = 1; });
    customList(CHAT_KEY).forEach(function(c, i){
      var text = String(c.text).trim().slice(0, 12);
      if(!text || seen[text]) return;
      var card = {
        id: String(c.id || ('cus-chat-' + i)),
        text: text,
        tone: c.tone || 'online',
        weight: weightNum(c.weight, 5),
        custom: true
      };
      if(cardOff(dis, 'chatGroup', 'chatCards', 'chatOn', card)) return;
      seen[text] = 1;
      out.push(card);
    });
    return out;
  }
  function allMoodCards(){
    var dis = statusDisabled();
    var out = MOOD_PRESETS.filter(function(c){ return !cardOff(dis, 'moodGroup', 'moodCards', 'moodOn', c); }).map(function(c){
      var map = (dis.moodWeights && typeof dis.moodWeights === 'object') ? dis.moodWeights : {};
      var w = Object.prototype.hasOwnProperty.call(map, String(c.id)) ? weightNum(map[String(c.id)], 1) : 1;
      return Object.assign({}, c, { weight: w });
    });
    var seen = {};
    out.forEach(function(c){ seen[c.emoji + '|' + c.text] = 1; });
    customList(MOOD_KEY).forEach(function(c, i){
      var text = String(c.text).trim().slice(0, 8);
      var emoji = String(c.emoji || '💬').trim().slice(0, 4) || '💬';
      if(!text || seen[emoji + '|' + text]) return;
      var card = {
        id: String(c.id || ('cus-mood-' + i)),
        text: text,
        emoji: emoji,
        group: c.group || '自定义',
        weight: weightNum(c.weight, 1),
        custom: true
      };
      if(cardOff(dis, 'moodGroup', 'moodCards', 'moodOn', card)) return;
      seen[emoji + '|' + text] = 1;
      out.push(card);
    });
    return out;
  }

  function findCard(list, id){
    if(id == null || id === '') return null;
    var key = String(id);
    for(var i = 0; i < list.length; i++){ if(String(list[i].id) === key) return list[i]; }
    return null;
  }
  function pickChat(list){
    var pool = list.filter(function(c){ return Number(c.weight) > 0; });
    if(!pool.length) return { id: 'fallback-chat', text: '在线', tone: 'online', weight: 1 };
    var total = pool.reduce(function(n, c){ return n + Number(c.weight); }, 0);
    var r = Math.random() * total;
    for(var i = 0; i < pool.length; i++){
      r -= Number(pool[i].weight);
      if(r < 0) return pool[i];
    }
    return pool[pool.length - 1];
  }
  function pickMood(list){
    if(!list.length) return { id: 'fallback-mood', text: '平静', emoji: '😌', group: '', system: true };
    var pool = list.filter(function(c){ return Number(c.weight == null ? 1 : c.weight) > 0; });
    if(!pool.length) return { id: 'fallback-mood', text: '平静', emoji: '😌', group: '', system: true };
    var total = pool.reduce(function(n, c){ return n + Number(c.weight == null ? 1 : c.weight); }, 0);
    var r = Math.random() * total;
    for(var i = 0; i < pool.length; i++){
      r -= Number(pool[i].weight == null ? 1 : pool[i].weight);
      if(r < 0) return pool[i];
    }
    return pool[pool.length - 1];
  }
  function randInt(min, max){
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  /* ---------- 我的状态（梦女） ---------- */
  function readChatDoc(){
    try {
      var d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null');
      return d && Array.isArray(d.messages) ? d : null;
    } catch(e) { return null; }
  }
  function notifyMe(){
    try { document.dispatchEvent(new CustomEvent('yanio-status-me')); } catch(e) {}
  }
  function cleanEmoji(v){
    return Array.from(String(v || '💬')).slice(0, 8).join('');
  }
  function meInfo(){
    var all = readJSON(STATE_KEY, {});
    if(!all || typeof all !== 'object') all = {};
    var me = all[ME_ID] && typeof all[ME_ID] === 'object' ? all[ME_ID] : {};
    var dirty = false;
    if(!me.chat || !me.chat.text){
      var c = pickChat(allChatCards());
      me.chat = { id: c.id, text: c.text, tone: c.tone, at: Date.now(), until: 0, by: 'default' };
      dirty = true;
    }
    if(!me.mood || !me.mood.text){
      var m = pickMood(allMoodCards());
      me.mood = { id: m.id, text: m.text, emoji: m.emoji, at: Date.now(), until: 0, by: 'default' };
      dirty = true;
    }
    if(dirty){ all[ME_ID] = me; writeJSON(STATE_KEY, all); }
    return { chat: me.chat, mood: me.mood, state: me };
  }
  function setMeChat(card){
    var all = readJSON(STATE_KEY, {}) || {};
    var me = all[ME_ID] && typeof all[ME_ID] === 'object' ? all[ME_ID] : {};
    me.chat = {
      id: String(card.id || ''),
      text: String(card.text || '在线').slice(0, 24),
      tone: card.tone || 'online',
      at: Date.now(), until: 0, by: card.by || 'me'
    };
    all[ME_ID] = me;
    var ok = writeJSON(STATE_KEY, all);
    notifyMe();
    return ok;
  }
  function setMeMood(card){
    var all = readJSON(STATE_KEY, {}) || {};
    var me = all[ME_ID] && typeof all[ME_ID] === 'object' ? all[ME_ID] : {};
    me.mood = {
      id: String(card.id || ''),
      text: String(card.text || '').slice(0, 24),
      emoji: cleanEmoji(card.emoji),
      at: Date.now(), until: 0, by: card.by || 'me'
    };
    all[ME_ID] = me;
    var ok = writeJSON(STATE_KEY, all);
    notifyMe();
    return ok;
  }
  function setMe(chat, mood){
    var all = readJSON(STATE_KEY, {}) || {};
    var me = all[ME_ID] && typeof all[ME_ID] === 'object' ? all[ME_ID] : {};
    if(chat){
      me.chat = {
        id: chat.id || '',
        text: String(chat.text || '在线').slice(0, 24),
        tone: chat.tone || 'online',
        at: Date.now(), until: 0, by: chat.by || 'me'
      };
    }
    if(mood){
      me.mood = {
        id: mood.id || '',
        text: String(mood.text || '').slice(0, 24),
        emoji: cleanEmoji(mood.emoji),
        at: Date.now(), until: 0, by: mood.by || 'me'
      };
    }
    all[ME_ID] = me;
    writeJSON(STATE_KEY, all);
    notifyMe();
  }
  function renderMe(el){
    if(!el) return;
    var info = meInfo();
    el.innerHTML = '';
    el.appendChild(dotFor(info.chat.tone));
    var t = document.createElement('span');
    t.className = 'st-chat';
    t.textContent = info.chat.text;
    el.appendChild(t);
    el.appendChild(document.createTextNode(' '));
    var mood = document.createElement('span');
    mood.className = 'st-mood';
    var emoji = document.createElement('span');
    emoji.className = 'st-emoji';
    emoji.textContent = info.mood.emoji;
    var mt = document.createElement('span');
    mt.className = 'st-mood-text';
    mt.textContent = info.mood.text;
    mood.appendChild(emoji);
    mood.appendChild(mt);
    el.appendChild(mood);
  }

  /* ---------- 梦角主动换我的状态 ---------- */
  function autoCfg(){
    return (window.Y && window.Y.statusConfig) ? window.Y.statusConfig.load()
      : { enabled: true, directProb: 15, requestProb: 25, cooldownMin: 30 };
  }
  function directChange(){
    var c = pickChat(allChatCards());
    var m = pickMood(allMoodCards());
    setMe(Object.assign({}, c, { by: 'ta' }), Object.assign({}, m, { by: 'ta' }));
    var chatEl = document.getElementById('chat');
    var typing = document.getElementById('typing');
    var noteText = '梦角把你的状态改成了：' + c.text + ' · ' + m.emoji + m.text;
    if(chatEl){
      var line = document.createElement('div');
      line.className = 'sys-line status-note';
      var span = document.createElement('span');
      span.textContent = noteText;
      line.appendChild(span);
      chatEl.insertBefore(line, typing);
    }
    try {
      var all = readJSON(STATE_KEY, {}) || {};
      all.statusNote = { text: noteText, at: Date.now() };
      writeJSON(STATE_KEY, all);
    } catch(e) {}
  }
  function renderStatusNote(){
    if(POV) return;
    var all = readJSON(STATE_KEY, {});
    var note = all && all.statusNote;
    if(!note || !note.text) return;
    if(Date.now() - (Number(note.at) || 0) > 24 * 3600e3){
      delete all.statusNote;
      writeJSON(STATE_KEY, all);
      return;
    }
    var key = String(note.at);
    if(noteShown === key) return;
    var chatEl = document.getElementById('chat');
    var typing = document.getElementById('typing');
    if(!chatEl) return;
    var line = document.createElement('div');
    line.className = 'sys-line status-note';
    var span = document.createElement('span');
    span.textContent = note.text;
    line.appendChild(span);
    chatEl.insertBefore(line, typing);
    noteShown = key;
  }
  function showRequest(){
    if(PREVIEW) return;
    if(!requestSheet) requestSheet = buildRequest();
    requestSheet.hidden = false;
  }
  function chatVisible(){
    try {
      var fe = window.frameElement;
      if(fe && (fe.offsetParent === null || fe.getBoundingClientRect().width === 0)) return false;
    } catch(e) {}
    var chatEl = document.getElementById('chat');
    return !!(chatEl && chatEl.getBoundingClientRect().width > 0 && !document.hidden);
  }
  function checkAuto(){
    if(POV) return;
    if(!chatVisible()) return;
    var cfg = autoCfg();
    if(!cfg.enabled) return;
    var doc = readChatDoc();
    if(!doc) return;
    var list = doc.messages || [];
    var last = list[list.length - 1];
    if(!last || last.from !== 'ta' || last.viaPhone || last.id === lastAutoId) return;
    lastAutoId = last.id;
    var all = readJSON(STATE_KEY, {}) || {};
    var now = Date.now();
    if(all.autoAt && now - all.autoAt < cfg.cooldownMin * 60000) return;
    all.autoAt = now;
    writeJSON(STATE_KEY, all);
    var r = Math.random() * 100;
    if(r < cfg.directProb) directChange();
    else if(r < cfg.directProb + cfg.requestProb) showRequest();
  }

  /* ---------- 读取 / 续期状态 ---------- */
  function ensure(){
    var now = Date.now();
    var all = readJSON(STATE_KEY, {});
    if(!all || typeof all !== 'object') all = {};
    var cur = all[CONTACT_ID] && typeof all[CONTACT_ID] === 'object' ? all[CONTACT_ID] : {};
    var dirty = false;

    var chats = allChatCards();
    var chat = findCard(chats, cur.chat && cur.chat.id);
    if(!chat || !cur.chat || !cur.chat.until || cur.chat.until <= now){
      chat = pickChat(chats);
      cur.chat = { id: chat.id, at: now, until: now + randInt(10, 60) * 60000 };
      dirty = true;
    }

    var moods = allMoodCards();
    var mood = findCard(moods, cur.mood && cur.mood.id);
    if(!mood || !cur.mood || !cur.mood.until || cur.mood.until <= now){
      mood = pickMood(moods);
      cur.mood = { id: mood.id, at: now, until: now + randInt(20, 120) * 60000 };
      dirty = true;
    }

    if(dirty){
      all[CONTACT_ID] = cur;
      writeJSON(STATE_KEY, all);
    }
    return { state: cur, chat: chat, mood: mood };
  }

  function hm(ts){
    var d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* 联系人昵称 / 我的昵称：以聊天档案为准，回退到外观里的昵称。
     默认昵称（联系人 / 用户 及旧版 言 / 序 / 我）不算改过，直接显示 梦角 / 我。 */
  function isDefaultPeerName(n){
    return !n || n === '联系人' || n === 'TA' || n === 'ta' || n === '梦角' || n === '言';
  }
  function isDefaultMeName(n){
    return !n || n === '用户' || n === '我' || n === '你' || n === '序';
  }
  function displayNames(){
    var d = null, st = null;
    try { d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null'); } catch(e) {}
    try { st = JSON.parse(localStorage.getItem('yanio.chat.style.v1') || 'null'); } catch(e) {}
    var p = (d && d.profile) || {};
    var s = (st && typeof st === 'object') ? st : {};
    var peer = String(p.name || s.peer || '').trim();
    var me = String(p.me || s.me || '').trim();
    return {
      peer: isDefaultPeerName(peer) ? '梦角' : peer,
      me: isDefaultMeName(me) ? '我' : me
    };
  }
  /* 我的状态是谁换的：梦角换的 / 自己换的 */
  function byLine(by, names){
    if(by === 'ta') return names.peer + '为' + names.me + '更换的状态';
    if(by === 'me') return names.me + '更换了状态';
    return '';
  }
  function setByLine(el, text){
    if(!el) return;
    el.textContent = text;
    el.style.display = text ? '' : 'none';
  }

  function dotFor(tone){
    var i = document.createElement('i');
    i.className = 'st-dot tone-' + (tone || 'online');
    return i;
  }

  /* ---------- 顶栏渲染 ---------- */
  function render(){
    if(!status) return;
    if(status.classList.contains('st-typing')) return;
    var info = ensure();
    status.innerHTML = '';
    status.appendChild(dotFor(info.chat.tone));

    var chatText = document.createElement('span');
    chatText.className = 'st-chat';
    chatText.textContent = info.chat.text;
    status.appendChild(chatText);

    status.appendChild(document.createTextNode(' '));

    var mood = document.createElement('span');
    mood.className = 'st-mood';
    var emoji = document.createElement('span');
    emoji.className = 'st-emoji';
    emoji.textContent = info.mood.emoji;
    var moodText = document.createElement('span');
    moodText.className = 'st-mood-text';
    moodText.textContent = info.mood.text;
    mood.appendChild(emoji);
    mood.appendChild(moodText);
    status.appendChild(mood);

    status.setAttribute('aria-label', '联系人状态：' + info.chat.text + '，' + info.mood.emoji + info.mood.text + '。点击查看详情');
  }

  /* ---------- 状态详情 ---------- */
  function escHtml(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function buildSheet(){
    var el = document.createElement('div');
    el.className = 'st-sheet';
    el.hidden = true;
    el.innerHTML =
      '<div class="st-backdrop" data-st-close></div>' +
      '<div class="st-panel" role="dialog" aria-modal="true" aria-label="状态">' +
        '<div class="st-head"><b>状态</b><button class="st-close" type="button" data-st-close aria-label="关闭">×</button></div>' +
        '<div class="st-sec-t">梦角的在线状态</div>' +
        '<div class="st-row"><span class="st-k">聊天状态</span><span class="st-v" id="st-v-chat"></span></div>' +
        '<div class="st-row"><span class="st-k">心情状态</span><span class="st-v" id="st-v-mood"></span></div>' +
        '<div class="st-row"><span class="st-k">聊天状态更新</span><span class="st-v" id="st-v-chat-time"></span></div>' +
        '<div class="st-row"><span class="st-k">心情状态更新</span><span class="st-v" id="st-v-mood-time"></span></div>' +
        '<div class="st-sec-t">我的在线状态</div>' +
        '<div class="st-row"><span class="st-k">聊天状态</span><span class="st-v" id="st-me-chat"></span></div>' +
        '<div class="st-row"><span class="st-k">心情状态</span><span class="st-v" id="st-me-mood"></span></div>' +
        '<div class="st-row"><span class="st-k">聊天状态更新</span><span class="st-vwrap"><span class="st-v" id="st-me-chat-time"></span><span class="st-by" id="st-me-chat-by"></span></span></div>' +
        '<div class="st-row"><span class="st-k">心情状态更新</span><span class="st-vwrap"><span class="st-v" id="st-me-mood-time"></span><span class="st-by" id="st-me-mood-by"></span></span></div>' +
        '<div class="st-note" id="st-note"></div>' +
        '<button class="st-go st-go-me" type="button" id="st-me-edit">更换我的状态</button>' +
        '<button class="st-go ghost" type="button" id="st-go">去字卡库添加 / 管理</button>' +
      '</div>';
    el.addEventListener('click', function(e){
      if(e.target.closest('[data-st-close]')) closeSheet();
    });
    el.querySelector('#st-me-edit').addEventListener('click', function(){
      closeSheet();
      openMeSheet();
    });
    var go = el.querySelector('#st-go');
    go.addEventListener('click', function(){
      closeSheet();
      if(window.parent && window.parent !== window){
        try { window.parent.postMessage('yanio:cards', '*'); } catch(e) {}
      } else {
        location.href = 'index.html';
      }
    });
    (document.getElementById('app') || document.body).appendChild(el);
    return el;
  }

  function openSheet(){
    if(PREVIEW) return;
    if(!sheet) sheet = buildSheet();
    var info = ensure();
    var vChat = sheet.querySelector('#st-v-chat');
    var vMood = sheet.querySelector('#st-v-mood');
    vChat.innerHTML = '';
    vChat.appendChild(dotFor(info.chat.tone));
    vChat.appendChild(document.createTextNode(info.chat.text));
    vMood.textContent = info.mood.emoji + ' ' + info.mood.text;
    sheet.querySelector('#st-v-chat-time').textContent = hm(info.state.chat.at);
    sheet.querySelector('#st-v-mood-time').textContent = hm(info.state.mood.at);

    var me = meInfo();
    var vMeChat = sheet.querySelector('#st-me-chat');
    var vMeMood = sheet.querySelector('#st-me-mood');
    vMeChat.innerHTML = '';
    vMeChat.appendChild(dotFor(me.chat.tone));
    vMeChat.appendChild(document.createTextNode(me.chat.text));
    vMeMood.textContent = me.mood.emoji + ' ' + me.mood.text;

    var names = displayNames();
    sheet.querySelector('#st-me-chat-time').textContent = hm(me.chat.at);
    sheet.querySelector('#st-me-mood-time').textContent = hm(me.mood.at);
    setByLine(sheet.querySelector('#st-me-chat-by'), byLine(me.chat.by, names));
    setByLine(sheet.querySelector('#st-me-mood-by'), byLine(me.mood.by, names));

    var chatCustom = customList(CHAT_KEY).length;
    var moodCustom = customList(MOOD_KEY).length;
    sheet.querySelector('#st-note').textContent =
      '字卡库：聊天状态 ' + allChatCards().length + ' 张 · 心情 ' + allMoodCards().length +
      ' 张，其中自定义 ' + (chatCustom + moodCustom) + ' 张。系统预设和自行添加的字卡一起随机。';
    sheet.hidden = false;
  }
  function closeSheet(){
    if(sheet) sheet.hidden = true;
  }

  /* ---------- 更换我的状态 ---------- */
  function buildMeSheet(){
    var el = document.createElement('div');
    el.className = 'st-sheet';
    el.hidden = true;
    el.innerHTML =
      '<div class="st-backdrop" data-st-me-close></div>' +
      '<div class="st-panel st-panel-me" role="dialog" aria-modal="true" aria-label="更换我的状态">' +
        '<div class="st-head"><b>更换我的状态</b><button class="st-close" type="button" data-st-me-close aria-label="关闭">×</button></div>' +
        '<div class="st-me-preview" id="st-me-preview"></div>' +
        '<div class="st-gt">用梦角的字卡换</div>' +
        '<div class="st-lab">在线状态</div><div class="st-chips" id="st-chat-chips"></div>' +
        '<div class="st-lab">心情</div><div class="st-chips" id="st-mood-chips"></div>' +
        '<div class="st-gt">手动输入</div>' +
        '<div class="st-me-fields">' +
          '<input type="search" class="st-input" id="st-me-chat-in" maxlength="24" placeholder="在线状态，例如：在忙">' +
          '<input type="search" class="st-input" id="st-me-mood-in" maxlength="24" placeholder="心情文字，例如：有点累">' +
          '<input type="search" class="st-input st-emoji-in" id="st-me-emoji-in" maxlength="12" placeholder="表情">' +
        '</div>' +
        '<button class="st-go" type="button" id="st-me-save">保存我的状态</button>' +
      '</div>';
    el.addEventListener('click', function(e){
      if(e.target.closest('[data-st-me-close]')){ closeMeSheet(); return; }
      var cb = e.target.closest('[data-st-chat-card]');
      if(cb){
        var card = findCard(allChatCards(), cb.dataset.stChatCard);
        if(card){ setMeChat(card); renderMeSheet(); }
        return;
      }
      var mb = e.target.closest('[data-st-mood-card]');
      if(mb){
        var mood = findCard(allMoodCards(), mb.dataset.stMoodCard);
        if(mood){ setMeMood(mood); renderMeSheet(); }
        return;
      }
      if(e.target.closest('#st-me-save')){
        var ct = el.querySelector('#st-me-chat-in').value.trim();
        var mt = el.querySelector('#st-me-mood-in').value.trim();
        var em = el.querySelector('#st-me-emoji-in').value.trim() || '💬';
        if(ct) setMeChat({ text: ct, tone: 'online' });
        if(mt) setMeMood({ text: mt, emoji: em });
        closeMeSheet();
      }
    });
    (document.getElementById('app') || document.body).appendChild(el);
    return el;
  }

  function renderMeSheet(){
    if(!meSheet) return;
    var info = meInfo();
    var preview = meSheet.querySelector('#st-me-preview');
    if(preview) renderMe(preview);

    var chatChips = meSheet.querySelector('#st-chat-chips');
    if(chatChips){
      chatChips.innerHTML = allChatCards().map(function(c){
        return '<button class="st-chip' + (String(info.chat.id) === String(c.id) ? ' on' : '') + '" type="button" data-st-chat-card="' + escHtml(c.id) + '">' +
          '<i class="st-dot tone-' + escHtml(c.tone || 'online') + '"></i><span>' + escHtml(c.text) + '</span></button>';
      }).join('');
    }
    var moodChips = meSheet.querySelector('#st-mood-chips');
    if(moodChips){
      moodChips.innerHTML = allMoodCards().map(function(m){
        return '<button class="st-chip mood' + (String(info.mood.id) === String(m.id) ? ' on' : '') + '" type="button" data-st-mood-card="' + escHtml(m.id) + '">' +
          '<span class="st-chip-emoji">' + escHtml(m.emoji) + '</span><span>' + escHtml(m.text) + '</span></button>';
      }).join('');
    }
    var chatIn = meSheet.querySelector('#st-me-chat-in');
    var moodIn = meSheet.querySelector('#st-me-mood-in');
    var emojiIn = meSheet.querySelector('#st-me-emoji-in');
    if(chatIn) chatIn.value = info.chat.text;
    if(moodIn) moodIn.value = info.mood.text;
    if(emojiIn) emojiIn.value = info.mood.emoji;
  }

  function openMeSheet(){
    if(PREVIEW) return;
    if(!meSheet) meSheet = buildMeSheet();
    renderMeSheet();
    meSheet.hidden = false;
  }
  function closeMeSheet(){
    if(meSheet) meSheet.hidden = true;
  }

  /* ---------- 梦角申请我换状态 ---------- */
  function buildRequest(){
    var el = document.createElement('div');
    el.className = 'st-sheet';
    el.hidden = true;
    el.innerHTML =
      '<div class="st-backdrop" data-st-req-close></div>' +
      '<div class="st-panel st-panel-req" role="dialog" aria-modal="true" aria-label="梦角想让你换个状态">' +
        '<div class="st-head"><b>梦角想让你换个状态</b><button class="st-close" type="button" data-st-req-close aria-label="关闭">×</button></div>' +
        '<p class="st-req-p">“换一个嘛，我想知道你现在怎么样。”</p>' +
        '<div class="st-req-actions">' +
          '<button class="st-go ghost" type="button" data-st-req-no>先不用</button>' +
          '<button class="st-go" type="button" data-st-req-yes>好啊，我来换</button>' +
        '</div>' +
      '</div>';
    el.addEventListener('click', function(e){
      if(e.target.closest('[data-st-req-close],[data-st-req-no]')){ el.hidden = true; return; }
      if(e.target.closest('[data-st-req-yes]')){ el.hidden = true; openMeSheet(); }
    });
    (document.getElementById('app') || document.body).appendChild(el);
    return el;
  }

  if(status && !PREVIEW){
    status.addEventListener('click', openSheet);
    status.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        openSheet();
      }
    });
  }
  /* 点击顶栏联系人头像：查看梦角状态 / 更换我的状态 */
  (function bindPeerAvatar(){
    if(PREVIEW) return;
    var ava = document.querySelector('.topbar .peer .avatar');
    if(!ava) return;
    ava.setAttribute('role', 'button');
    ava.setAttribute('tabindex', '0');
    ava.setAttribute('aria-label', '查看联系人和我的状态');
    ava.style.cursor = 'pointer';
    ava.addEventListener('click', function(e){
      e.stopPropagation();
      openSheet();
    });
    ava.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        openSheet();
      }
    });
  })();
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(requestSheet && !requestSheet.hidden){
      e.stopPropagation();
      requestSheet.hidden = true;
      return;
    }
    if(meSheet && !meSheet.hidden){
      e.stopPropagation();
      closeMeSheet();
      return;
    }
    if(sheet && !sheet.hidden){
      e.stopPropagation();
      closeSheet();
    }
  }, true);

  /* 到期自动换一次；未到期不动（预览里不换，避免看到状态自己跳） */
  if(!PREVIEW) setInterval(function(){
    if(status && status.classList.contains('st-typing')) return;
    var all = readJSON(STATE_KEY, {});
    var cur = all && all[CONTACT_ID];
    var now = Date.now();
    if(!cur || !cur.chat || !cur.mood || cur.chat.until <= now || cur.mood.until <= now){
      render();
    }
  }, 30000);
  if(!PREVIEW) document.addEventListener('visibilitychange', function(){
    if(!document.hidden) render();
  });

  /* 梦角每回一条消息后，按设置里的概率直接换我的状态 / 申请我换 */
  document.addEventListener('yanio-chat-persisted', function(){
    if(!PREVIEW) setTimeout(checkAuto, 180);
  });

  window.YanioStatus = {
    render: render,
    ensure: ensure,
    open: openSheet,
    me: meInfo,
    renderMe: renderMe,
    openMe: openMeSheet,
    setMeChat: setMeChat,
    setMeMood: setMeMood,
    direct: directChange,
    request: showRequest
  };
  window.addEventListener('storage', function(e){
    if(e.key === CHAT_KEY || e.key === MOOD_KEY || e.key === STATUS_DISABLED_KEY){
      var all = readJSON(STATE_KEY, {});
      if(all && all[CONTACT_ID]){ delete all[CONTACT_ID].chat; delete all[CONTACT_ID].mood; writeJSON(STATE_KEY, all); }
      render();
    }
    if(e.key === STATE_KEY && sheet && !sheet.hidden) openSheet();
  });
  /* 聊天记录从 IndexedDB 兜底读回后重画一次（昵称以聊天档案为准） */
  window.addEventListener('yanio-chat-hydrated', function(){
    try { render(); renderStatusNote(); } catch(e) {}
  });
  render();
  renderStatusNote();

  /* 兼容旧的在线文案：输入状态结束后回到双状态 */
  window.addEventListener('load', function(){
    if(!status.classList.contains('st-typing')) render();
    renderStatusNote();
  });
})();
