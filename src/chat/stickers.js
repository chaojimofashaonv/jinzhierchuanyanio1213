/* ============================================================
   yanio · 聊天：表情包页面
   - 表情按钮不再插一颗心，而是打开完整表情库
   - 左侧分组 / 右侧网格；内置常用包 + 桌面字卡库导入的表情包
   - 点一下直接以聊天气泡发出，并进入 TA 的回复队列
   ============================================================ */
(function(){
  "use strict";

  const btn = document.getElementById('emojiBtn');
  if(!btn) return;
  const app = document.getElementById('app') || document.body;

  const BUILTIN = [
    { name: '常用', items: ['😊', '🥰', '😳', '🥺', '😴', '😭', '😏', '🤔', '😮', '😌', '😆', '🙈', '😤', '🫠', '😵‍💫', '🤍'], kind: 'emoji' },
    { name: '小猫', items: ['🐈', '🐈‍⬛', '😺', '😻', '🐾', '🐟', '🫧', '🌙', '🎀', '🧶'], kind: 'emoji' },
    { name: '夜晚', items: ['🌙', '⭐️', '☁️', '❄️', '🫧', '🍂', '☕️', '💭', '🌿', '🕯️'], kind: 'emoji' },
    { name: '颜文字', items: ['(｡･ω･｡)', '(￣▽￣)', '(*/ω＼*)', '(・ω・)', '(｡ì _ í｡)', '(´-ω-`)', '(๑•̀ㅂ•́)و✧', '(´,,•ω•,,)', '(๑>؂<๑)', '(۶•̀ᴗ•́)۶'], kind: 'text' }
  ];

  /* 桌面「字卡库 → 自行添加字卡」里的四类表情来源 */
  const PATHS = [
    { path: 'import.表情包', label: '表情包', kind: 'sticker' },
    { path: 'import.emoji', label: 'emoji', kind: 'emoji' },
    { path: 'import.颜文字', label: '颜文字', kind: 'text' },
    { path: 'import.图片', label: '图片', kind: 'image' }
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

  function buildPacks(){
    const packs = [];
    const map = {};
    const order = [];
    function add(name, list){
      name = String(name || '表情包').trim() || '表情包';
      if(!map[name]){ map[name] = []; order.push(name); }
      const bag = map[name];
      (list || []).forEach(function(it){
        if(!it || (!it.text && !it.src)) return;
        const key = (it.src || '') + '|' + (it.text || '');
        if(bag.some(function(x){ return (x.src || '') + '|' + (x.text || '') === key; })) return;
        bag.push(it);
      });
    }

    const M = window.Y && window.Y.materials;
    const id = materialId();
    if(M && M.pool){
      try { if(M.invalidate) M.invalidate(); } catch(e) {}
      PATHS.forEach(function(p){
        let cards = [];
        try { cards = M.pool(id, p.path) || []; } catch(e) { cards = []; }
        cards.forEach(function(card){
          if(!card) return;
          const text = String(card.text || card.title || card.name || '').trim();
          const src = String(card.src || '').trim();
          if(!text && !src) return;
          const group = String(card.group || '').trim() || p.label;
          add(group, [{
            kind: src ? 'image' : p.kind,
            src: src,
            text: text || (src ? '表情包' : '')
          }]);
        });
      });
    }

    BUILTIN.forEach(function(pack){
      add(pack.name, pack.items.map(function(t){
        return { kind: pack.kind === 'text' ? 'text' : 'emoji', text: t };
      }));
    });

    order.forEach(function(name){ packs.push({ name: name, items: map[name] }); });
    return packs;
  }

  let sheet = null, packsEl = null, gridEl = null, titleEl = null, countEl = null;
  let packs = [];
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
        '<nav class="stk-packs" aria-label="表情包分组"></nav>' +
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
      const pack = packs[active];
      const item = pack && pack.items[Number(b.dataset.i)];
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
    const pack = packs[active];
    packsEl.innerHTML = packs.map(function(p, i){
      return '<button type="button" class="stk-pack' + (i === active ? ' on' : '') + '" data-pack="' + i + '">' +
        '<b>' + esc(p.name) + '</b><span>' + p.items.length + '</span></button>';
    }).join('');

    if(!pack){
      titleEl.textContent = '表情包';
      countEl.textContent = '';
      gridEl.innerHTML = '<div class="stk-empty"><b>还没有表情</b><span>去桌面「字卡库」上传几张表情包，这里就会显示。</span></div>';
      return;
    }
    titleEl.textContent = pack.name;
    countEl.textContent = pack.items.length + ' 张';
    gridEl.innerHTML = pack.items.map(function(it, i){
      let inner = '';
      if(it.src){
        const fast = directSrc(it.src);
        inner = '<img' + (fast ? ' src="' + esc(fast) + '"' : ' data-ref="' + esc(it.src) + '"') + ' alt="" loading="lazy">';
      } else {
        const txt = String(it.text || '');
        const cls = it.kind === 'text' ? ' kao' : (txt.length > 2 && !/^\p{Extended_Pictographic}/u.test(txt) ? ' small' : '');
        inner = '<span class="stk-txt' + cls + '">' + esc(txt) + '</span>';
      }
      return '<button type="button" class="stk-item" data-i="' + i + '" aria-label="发送表情">' + inner + '</button>';
    }).join('');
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

  function open(){
    const C = window.YanioChat;
    try { if(C && C.inVoiceMode && C.inVoiceMode()) C.exitVoiceMode(); } catch(e) {}
    ensure();
    packs = buildPacks();
    active = 0;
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

  window.YanioEmojiPanel = {
    open: open,
    close: close,
    toggle: toggle,
    isOpen: function(){ return !!(sheet && sheet.classList.contains('show')); }
  };
})();
