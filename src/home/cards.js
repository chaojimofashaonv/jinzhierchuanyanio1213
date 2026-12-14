/* yanio · 桌面：字卡库 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc, uid = H.uid, hm = H.hm, dayLabel = H.dayLabel, pad = H.pad;
  /* ---------------- 字卡库 ---------------- */
  /* 状态字卡与聊天页共用同一份本地数据：系统预设 + 自行添加 */
  const STATUS_CHAT_KEY = 'yanio.status.chat.cards.v1';
  const STATUS_MOOD_KEY = 'yanio.status.mood.cards.v1';
  const STATUS_CHAT_PRESETS = [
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
  ].map((c, i) => { c.id = 'sys-chat-' + i; c.system = true; return c; });
  const STATUS_MOOD_GROUPS = [
    ['开心愉快', [['😊','开心'], ['😄','高兴'], ['🥰','愉快'], ['🤩','兴奋'], ['😆','快乐'], ['💕','满足'], ['🎉','惊喜'], ['☀️','幸福']]],
    ['甜蜜心动', [['💗','心动'], ['🥰','甜蜜'], ['☺️','害羞'], ['💭','想念'], ['💓','期待'], ['💞','温柔'], ['❤️','眷恋'], ['💘','爱意满满']]],
    ['平静放松', [['😌','平静'], ['🌷','安心'], ['🍃','放松'], ['☕','悠闲'], ['💤','慵懒'], ['🌤️','惬意'], ['🤍','宁静'], ['🌙','安稳']]],
    ['活泼有趣', [['😏','调皮'], ['⚡','活跃'], ['🤔','好奇'], ['✨','兴致勃勃'], ['😜','淘气'], ['😎','得意'], ['🐾','俏皮'], ['🌟','精神不错']]],
    ['低落情绪', [['😔','失落'], ['😢','难过'], ['🥺','委屈'], ['🌧️','低落'], ['😕','郁闷'], ['🌫️','惆怅'], ['💧','伤心'], ['🫥','孤单']]],
    ['疲惫状态', [['😴','疲惫'], ['🥱','困倦'], ['💤','想睡'], ['😪','没精神'], ['🛌','懒洋洋'], ['😵','迷迷糊糊'], ['🌙','有些累']]],
    ['其他情绪', [['😳','紧张'], ['🙈','害羞'], ['🤷','犹豫'], ['😮','惊讶'], ['😑','无聊'], ['🫧','发呆'], ['😣','烦躁'], ['📖','专注']]]
  ];
  const STATUS_MOOD_PRESETS = [];
  STATUS_MOOD_GROUPS.forEach((group, gi) => {
    group[1].forEach((m, mi) => {
      STATUS_MOOD_PRESETS.push({ id: 'sys-mood-' + gi + '-' + mi, text: m[1], emoji: m[0], group: group[0], system: true });
    });
  });

  function statusRead(key){
    try {
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(c => c && typeof c.text === 'string' && c.text.trim()) : [];
    } catch(e) { return []; }
  }
  function statusWrite(key, list){
    try { localStorage.setItem(key, JSON.stringify(list)); } catch(e) {}
  }
  function statusUid(){
    return 'cus-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }
  function statusChatCards(){
    const out = STATUS_CHAT_PRESETS.slice();
    const seen = {};
    STATUS_CHAT_PRESETS.forEach(c => { seen[c.text] = 1; });
    statusRead(STATUS_CHAT_KEY).forEach((c, i) => {
      const text = String(c.text).trim().slice(0, 12);
      if(!text || seen[text]) return;
      seen[text] = 1;
      out.push({ id: c.id || ('cus-chat-' + i), text: text, tone: c.tone || 'online', weight: typeof c.weight === 'number' ? c.weight : 5, custom: true });
    });
    return out;
  }
  function statusMoodCards(){
    const out = STATUS_MOOD_PRESETS.slice();
    const seen = {};
    STATUS_MOOD_PRESETS.forEach(c => { seen[c.emoji + '|' + c.text] = 1; });
    statusRead(STATUS_MOOD_KEY).forEach((c, i) => {
      const text = String(c.text).trim().slice(0, 8);
      const emoji = String(c.emoji || '💬').trim().slice(0, 4) || '💬';
      if(!text || seen[emoji + '|' + text]) return;
      seen[emoji + '|' + text] = 1;
      out.push({ id: c.id || ('cus-mood-' + i), text: text, emoji: emoji, group: '自定义', custom: true });
    });
    return out;
  }

  const STATUS_DISABLED_KEY = 'yanio.status.disabled.v1';

  function statusDisabledState(){
    let d = null;
    try { d = JSON.parse(localStorage.getItem(STATUS_DISABLED_KEY) || '{}'); } catch(e) { d = {}; }
    if(!d || typeof d !== 'object') d = {};
    d.chatCards = d.chatCards && typeof d.chatCards === 'object' ? d.chatCards : {};
    d.moodCards = d.moodCards && typeof d.moodCards === 'object' ? d.moodCards : {};
    d.chatGroup = !!d.chatGroup;
    d.moodGroup = !!d.moodGroup;
    return d;
  }
  function saveStatusDisabled(d){
    try { localStorage.setItem(STATUS_DISABLED_KEY, JSON.stringify(d)); } catch(e) {}
  }
  function materialId(){
    try {
      const c = JSON.parse(localStorage.getItem('yanio.chat.v1'));
      return (c && c.profile && c.profile.id) || 'ta';
    } catch(e) { return 'ta'; }
  }
  function cardText(it){
    if(it == null) return '';
    if(typeof it === 'string') return it;
    return it.text || it.title || it.name || it.note || '';
  }
  function readTextFile(file){
    const U = window.Y && window.Y.util;
    if(U && U.readTextFile) return U.readTextFile(file);
    return new Promise(function(resolve, reject){
      const r = new FileReader();
      r.onload = function(){ resolve(String(r.result || '')); };
      r.onerror = function(){ reject(r.error); };
      r.readAsText(file, 'utf-8');
    });
  }

  function buildCards(el){
    const MAT = window.Y && window.Y.materials;
    const mid = materialId();
    const wrap = document.createElement('div');
    el.appendChild(wrap);

    let src = 'preset';
    let grp = 'cards';
    let app = 'all';
    let catFilter = 'all';
    let query = '';
    let SD = statusDisabledState();
    /* 折叠 / 分组筛选 / 分批显示：只是界面状态，不落存储 */
    const folded = {};
    const groupFilter = {};
    const limits = {};
    const PAGE = 80;
    const PAGE_STEP = 120;
    let renderTotal = 0;

    wrap.innerHTML =
      '<div class="rp-sec rp-page pg-cards">' +
        H.hero('CARDS', '所有会说的话',
          '系统预设与自行添加的字卡都在这里。关掉的字卡不会出现在聊天、顶部栏和查手机里。') +
        '<div class="rp-seg set-tabs" id="lib-src-tabs">' +
          '<button type="button" data-libsrc="preset">系统预设字卡</button>' +
          '<button type="button" data-libsrc="added">自行添加字卡</button>' +
        '</div>' +
        '<div class="rp-jump" id="lib-grp-tabs">' +
          '<button type="button" data-libgrp="cards">聊天</button>' +
          '<button type="button" data-libgrp="top">顶部栏</button>' +
          '<button type="button" data-libgrp="phone">查手机</button>' +
        '</div>' +
        '<div class="lib-apps" id="lib-apps" hidden></div>' +
        '<div class="lib-apps lib-cats" id="lib-cats" hidden></div>' +
        '<div class="lib-search"><input class="id-input" id="lib-q" placeholder="搜一张字卡…" autocomplete="off"><span class="lib-count" id="lib-count"></span></div>' +
        '<div id="lib-body"></div>' +
        '<div class="lib-tools" id="lib-tools"></div>' +
      '</div>';

    const body = $('#lib-body', wrap);
    const tools = $('#lib-tools', wrap);
    const appBar = $('#lib-apps', wrap);
    const catBar = $('#lib-cats', wrap);

    /* IndexedDB 里的图片读完后再画一次，避免刚进页面时缩略图是空的 */
    (function waitMedia(){
      const M = window.Y && window.Y.store && window.Y.store.media;
      if(!M || !M.ready) return;
      M.ready.then(function(){ if(wrap.isConnected) draw(); }, function(){});
    })();

    function statusGroupOff(kind){ return kind === 'chat' ? SD.chatGroup : SD.moodGroup; }
    function statusCardOff(kind, id){ return !!(kind === 'chat' ? SD.chatCards[id] : SD.moodCards[id]); }
    function statusOff(kind, c){
      if(!c.system) return false;
      return statusGroupOff(kind) || statusCardOff(kind, c.id);
    }
    function match(text){ return !query || String(text == null ? '' : text).toLowerCase().indexOf(query) >= 0; }
    function catShort(path){ return MAT ? String(MAT.pathLabel(path) || path).split(' · ').pop() : path; }
    function isChatImageCat(path){ return path === 'import.图片' || path === 'import.表情包'; }
    function isPhoneImageCat(path){ return String(path || '').indexOf('photos.') === 0; }
    /* 上传的图片存在 IndexedDB（mref:），列表里要先换成可显示的地址 */
    function imgSrc(ref){
      const src = String(ref || '');
      if(src.indexOf('mref:') !== 0) return src;
      const M = window.Y && window.Y.store && window.Y.store.media;
      return M ? (M.src(src) || '') : '';
    }
    function urlName(raw){
      if(/^data:image\//i.test(raw)) return '粘贴的图片';
      try {
        const u = new URL(raw, location.href);
        const seg = decodeURIComponent((u.pathname.split('/').filter(Boolean).pop() || '').replace(/\.[a-z0-9]{1,6}$/i, ''));
        return (seg || u.hostname || '网络图片').slice(0, 40);
      } catch(e){ return '网络图片'; }
    }
    function linkUrls(raw){
      const out = [];
      String(raw || '').split(/[\s，、]+/).forEach(function(x){
        const u = x.trim().replace(/^[<"'（(]+|[>"'）)]+$/g, '');
        if(!u || !/^(https?:\/\/|data:image\/)/i.test(u)) return;
        if(out.indexOf(u) < 0) out.push(u);
      });
      return out.slice(0, 200);
    }
    function linkBoxHtml(scope){
      return '<div class="link-import" data-link-box data-link-scope="' + scope + '" hidden>' +
        '<h4>批量链接导入图片</h4>' +
        '<textarea class="id-input" data-link-urls rows="3" spellcheck="false" placeholder="每行一个图片链接，支持 http(s) 与 data:image"></textarea>' +
        '<div class="add-row"><span class="rp-hint add-note">链接会保存成图片字卡，聊天和查手机里直接显示。</span>' +
        '<button class="id-btn" type="button" data-add="links" data-link-scope="' + scope + '">导入链接</button></div></div>';
    }
    function syncLinkBoxes(){
      wrap.querySelectorAll('[data-link-box]').forEach(function(box){
        const scope = box.dataset.linkScope;
        const sel = $('#' + (scope === 'cards' ? 'add-card-cat' : 'add-phone-cat'), wrap);
        const path = sel ? sel.value : '';
        box.hidden = !(scope === 'cards' ? isChatImageCat(path) : isPhoneImageCat(path));
      });
      wrap.querySelectorAll('[data-img-tools]').forEach(function(box){
        const sel = $('#add-card-cat', wrap);
        box.hidden = !(sel && isChatImageCat(sel.value));
      });
    }
    function importLinks(scope){
      if(!MAT) return;
      const sel = $('#' + (scope === 'cards' ? 'add-card-cat' : 'add-phone-cat'), wrap);
      const box = wrap.querySelector('[data-link-box][data-link-scope="' + scope + '"]');
      const ta = box ? box.querySelector('[data-link-urls]') : null;
      if(!sel || !ta) return;
      const path = sel.value;
      const urls = linkUrls(ta.value);
      if(!(scope === 'cards' ? isChatImageCat(path) : isPhoneImageCat(path))){ H.toast('先选一个图片分类'); return; }
      if(!urls.length){ H.toast('没有识别到图片链接'); ta.focus(); return; }
      const seen = {};
      MAT.imported(mid, path).forEach(function(x){ if(x && x.src) seen[x.src] = 1; });
      let added = 0;
      urls.forEach(function(u){
        if(seen[u]) return;
        seen[u] = 1;
        const name = urlName(u);
        if(scope === 'cards') MAT.addText(mid, path, { text: name, src: u, media: path.split('.')[1] || '图片' });
        else MAT.addText(mid, path, { name: name, note: '', src: u });
        added++;
      });
      if(added){
        const d = MAT.load(mid);
        d.imports.push({ name: MAT.pathLabel(path) + ' · 链接图片', count: added, at: Date.now() });
        d.imports = d.imports.slice(-40);
        MAT.save(mid);
      }
      catFilter = path;
      draw();
      H.toast(added ? '已导入 ' + added + ' 张图片' : '这些链接已经在分类里了');
    }
    function switchHtml(on, attrs, label){
      return '<button class="rp-switch small' + (on ? ' on' : '') + '" type="button" ' + attrs +
        ' role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + esc(label) + '"><i></i></button>';
    }
    /* 分组头：跟「设置」的分组标题同一套（编号 + 衬线小标题 + 细线 + 开关） */
    let secNo = 0;
    function secHead(label, count, ctrl){
      secNo += 1;
      return '<header class="rp-gt lib-gt"><i class="lib-chev"></i>' +
        '<span>' + pad(secNo) + '</span><b>' + esc(label) + '</b>' +
        '<em class="lib-gcount">' + esc(count) + '</em>' +
        '<i class="lib-hair"></i>' + (ctrl || '') + '</header>';
    }
    /* 分组 / 折叠 / 分批：超大分类（几千张）先只画一页，避免卡顿 */
    function groupOfItem(it){
      return it && typeof it === 'object' && it.group ? String(it.group).trim() : '';
    }
    function groupBuckets(list){
      const map = {};
      const order = [];
      list.forEach(function(it){
        const name = groupOfItem(it) || '未分组';
        if(!map[name]){ map[name] = 0; order.push(name); }
        map[name]++;
      });
      return order.map(function(name){ return { name: name, count: map[name] }; });
    }
    function groupChips(path, buckets, total, current){
      if(buckets.length < 2) return '';
      return '<div class="lib-apps lib-groups">' +
        [{ name: 'all', count: total }].concat(buckets).map(function(b){
          return '<button class="lib-app' + ((current || 'all') === b.name ? ' on' : '') + '" type="button" ' +
            'data-gpath="' + esc(path) + '" data-gname="' + esc(b.name) + '">' +
            esc(b.name === 'all' ? '全部' : b.name) + ' · ' + b.count + '</button>';
        }).join('') +
        '</div>';
    }
    function shownLimit(path){ return limits[path] || PAGE; }
    function notifyStatus(){
      try { if(window.YanioStatus) window.YanioStatus.render(); } catch(e) {}
      try {
        const cf = document.getElementById('chat-frame');
        if(cf && cf.contentWindow && cf.contentWindow.YanioStatus) cf.contentWindow.YanioStatus.render();
      } catch(e) {}
    }

    /* ---------------- 顶部栏 ---------------- */
    function statusRow(kind, c, added){
      const off = added ? false : statusOff(kind, c);
      const badge = added ? '自定义' : (kind === 'chat'
        ? (c.weight > 0 ? c.weight + '%' : '过渡')
        : (c.group || '自定义'));
      const lead = kind === 'chat'
        ? '<i class="st-dot tone-' + esc(c.tone || 'online') + '"></i>'
        : '<span class="st-emoji">' + esc(c.emoji || '💬') + '</span>';
      const action = added
        ? '<button class="st-del" type="button" data-delstatus="' + esc(c.id) + '" data-kind="' + kind + '" aria-label="删除这张字卡">×</button>'
        : switchHtml(!off, 'data-libsc="' + esc(c.id) + '" data-kind="' + kind + '"', off ? '启用这张字卡' : '关闭这张字卡');
      return '<div class="rp-card lib-card st-card' + (off ? ' off' : '') + '">' + lead +
        '<p>' + esc(c.text) + '</p><span class="st-badge">' + esc(badge) + '</span>' + action + '</div>';
    }

    function statusSection(kind, label, list, added){
      const gOff = added ? false : statusGroupOff(kind);
      const items = list.filter(function(c){ return match(c.text); });
      let on = list.length;
      if(!added) on = list.filter(function(c){ return !(gOff || statusCardOff(kind, c.id)); }).length;
      const rows = items.map(function(c){ return statusRow(kind, c, added); }).join('');
      const count = added ? (list.length + ' 张') : (gOff ? '已关闭' : (on + ' / ' + list.length + ' 启用'));
      const key = 'status:' + kind;
      renderTotal += items.length;
      return '<section class="rp-group lib-cat' + (gOff ? ' off' : '') + (folded[key] ? ' folded' : '') + '" data-fold="' + key + '">' +
        secHead(label, count, added ? '' : switchHtml(!gOff, 'data-libsg="' + kind + '"', gOff ? '启用整组' : '关闭整组')) +
        '<div class="lib-cat-list">' + (rows || '<div class="lib-empty">还没有字卡。</div>') + '</div>' +
        '</section>';
    }

    function addTopHtml(){
      return '<div class="rp-card add-card">' +
        '<div class="rp-top"><span class="rp-name">添加字卡</span><span class="rp-badge">状态 / 心情</span></div>' +
        '<div class="rp-fields">' +
          '<div class="add-row"><input class="id-input" id="add-chat" maxlength="12" placeholder="例如：开会中">' +
          '<button class="id-btn" type="button" data-add="chat">添加状态</button></div>' +
        '</div>' +
        '<div class="rp-line col">' +
          '<span class="rp-k">心情<small>一个 emoji + 一个词</small></span>' +
          '<div class="add-row"><input class="id-input st-emoji-input" id="add-emoji" maxlength="4" placeholder="😊">' +
          '<input class="id-input" id="add-mood" maxlength="8" placeholder="例如：放空">' +
          '<button class="id-btn" type="button" data-add="mood">添加</button></div>' +
        '</div>' +
        '</div>';
    }

    function statusWanted(kind){
      const path = kind === 'chat' ? 'status.聊天状态' : 'status.心情';
      return catFilter === 'all' || catFilter === path;
    }

    function topHtml(){
      const chat = statusWanted('chat')
        ? statusSection('chat', '聊天状态', src === 'added' ? statusRead(STATUS_CHAT_KEY) : STATUS_CHAT_PRESETS, src === 'added')
        : '';
      const mood = statusWanted('mood')
        ? statusSection('mood', '心情', src === 'added' ? statusRead(STATUS_MOOD_KEY) : STATUS_MOOD_PRESETS, src === 'added')
        : '';
      return chat + mood + (src === 'added' ? addTopHtml() : '');
    }

    /* ---------------- 查手机 ---------------- */
    function phoneCats(){
      return MAT ? MAT.categories('phone') : [];
    }

    function phoneRow(path, it, added, groupOff){
      const text = cardText(it);
      const off = added ? false : (groupOff || MAT.isCardDisabled(mid, path, it));
      const group = it && typeof it === 'object' && it.group ? it.group : '';
      const thumb = it && typeof it === 'object' && it.src ? '<img class="lib-thumb" src="' + esc(imgSrc(it.src)) + '" alt="">' : '';
      const action = added
        ? '<button class="st-del" type="button" data-delphone="1" data-path="' + esc(path) + '" data-id="' + esc(it && it.id || '') + '" data-text="' + esc(text) + '" aria-label="删除这张字卡">×</button>'
        : switchHtml(!off, 'data-libpc="1" data-path="' + esc(path) + '" data-text="' + esc(text) + '"', off ? '启用这张字卡' : '关闭这张字卡');
      return '<div class="rp-card lib-card' + (off ? ' off' : '') + '">' + thumb +
        (group ? '<span class="st-badge lib-group">' + esc(group) + '</span>' : '') +
        '<p>' + esc(text) + '</p>' + action + '</div>';
    }

    function phoneSection(cat, added, showEmpty){
      const all = added ? MAT.imported(mid, cat.path) : (MAT.builtin(cat.path) || []);
      const buckets = added ? groupBuckets(all) : [];
      let gf = added ? (groupFilter[cat.path] || 'all') : 'all';
      if(added && gf !== 'all' && !buckets.some(function(b){ return b.name === gf; })){
        gf = 'all';
        groupFilter[cat.path] = 'all';
      }
      const scoped = (added && gf !== 'all')
        ? all.filter(function(it){ return (groupOfItem(it) || '未分组') === gf; })
        : all;
      const items = scoped.filter(function(it){ return match(cardText(it)); });
      if(!items.length && !showEmpty && gf === 'all') return '';
      const key = cat.path;
      const gOff = added ? false : MAT.isGroupDisabled(mid, cat.path);
      let on = all.length;
      if(!added) on = all.filter(function(it){ return !gOff && !MAT.isCardDisabled(mid, cat.path, it); }).length;
      let count;
      if(added) count = (gf !== 'all' ? items.length + ' / ' + all.length : all.length) + ' 张';
      else count = !all.length ? '0 张' : (gOff ? '已关闭' : (on + ' / ' + all.length + ' 启用'));
      const limit = shownLimit(key);
      const shown = items.slice(0, limit);
      const more = items.length - shown.length;
      const rows = shown.map(function(it){ return phoneRow(cat.path, it, added, gOff); }).join('');
      const moreHtml = more > 0
        ? '<button class="id-btn lib-more" type="button" data-more="' + esc(key) + '">显示更多（还有 ' + more + ' 张）</button>'
        : '';
      renderTotal += items.length;
      return '<section class="rp-group lib-cat' + (gOff ? ' off' : '') + (folded[key] ? ' folded' : '') + '" data-fold="' + esc(key) + '">' +
        secHead(catShort(cat.path), count, (added || !all.length) ? '' : switchHtml(!gOff, 'data-libpg="' + esc(cat.path) + '"', gOff ? '启用整组' : '关闭整组')) +
        (added ? groupChips(cat.path, buckets, all.length, gf) : '') +
        '<div class="lib-cat-list">' + (rows || '<div class="lib-empty">还没有字卡。</div>') + moreHtml + '</div></section>';
    }

    function addPhoneHtml(cats){
      if(!cats.length) return '';
      const opts = cats.map(function(c){
        return '<option value="' + esc(c.path) + '">' + esc(MAT.pathLabel(c.path)) + '</option>';
      }).join('');
      return '<div class="rp-card add-card"><div class="rp-top"><span class="rp-name">添加查手机字卡</span>' +
        '<span class="rp-badge">' + cats.length + ' 个分类</span></div>' +
        '<div class="rp-fields">' +
          '<select class="id-input" id="add-phone-cat">' + opts + '</select>' +
          '<textarea class="id-input" id="add-phone-text" rows="2" maxlength="180" placeholder="写一条内容…"></textarea>' +
          '<div class="add-row"><span class="rp-hint add-note" id="add-phone-hint"></span>' +
          '<button class="id-btn" type="button" data-add="phone">添加</button></div>' +
        '</div>' + linkBoxHtml('phone') + '</div>';
    }

    function phoneHtml(){
      if(!MAT) return '<div class="lib-empty">字卡数据模块没有加载。</div>';
      let cats = phoneCats();
      if(app !== 'all') cats = cats.filter(function(c){ return MAT.appOf(c.path) === app; });
      const formCats = cats.slice();
      if(catFilter !== 'all') cats = cats.filter(function(c){ return c.path === catFilter; });
      let html = '';
      if(src === 'added'){
        cats.forEach(function(c){ html += phoneSection(c, true); });
        if(!html) html = '<div class="lib-empty">还没有导入的字卡。<br>点下面的「导入 JSON」试试。</div>';
        html += addPhoneHtml(formCats);
      } else {
        cats.forEach(function(c){ html += phoneSection(c, false); });
        if(!html) html = '<div class="lib-empty">这个应用下还没有字卡。</div>';
      }
      return html;
    }

    /* ---------------- 聊天字卡 ---------------- */
    function cardCats(){
      return MAT ? MAT.categories('cards') : [];
    }

    function addCardsHtml(cats){
      if(!cats.length) return '';
      const pick = cats.some(function(c){ return c.path === catFilter; }) ? catFilter : '';
      const opts = cats.map(function(c){
        return '<option value="' + esc(c.path) + '"' + (c.path === pick ? ' selected' : '') + '>' + esc(MAT.pathLabel(c.path)) + '</option>';
      }).join('');
      return '<div class="rp-card add-card"><div class="rp-top"><span class="rp-name">添加聊天字卡</span>' +
        '<span class="rp-badge">文字 / 图片</span></div>' +
        '<div class="rp-fields">' +
          '<select class="id-input" id="add-card-cat">' + opts + '</select>' +
          '<textarea class="id-input" id="add-card-text" rows="2" maxlength="180" placeholder="写一张字卡…"></textarea>' +
          '<div class="add-row"><span class="rp-hint add-note">文字字卡直接添加；图片可以本地上传，也可以批量粘贴链接。</span>' +
          '<button class="id-btn" type="button" data-add="cards">添加</button></div>' +
        '</div>' +
        '<div class="add-row img-tools" data-img-tools hidden>' +
          '<label class="id-btn">上传图片<input type="file" id="add-card-file" accept="image/*" multiple hidden></label>' +
          '<span class="rp-hint add-note">可多选，图片会压缩后存在本机。</span>' +
        '</div>' +
        linkBoxHtml('cards') + '</div>';
    }

    function cardsHtml(){
      if(!MAT) return '<div class="lib-empty">字卡数据模块没有加载。</div>';
      const allCats = cardCats();
      const cats = catFilter === 'all' ? allCats : allCats.filter(function(c){ return c.path === catFilter; });
      const showEmpty = !query;
      let html = '';
      if(src === 'added'){
        cats.forEach(function(c){ html += phoneSection(c, true, showEmpty); });
        html += addCardsHtml(allCats);
      } else {
        cats.forEach(function(c){ html += phoneSection(c, false, showEmpty); });
      }
      return html;
    }

    /* ---------------- 应用筛选 ---------------- */
    function drawAppBar(){
      if(!MAT || grp !== 'phone'){ appBar.hidden = true; appBar.innerHTML = ''; return; }
      appBar.hidden = false;
      const cats = phoneCats();
      const apps = MAT.APP_ORDER.filter(function(a){
        return cats.some(function(c){ return MAT.appOf(c.path) === a; });
      });
      if(app !== 'all' && apps.indexOf(app) < 0) app = 'all';
      appBar.innerHTML = ['all'].concat(apps).map(function(a){
        const label = a === 'all' ? '全部' : MAT.appLabel(a);
        return '<button class="lib-app' + (app === a ? ' on' : '') + '" type="button" data-libapp="' + a + '">' + esc(label) + '</button>';
      }).join('');
    }

    function catChips(){
      if(grp === 'cards'){
        return cardCats().map(function(c){ return { id: c.path, label: catShort(c.path) }; });
      }
      if(grp === 'top'){
        return [
          { id: 'status.聊天状态', label: '聊天状态' },
          { id: 'status.心情', label: '心情' }
        ];
      }
      if(grp === 'phone'){
        if(app === 'all') return [];
        return phoneCats()
          .filter(function(c){ return MAT.appOf(c.path) === app; })
          .map(function(c){ return { id: c.path, label: catShort(c.path) }; });
      }
      return [];
    }

    function drawCatBar(){
      if(!MAT){ catBar.hidden = true; catBar.innerHTML = ''; return; }
      const chips = catChips();
      if(!chips.length){
        catBar.hidden = true;
        catBar.innerHTML = '';
        catFilter = 'all';
        return;
      }
      if(catFilter === 'all' || !chips.some(function(c){ return c.id === catFilter; })) catFilter = chips[0].id;
      catBar.hidden = false;
      catBar.innerHTML = chips.map(function(c){
        return '<button class="lib-app' + (catFilter === c.id ? ' on' : '') + '" type="button" data-libcat="' + esc(c.id) + '">' + esc(c.label) + '</button>';
      }).join('');
    }

    /* ---------------- 整体绘制 ---------------- */
    function draw(){
      wrap.querySelectorAll('[data-libsrc]').forEach(function(b){ b.classList.toggle('on', b.dataset.libsrc === src); });
      wrap.querySelectorAll('[data-libgrp]').forEach(function(b){ b.classList.toggle('on', b.dataset.libgrp === grp); });
      drawAppBar();
      drawCatBar();
      renderTotal = 0;
      secNo = 0;
      body.innerHTML = grp === 'cards' ? cardsHtml() : grp === 'top' ? topHtml() : phoneHtml();
      const lc = $('#lib-count', wrap);
      if(lc) lc.textContent = renderTotal + ' 张';
      if(src === 'added'){
        tools.innerHTML = '<button class="id-btn" type="button" data-import-json>导入 JSON</button>' +
          '<button class="id-btn danger" type="button" data-clear-custom>清空全部</button>' +
          '<span class="rp-hint lib-tiny">支持 mochi / 言字卡 / 序字卡</span>';
      } else {
        tools.innerHTML = '<span class="rp-hint lib-tiny">' + (grp === 'top'
          ? '关闭的预设字卡不会出现在聊天顶部栏。'
          : grp === 'cards'
            ? '关闭的预设字卡不会参与聊天。'
            : '关闭的预设字卡不会再生成手机内容。') + '</span>';
      }
      if(grp === 'phone' && src === 'added') updatePhoneHint();
      syncLinkBoxes();
    }

    function updatePhoneHint(){
      if(!MAT) return;
      const sel = $('#add-phone-cat', wrap);
      const hint = $('#add-phone-hint', wrap);
      if(!sel || !hint) return;
      const cat = MAT.PATHS.find(function(p){ return p.path === sel.value; }) || { kind: 'text' };
      const map = {
        text: '一句话。会进入对应应用的随机池。',
        titleText: '一条记录，标题自动取前 14 个字。',
        timeText: '格式：09:30 处理一些事情',
        music: '格式：歌名|歌手|备注',
        shop: '格式：名称|价格|描述',
        photo: '格式：名字|备注',
        call: '格式：称呼|关系|时长',
        file: '格式：文件名|类型|大小|描述'
      };
      hint.textContent = map[cat.kind] || map.text;
    }

    /* ---------------- 添加 / 删除 ---------------- */
    function addChatStatus(){
      const input = $('#add-chat', wrap);
      const text = input ? input.value.trim().slice(0, 12) : '';
      if(!text) return;
      if(statusChatCards().some(function(c){ return c.text === text; })){ H.toast('已经有这张字卡了'); return; }
      const list = statusRead(STATUS_CHAT_KEY);
      list.push({ id: statusUid(), text: text, tone: 'online', weight: 5, system: false });
      statusWrite(STATUS_CHAT_KEY, list);
      notifyStatus();
      draw();
      H.toast('已添加聊天状态');
    }

    function addMood(){
      const input = $('#add-mood', wrap);
      const text = input ? input.value.trim().slice(0, 8) : '';
      if(!text) return;
      const emoji = ($('#add-emoji', wrap).value.trim() || '💬').slice(0, 4) || '💬';
      if(statusMoodCards().some(function(c){ return c.text === text && c.emoji === emoji; })){ H.toast('已经有这张字卡了'); return; }
      const list = statusRead(STATUS_MOOD_KEY);
      list.push({ id: statusUid(), text: text, emoji: emoji, system: false });
      statusWrite(STATUS_MOOD_KEY, list);
      notifyStatus();
      draw();
      H.toast('已添加心情');
    }

    function addPhone(){
      if(!MAT) return;
      const sel = $('#add-phone-cat', wrap);
      const ta = $('#add-phone-text', wrap);
      if(!sel || !ta) return;
      const text = ta.value.trim();
      if(!text){ H.toast('先写一点内容'); ta.focus(); return; }
      const cat = MAT.PATHS.find(function(p){ return p.path === sel.value; }) || { path: sel.value, kind: 'text' };
      if(MAT.imported(mid, cat.path).some(function(it){ return cardText(it) === text; })){ H.toast('这个分类里已经有一张一样的字卡了'); return; }
      const parsed = MAT.parseLine(cat.kind, { text: text }) || { text: text };
      MAT.addText(mid, cat.path, parsed);
      draw();
      H.toast('已添加字卡');
    }

    function addChatCard(){
      if(!MAT) return;
      const sel = $('#add-card-cat', wrap);
      const ta = $('#add-card-text', wrap);
      if(!sel || !ta) return;
      const text = ta.value.trim();
      if(!text){ H.toast('先写一张字卡'); ta.focus(); return; }
      const path = sel.value;
      if(MAT.imported(mid, path).some(function(it){ return cardText(it) === text; })){ H.toast('这个分类里已经有一张一样的字卡了'); return; }
      MAT.addText(mid, path, { text: text });
      draw();
      H.toast('已添加字卡');
    }

    /* 本地上传：表情包 / 图片。图存 IndexedDB，字卡里只留 mref 地址。 */
    async function uploadCardImages(files){
      if(!MAT || !files || !files.length) return;
      const sel = $('#add-card-cat', wrap);
      if(!sel) return;
      const path = sel.value;
      if(!isChatImageCat(path)){ H.toast('先选「表情包」或「图片」分类'); return; }
      const U = window.Y && window.Y.util;
      const store = window.Y && window.Y.store;
      let added = 0;
      for(let i = 0; i < files.length; i++){
        const f = files[i];
        if(!f || (f.type && f.type.indexOf('image/') !== 0)) continue;
        try {
          let data = '';
          if(U && U.compressImage) data = await U.compressImage(f, 1000, 0.82);
          else data = await new Promise(function(resolve){
            const r = new FileReader();
            r.onload = function(){ resolve(String(r.result || '')); };
            r.onerror = function(){ resolve(''); };
            r.readAsDataURL(f);
          });
          if(!data) continue;
          let src = data;
          if(store && store.media && store.media.put){
            const name = 'card-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
            src = await store.media.put(name, data) || data;
          }
          const title = String(f.name || '图片').replace(/\.[^.]+$/, '').slice(0, 60) ||
            (path === 'import.表情包' ? '表情包' : '图片');
          MAT.addText(mid, path, { text: title, src: src, media: path.split('.')[1] || '图片' });
          added++;
        } catch(e) {}
      }
      if(!added){ H.toast('图片没有添加成功'); return; }
      catFilter = path;
      draw();
      H.toast('已添加 ' + added + ' 张图片');
    }

    function removeStatus(kind, id){
      const key = kind === 'chat' ? STATUS_CHAT_KEY : STATUS_MOOD_KEY;
      statusWrite(key, statusRead(key).filter(function(c){ return c.id !== id; }));
      notifyStatus();
      draw();
      H.toast('已删除这张字卡');
    }

    function removePhone(path, id, text){
      if(!MAT) return;
      const entry = MAT.imported(mid, path).find(function(x){ return (id && x.id === id) || (!id && cardText(x) === text); });
      if(!entry) return;
      MAT.removeText(mid, path, entry.id || id, cardText(entry));
      draw();
      H.toast('已删除这张字卡');
    }

    /* ---------------- 清空自行添加 ---------------- */
    function countCustom(){
      let chat = statusRead(STATUS_CHAT_KEY).length;
      let mood = statusRead(STATUS_MOOD_KEY).length;
      let mats = 0;
      if(MAT){
        const d = MAT.load(mid);
        Object.keys(d.text).forEach(function(k){ mats += (d.text[k] || []).length; });
      }
      return { chat: chat, mood: mood, mats: mats, total: chat + mood + mats };
    }

    /* 只删自己添加的：聊天字卡 + 聊天状态 + 心情，系统预设与图片素材库不动 */
    function clearCustomCards(){
      const n = countCustom();
      if(!n.total){ H.toast('还没有自行添加的字卡'); return; }
      const parts = [];
      if(n.mats) parts.push('聊天字卡 ' + n.mats + ' 张');
      if(n.chat) parts.push('聊天状态 ' + n.chat + ' 个');
      if(n.mood) parts.push('心情 ' + n.mood + ' 个');
      if(!confirm('清空所有自行添加的字卡？\n\n' + parts.join('、') + '。\n\n系统预设字卡不受影响，清空后不能恢复。')) return;
      statusWrite(STATUS_CHAT_KEY, []);
      statusWrite(STATUS_MOOD_KEY, []);
      if(MAT){
        const d = MAT.load(mid);
        d.text = {};
        d.imports = [];
        MAT.save(mid);
        MAT.invalidate();
      }
      notifyStatus();
      draw();
      H.toast('已清空自行添加的字卡');
    }

    /* ---------------- 导入 JSON ---------------- */
    function addCustomStatus(kind, item){
      const text = String(item.text || '').slice(0, kind === 'chat' ? 12 : 8);
      if(!text) return false;
      const key = kind === 'chat' ? STATUS_CHAT_KEY : STATUS_MOOD_KEY;
      const list = statusRead(key);
      if(kind === 'chat'){
        if(statusChatCards().some(function(c){ return c.text === text; })) return false;
        list.push({ id: statusUid(), text: text, tone: item.tone || 'online', weight: Number(item.weight) || 5, system: false });
      } else {
        const emoji = String(item.emoji || '💬').slice(0, 4) || '💬';
        if(statusMoodCards().some(function(c){ return c.text === text && c.emoji === emoji; })) return false;
        list.push({ id: statusUid(), text: text, emoji: emoji, system: false });
      }
      statusWrite(key, list);
      return true;
    }

    function importJson(){
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.multiple = true;
      inp.onchange = function(){
        const files = Array.from(inp.files || []);
        if(files.length) runImport(files);
      };
      inp.click();
    }

    async function runImport(files){
      if(!MAT){ H.toast('导入模块没有加载'); return; }
      const parsed = [];
      for(const f of files){
        try {
          const text = await readTextFile(f);
          const p = MAT.parseCardsJson(text);
          if(p && p.items.length) parsed.push(p);
        } catch(e) {}
      }
      if(!parsed.length){ H.toast('这些文件里没有可识别的字卡'); return; }
      let added = 0;
      let skipped = 0;
      parsed.forEach(function(p){
        p.items.forEach(function(x){
          const item = x.item || {};
          if(x.path === 'status.聊天状态' || x.path === 'status.心情'){
            if(addCustomStatus(x.path === 'status.心情' ? 'mood' : 'chat', item)) added++;
            else skipped++;
            return;
          }
          const text = cardText(item);
          if(!text){ skipped++; return; }
          if(MAT.imported(mid, x.path).some(function(it){ return cardText(it) === text; })){ skipped++; return; }
          MAT.addText(mid, x.path, item);
          added++;
        });
      });
      if(added && MAT){
        const d = MAT.load(mid);
        d.imports.push({ name: '字卡 JSON 导入', count: added, at: Date.now() });
        d.imports = d.imports.slice(-40);
        MAT.save(mid);
      }
      notifyStatus();
      src = 'added';
      if(parsed.some(function(p){ return p.items.some(function(x){ return x.path.indexOf('status.') === 0; }); })) grp = 'top';
      else if(parsed.some(function(p){ return p.items.some(function(x){ return x.path.indexOf('import.') === 0; }); })) grp = 'cards';
      else grp = 'phone';
      draw();
      H.toast(added ? '已导入 ' + added + ' 张字卡' : '没有新的字卡');
    }

    /* ---------------- 事件 ---------------- */
    wrap.addEventListener('click', function(e){
      const s = e.target.closest('[data-libsrc]');
      if(s){ src = s.dataset.libsrc; draw(); return; }
      const g = e.target.closest('[data-libgrp]');
      if(g){ grp = g.dataset.libgrp; app = 'all'; catFilter = 'all'; draw(); return; }
      const a = e.target.closest('[data-libapp]');
      if(a){ app = a.dataset.libapp; catFilter = 'all'; draw(); return; }
      const c = e.target.closest('[data-libcat]');
      if(c){ catFilter = c.dataset.libcat; draw(); return; }

      const sg = e.target.closest('[data-libsg]');
      if(sg){
        const kind = sg.dataset.libsg;
        SD = statusDisabledState();
        if(kind === 'chat') SD.chatGroup = !SD.chatGroup; else SD.moodGroup = !SD.moodGroup;
        saveStatusDisabled(SD);
        notifyStatus();
        draw();
        return;
      }
      const sc = e.target.closest('[data-libsc]');
      if(sc){
        const kind = sc.dataset.kind;
        const id = sc.dataset.libsc;
        SD = statusDisabledState();
        const map = kind === 'chat' ? SD.chatCards : SD.moodCards;
        if(map[id]) delete map[id]; else map[id] = 1;
        saveStatusDisabled(SD);
        notifyStatus();
        draw();
        return;
      }
      const pg = e.target.closest('[data-libpg]');
      if(pg && MAT){
        const path = pg.dataset.libpg;
        MAT.setGroupDisabled(mid, path, !MAT.isGroupDisabled(mid, path));
        draw();
        return;
      }
      const pc = e.target.closest('[data-libpc]');
      if(pc && MAT){
        const path = pc.dataset.path;
        const text = pc.dataset.text;
        MAT.setCardDisabled(mid, path, { text: text }, !MAT.isCardDisabled(mid, path, { text: text }));
        draw();
        return;
      }
      const ds = e.target.closest('[data-delstatus]');
      if(ds){ removeStatus(ds.dataset.kind, ds.dataset.delstatus); return; }
      const dp = e.target.closest('[data-delphone]');
      if(dp){ removePhone(dp.dataset.path, dp.dataset.id, dp.dataset.text); return; }

      const gm = e.target.closest('[data-gname]');
      if(gm){
        const path = gm.dataset.gpath;
        groupFilter[path] = gm.dataset.gname;
        limits[path] = 0;
        draw();
        return;
      }
      const more = e.target.closest('[data-more]');
      if(more){
        const path = more.dataset.more;
        limits[path] = shownLimit(path) + PAGE_STEP;
        draw();
        return;
      }
      /* 点分组标题折叠 / 展开；标题里的开关按钮走各自的处理 */
      const fh = e.target.closest('.lib-cat > header');
      if(fh && !e.target.closest('button, input, select, textarea')){
        const sec = fh.parentElement;
        const key = sec && sec.dataset ? sec.dataset.fold : '';
        if(key){ folded[key] = !folded[key]; draw(); return; }
      }

      const add = e.target.closest('[data-add]');
      if(add){
        if(add.dataset.add === 'chat') addChatStatus();
        else if(add.dataset.add === 'mood') addMood();
        else if(add.dataset.add === 'phone') addPhone();
        else if(add.dataset.add === 'cards') addChatCard();
        else if(add.dataset.add === 'links') importLinks(add.dataset.linkScope || 'cards');
        return;
      }
      if(e.target.closest('[data-import-json]')) importJson();
      if(e.target.closest('[data-clear-custom]')) clearCustomCards();
    });

    wrap.addEventListener('input', function(e){
      if(e.target.id === 'lib-q'){
        query = e.target.value.trim().toLowerCase();
        draw();
      }
    });
    wrap.addEventListener('change', function(e){
      if(e.target.id === 'add-phone-cat'){ updatePhoneHint(); syncLinkBoxes(); }
      if(e.target.id === 'add-card-cat'){
        /* 选哪个分类就把它当成当前筛选，重画后下拉和上面的分类条保持一致 */
        if(e.target.value) catFilter = e.target.value;
        draw();
      }
      if(e.target.id === 'add-card-file'){
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if(files.length) uploadCardImages(files);
      }
    });

    draw();
  }
  H.register('cards', { title: '字卡库', build: buildCards });
})();
