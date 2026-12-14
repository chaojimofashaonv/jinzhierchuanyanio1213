/* ============================================================
   yanio · 聊天：表情包页面
   - 表情按钮不再插一颗心，而是打开完整表情库
   - 左侧分组 / 右侧网格；内置常用包 + 桌面字卡库导入的表情包
   - 点一下直接以聊天气泡发出，并进入 TA 的回复队列
   ============================================================ */
(function(){
  "use strict";

  /* 真实预览只读：不开表情面板 */
  if(window.YANIO_PREVIEW) return;

  const btn = document.getElementById('emojiBtn');
  if(!btn) return;
  const app = document.getElementById('app') || document.body;

  /* 左侧只放这四类，和桌面「字卡库」的分类保持一致；
     分类里的分组（字卡库的 group）在右侧网格里做小标题 */
  const CATS = [
    { key: 'kao', name: '颜文字', kind: 'text', path: 'import.颜文字' },
    { key: 'emoji', name: 'emoji', kind: 'emoji', path: 'import.emoji' },
    { key: 'sticker', name: '表情包', kind: 'sticker', path: 'import.表情包' },
    { key: 'image', name: '图片', kind: 'image', path: 'import.图片' }
  ];

  const BUILTIN = [
    { cat: 'emoji', name: '常用', items: ['😊', '🥰', '😳', '🥺', '😴', '😭', '😏', '🤔', '😮', '😌', '😆', '🙈', '😤', '🫠', '😵‍💫', '🤍'], kind: 'emoji' },
    { cat: 'emoji', name: '小猫', items: ['🐈', '🐈‍⬛', '😺', '😻', '🐾', '🐟', '🫧', '🌙', '🎀', '🧶'], kind: 'emoji' },
    { cat: 'emoji', name: '夜晚', items: ['🌙', '⭐️', '☁️', '❄️', '🫧', '🍂', '☕️', '💭', '🌿', '🕯️'], kind: 'emoji' },
    { cat: 'kao', name: '常用', items: ['(｡･ω･｡)', '(￣▽￣)', '(*/ω＼*)', '(・ω・)', '(｡ì _ í｡)', '(´-ω-`)', '(๑•̀ㅂ•́)و✧', '(´,,•ω•,,)', '(๑>؂<๑)', '(۶•̀ᴗ•́)۶'], kind: 'text' }
  ];

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function materialId(){
    try {
      const d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null');
      return (d && d.profile && d.profile.id) || 'ta';
    } catch(e) { return 'ta'; }
  }
  function mediaStore(){
    try {
      if(window.Y && window.Y.store && window.Y.store.media) return window.Y.store.media;
    } catch(e) {}
    try {
      const p = window.parent;
      if(p && p !== window && p.Y && p.Y.store && p.Y.store.media) return p.Y.store.media;
    } catch(e) {}
    return null;
  }
  function directSrc(ref){
    if(!ref) return '';
    if(!/^mref:/.test(ref)) return ref;
    const m = mediaStore();
    try { if(m && m.src) return m.src(ref) || ''; } catch(e) {}
    return '';
  }

  function buildCats(){
    const cats = CATS.map(function(c){
      return { key: c.key, name: c.name, kind: c.kind, groups: [], count: 0 };
    });
    const byKey = {};
    cats.forEach(function(c){ byKey[c.key] = c; });

    function add(cat, group, item){
      if(!cat || !item || (!item.text && !item.src)) return;
      const name = String(group || '').trim() || '未分组';
      let bag = null;
      for(let i = 0; i < cat.groups.length; i++){
        if(cat.groups[i].name === name){ bag = cat.groups[i]; break; }
      }
      if(!bag){ bag = { name: name, items: [] }; cat.groups.push(bag); }
      const key = (item.src || '') + '|' + (item.text || '');
      if(bag.items.some(function(x){ return (x.src || '') + '|' + (x.text || '') === key; })) return;
      bag.items.push(item);
      cat.count++;
    }

    const M = window.Y && window.Y.materials;
    const id = materialId();
    if(M && M.pool){
      try { if(M.invalidate) M.invalidate(); } catch(e) {}
      CATS.forEach(function(cat){
        let cards = [];
        try { cards = M.pool(id, cat.path) || []; } catch(e) { cards = []; }
        cards.forEach(function(card){
          if(!card) return;
          const text = String(card.text || card.title || card.name || '').trim();
          const src = String(card.src || '').trim();
          if(!text && !src) return;
          add(byKey[cat.key], card.group, {
            kind: src ? 'image' : cat.kind,
            src: src,
            text: text || (src ? '表情包' : '')
          });
        });
      });
    }

    BUILTIN.forEach(function(pack){
      pack.items.forEach(function(t){
        add(byKey[pack.cat], pack.name, {
          kind: pack.kind === 'text' ? 'text' : 'emoji',
          text: t
        });
      });
    });

    return cats;
  }

  function emptyHtml(key){
    if(key === 'sticker'){
      return '<div class="stk-empty"><b>还没有表情包</b><span>去桌面「字卡库 → 自行添加字卡」，选「表情包」上传图片，这里就会出现。</span></div>';
    }
    if(key === 'image'){
      return '<div class="stk-empty"><b>还没有图片</b><span>在字卡库「图片」分类里加的字卡，会出现在这里。</span></div>';
    }
    if(key === 'kao'){
      return '<div class="stk-empty"><b>还没有颜文字</b><span>在字卡库「颜文字」分类里加一张，就会出现在这里。</span></div>';
    }
    return '<div class="stk-empty"><b>还没有 emoji</b><span>在字卡库「emoji」分类里加一个 emoji，就会出现在这里。</span></div>';
  }

  let sheet = null, packsEl = null, gridEl = null, titleEl = null, countEl = null;
  let cats = [];
  let flat = [];
  let active = 0;

  function ensure(){
    if(sheet) return;
    sheet = document.createElement('section');
    sheet.className = 'stk-sheet';
    sheet.hidden = true;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', '表情包');
    sheet.innerHTML =
      '<header class="stk-head">' +
        '<b>表 情</b>' +
        '<button type="button" class="stk-x" aria-label="关闭表情包">×</button>' +
      '</header>' +
      '<div class="stk-body">' +
        '<nav class="stk-packs" aria-label="表情分类"></nav>' +
        '<div class="stk-main">' +
          '<div class="stk-title"><b></b><span></span></div>' +
          '<div class="stk-grid"></div>' +
        '</div>' +
      '</div>' +
      '<p class="stk-foot">点一下直接发送 · 半屏浮层，收起后继续聊天</p>';

    app.appendChild(sheet);
    packsEl = sheet.querySelector('.stk-packs');
    gridEl = sheet.querySelector('.stk-grid');
    titleEl = sheet.querySelector('.stk-title b');
    countEl = sheet.querySelector('.stk-title span');

    packsEl.addEventListener('click', function(e){
      const b = e.target.closest('[data-pack]');
      if(!b) return;
      const i = Number(b.dataset.pack);
      if(!(i >= 0) || i === active) return;
      active = i;
      draw();
    });

    gridEl.addEventListener('click', function(e){
      const b = e.target.closest('.stk-item');
      if(!b) return;
      const item = flat[Number(b.dataset.i)];
      if(!item) return;
      sendItem(item);
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
    });

    sheet.querySelector('.stk-x').addEventListener('click', close);
    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape') close();
    });
    document.addEventListener('yanio-chat-settings', close);
    document.addEventListener('yanio-voice-mode', function(e){
      if(e && e.detail && e.detail.on) close();
    });
  }

  function resolveImages(root){
    const m = mediaStore();
    Array.prototype.forEach.call(root.querySelectorAll('img[data-ref]'), function(img){
      const ref = img.dataset.ref;
      const fast = directSrc(ref);
      if(fast){ img.src = fast; return; }
      if(!m) return;
      let name = ref;
      try { name = m.nameFrom ? m.nameFrom(ref) : String(ref).replace(/^mref:/, ''); } catch(e) {}
      if(m.getRaw){
        m.getRaw(name).then(function(v){
          if(v && img.isConnected) img.src = v;
        }, function(){});
      }
    });
  }

  function draw(){
    const cat = cats[active];
    packsEl.innerHTML = cats.map(function(c, i){
      return '<button type="button" class="stk-pack' + (i === active ? ' on' : '') + '" data-pack="' + i + '">' +
        '<b>' + esc(c.name) + '</b><span>' + c.count + '</span></button>';
    }).join('');

    flat = [];
    if(!cat){
      titleEl.textContent = '表情';
      countEl.textContent = '';
      gridEl.innerHTML = '<div class="stk-empty"><b>还没有表情</b><span>去桌面「字卡库」上传表情包，这里就会显示。</span></div>';
      return;
    }
    titleEl.textContent = cat.name;
    countEl.textContent = cat.count + ' 张';
    if(!cat.count){
      gridEl.innerHTML = emptyHtml(cat.key);
      return;
    }

    const groups = cat.groups.filter(function(g){ return g.items.length; });
    const showGroup = groups.length > 1;
    let html = '';
    groups.forEach(function(g){
      if(showGroup){
        html += '<div class="stk-gtitle"><b>' + esc(g.name) + '</b><span>' + g.items.length + '</span></div>';
      }
      g.items.forEach(function(it){
        const i = flat.length;
        flat.push(it);
        let inner = '';
        if(it.src){
          const fast = directSrc(it.src);
          inner = '<img' + (fast ? ' src="' + esc(fast) + '"' : ' data-ref="' + esc(it.src) + '"') + ' alt="" loading="lazy">';
        } else {
          const txt = String(it.text || '');
          const cls = it.kind === 'text' ? ' kao' : (txt.length > 2 && !/^\p{Extended_Pictographic}/u.test(txt) ? ' small' : '');
          inner = '<span class="stk-txt' + cls + '">' + esc(txt) + '</span>';
        }
        html += '<button type="button" class="stk-item" data-i="' + i + '" aria-label="发送表情">' + inner + '</button>';
      });
    });
    gridEl.innerHTML = html;
    resolveImages(gridEl);
    gridEl.scrollTop = 0;
  }

  function sendItem(item){
    const C = window.YanioChat;
    if(!C || !item) return;
    if(item.src){
      C.sendSticker({ src: item.src, text: item.text || '表情包' });
    } else if(item.kind === 'emoji'){
      C.sendEmoji(item.text);
    } else if(item.kind === 'sticker'){
      C.sendSticker({ text: item.text });
    } else {
      C.sendText(item.text);
    }
  }

  /* 默认打开 emoji 分类；没有 emoji 时退回第一个有内容的分类 */
  function defaultCat(){
    for(let i = 0; i < cats.length; i++){
      if(cats[i].key === 'emoji' && cats[i].count) return i;
    }
    for(let i = 0; i < cats.length; i++){
      if(cats[i].count) return i;
    }
    return 0;
  }

  function open(){
    const C = window.YanioChat;
    try { if(C && C.inVoiceMode && C.inVoiceMode()) C.exitVoiceMode(); } catch(e) {}
    ensure();
    cats = buildCats();
    active = defaultCat();
    draw();
    sheet.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    /* 强制一次回流，让 transform/opacity 过渡从收起状态开始；
       不用 rAF：后台标签页里 rAF 会被节流，浮层会一直不出现 */
    void sheet.offsetWidth;
    sheet.classList.add('show');
  }

  function close(){
    if(!sheet || sheet.hidden) return;
    sheet.classList.remove('show');
    btn.setAttribute('aria-expanded', 'false');
    setTimeout(function(){
      if(sheet && !sheet.classList.contains('show')) sheet.hidden = true;
    }, 240);
  }

  function toggle(){
    if(sheet && sheet.classList.contains('show')) close();
    else open();
  }

  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', function(e){
    e.preventDefault();
    toggle();
  });

  /* 点到面板外面（聊天区、输入框、空白）就收起；表情按钮本身交给 toggle */
  document.addEventListener('pointerdown', function(e){
    if(!sheet || sheet.hidden || !sheet.classList.contains('show')) return;
    if(sheet.contains(e.target) || btn.contains(e.target)) return;
    close();
  }, true);

  window.YanioEmojiPanel = {
    open: open,
    close: close,
    toggle: toggle,
    isOpen: function(){ return !!(sheet && sheet.classList.contains('show')); }
  };
})();
