/* ============================================================
   yanio · 消息长按操作
   - 长按（触屏）/ 右键（桌面）消息：引用 / 收藏 / 多选 / 删除
   - 多选：底部操作条，可批量收藏、批量删除
   - 数据仍写 yanio.chat.v1：fav 表示我收藏，删除即从会话里移除
   - 引用交给 core.js 在下一条发出时带上
   ============================================================ */
(function(){
  "use strict";

  var chat = document.getElementById('chat');
  var app = document.getElementById('app');
  if(!chat || !app) return;

  var KEY = 'yanio.chat.v1';
  var CLEARED_KEY = 'yanio.chat.cleared.v1';
  var peerEl = document.querySelector('.peer-name');
  var composerWrap = document.querySelector('.composer-wrap');
  var form = document.getElementById('composer');
  var input = document.getElementById('input');

  function peerName(){
    return ((peerEl && peerEl.textContent) || '联系人').replace(/\s+/g, ' ').trim() || '联系人';
  }
  function clean(el){
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }
  function fwdToast(msg){
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:300;' +
      'padding:9px 15px;border-radius:999px;background:rgba(30,30,30,.86);color:#fff;' +
      'font-size:12px;letter-spacing:.05em;pointer-events:none;opacity:0;transition:opacity .18s ease';
    document.body.appendChild(t);
    requestAnimationFrame(function(){ t.style.opacity = '1'; });
    setTimeout(function(){
      t.style.opacity = '0';
      setTimeout(function(){ t.remove(); }, 220);
    }, 1400);
  }

  /* ---------- 存储 ---------- */
  function readDoc(){
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(d && Array.isArray(d.messages)) return d;
    } catch(e) {}
    return null;
  }
  function writeDoc(d){
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
    catch(e) { return false; }
  }
  function findMsg(id){
    var d = readDoc();
    if(!d || !id) return null;
    for(var i = 0; i < d.messages.length; i++){
      if(d.messages[i] && d.messages[i].id === id) return d.messages[i];
    }
    return null;
  }

  /* ---------- 存进桌面相册：TA 手机相机分享过来的照片 ---------- */
  function savePicToAlbum(item){
    var m = findMsg(item.id);
    var ref = m && (m.img || m.src);
    if(!ref){ fwdToast('这张图片还没准备好'); return; }
    var HOME = 'yanio.glass.home.v1';
    var d = null;
    try { d = JSON.parse(localStorage.getItem(HOME) || 'null'); } catch(e) {}
    if(!d || typeof d !== 'object'){ fwdToast('相册还没有准备好'); return; }
    if(!Array.isArray(d.photos)) d.photos = [];
    var pid = 'from-chat-' + item.id;
    if(d.photos.some(function(p){ return p && p.id === pid; })){ fwdToast('已经在相册里了'); return; }
    var cap = (m.text && m.text !== '[图片]') ? String(m.text) : 'TA 发来的照片';
    d.photos.unshift({ id: pid, src: ref, cap: cap, cat: '', at: Date.now() });
    try {
      localStorage.setItem(HOME, JSON.stringify(d));
      fwdToast('已存入相册');
    } catch(e) {
      fwdToast('存储空间不足，没存进去');
    }
  }

  /* ---------- 从 DOM 里读一条消息 ---------- */
  function isMsg(el){
    return !!el && el.tagName === 'ARTICLE' && el.classList.contains('msg') && !el.classList.contains('typing');
  }
  function msgOf(article){
    if(!isMsg(article)) return null;
    var kind = 'text', text = '';
    var card = article.querySelector('.bubble.card .card-quote');
    var pic = article.querySelector('.msg-pic');
    var sticker = article.querySelector('.msg-sticker');
    var voice = article.querySelector('.bubble.voice');
    var emoji = article.querySelector('.bubble.emoji-only');
    var txt = article.querySelector('.bubble .txt');
    if(card){ kind = 'card'; text = clean(card); }
    else if(pic){ kind = 'image'; text = '[图片]'; }
    else if(sticker){ kind = 'sticker'; text = '[表情] ' + clean(sticker); }
    else if(voice){
      kind = 'voice';
      var dur = voice.querySelector('.dur');
      text = '[语音]' + (dur ? ' ' + clean(dur) : '');
    }
    else if(emoji){ kind = 'emoji'; text = clean(emoji); }
    else if(txt){ text = clean(txt); }
    else { text = clean(article.querySelector('.bubble')); }
    return {
      el: article,
      id: article.dataset.mid || '',
      from: article.classList.contains('right') ? 'me' : 'ta',
      kind: kind,
      text: text
    };
  }

  /* ---------- 删除 / 收藏 ---------- */
  function deleteMsgs(items){
    var ids = {};
    items.forEach(function(it){ if(it.id) ids[it.id] = 1; });
    var d = readDoc();
    if(d && Object.keys(ids).length){
      d.messages = d.messages.filter(function(m){ return !m || !ids[m.id]; });
      writeDoc(d);
      document.dispatchEvent(new CustomEvent('yanio-chat-persisted'));
    }
    items.forEach(function(it){
      if(it.el && it.el.parentNode) it.el.parentNode.removeChild(it.el);
    });
    tidyEmpty();
  }
  function tidyEmpty(){
    if(chat.querySelector('article.msg:not(.typing)')) return;
    /* 只剩系统提示（撤回/拍一拍）：仍然算有内容，不插空状态 */
    if(chat.querySelector('.sys-line')) return;
    if(chat.querySelector('.chat-empty')) return;
    var empty = document.createElement('div');
    empty.className = 'chat-empty';
    empty.innerHTML = '<b>还没有消息。</b><span>说一句，让ta听见。</span>';
    chat.insertBefore(empty, document.getElementById('typing'));
    try { localStorage.setItem(CLEARED_KEY, '1'); } catch(e) {}
    var jump = document.getElementById('jump');
    if(jump) jump.classList.remove('show');
  }
  function setFav(items, on){
    var d = readDoc();
    if(!d) return false;
    var ids = {};
    items.forEach(function(it){ if(it.id) ids[it.id] = 1; });
    var hit = false;
    d.messages.forEach(function(m){
      if(!m || !ids[m.id]) return;
      m.fav = on ? Date.now() : false;
      hit = true;
    });
    if(!hit) return false;
    writeDoc(d);
    document.dispatchEvent(new CustomEvent('yanio-chat-persisted'));
    return true;
  }
  function isFaved(id){
    var m = findMsg(id);
    return !!(m && m.fav);
  }

  /* ---------- 引用：浮在输入栏上方 ---------- */
  var pendingQuote = null;
  var quoteBar = null;
  var quoteText = null;
  var quoteLabel = null;

  function buildQuoteBar(){
    if(quoteBar) return;
    quoteBar = document.createElement('div');
    quoteBar.className = 'quote-bar';
    quoteBar.hidden = true;
    quoteBar.innerHTML =
      '<span class="qb-label"></span>' +
      '<span class="qb-text"></span>' +
      '<button class="qb-x" type="button" aria-label="取消引用">×</button>';
    quoteLabel = quoteBar.querySelector('.qb-label');
    quoteText = quoteBar.querySelector('.qb-text');
    quoteBar.querySelector('.qb-x').addEventListener('click', function(){ clearQuote(); });
    if(composerWrap && form) composerWrap.insertBefore(quoteBar, form);
  }
  function setQuote(q){
    buildQuoteBar();
    if(!quoteBar) return;
    pendingQuote = q;
    quoteLabel.textContent = '引用 ' + (q.from === 'me' ? '你' : peerName());
    quoteText.textContent = q.text || '（空消息）';
    quoteBar.hidden = false;
    app.classList.add('quoting');
    if(input) input.focus();
  }
  function clearQuote(){
    pendingQuote = null;
    if(quoteBar) quoteBar.hidden = true;
    app.classList.remove('quoting');
  }
  window.YanioMsgActions = {
    takeQuote: function(){
      var q = pendingQuote;
      clearQuote();
      return q;
    },
    clearQuote: clearQuote
  };

  /* ---------- 操作菜单：贴着被按的消息上方弹出（不是整页面板） ---------- */
  var menuPop = null;

  function closeMenu(){
    if(!menuPop) return;
    var host = menuPop.host;
    menuPop = null;
    if(host.parentNode) host.parentNode.removeChild(host);
    document.removeEventListener('keydown', onMenuKey);
    document.removeEventListener('pointerdown', onMenuOutside, true);
    chat.removeEventListener('scroll', closeMenu);
  }
  function onMenuKey(e){
    if(e.key === 'Escape') closeMenu();
  }
  function onMenuOutside(e){
    if(menuPop && !e.target.closest('.ma-pop')) closeMenu();
  }

  /* 小气泡定位：默认在消息上方，顶不下时翻到下方，左右夹在屏幕里 */
  function placePop(host, anchor){
    var card = host.querySelector('.ma-card, .rc-card');
    var arrow = host.querySelector('.ma-arrow');
    var r = anchor.getBoundingClientRect();
    var w = card.offsetWidth, h = card.offsetHeight;
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    var top = r.top - h - 12;
    var below = false;
    if(top < 8){
      top = Math.min(r.bottom + 12, window.innerHeight - h - 8);
      below = true;
    }
    card.style.left = left + 'px';
    card.style.top = top + 'px';
    if(arrow){
      var ax = Math.max(14, Math.min(r.left + r.width / 2 - left, w - 14));
      arrow.style.left = ax + 'px';
    }
    host.classList.toggle('below', below);
  }

  function openMenu(item){
    if(!item) return;
    closeMenu();
    var faved = isFaved(item.id);
    var host = document.createElement('div');
    host.className = 'ma-pop';
    host.innerHTML =
      '<div class="ma-card" role="dialog" aria-label="消息操作">' +
        '<button type="button" data-ma="quote"><i>❝</i><span>引用</span></button>' +
        (item.kind === 'text' || item.kind === 'emoji'
          ? '<button type="button" data-ma="speak"><i>♪</i><span>朗读</span></button>' : '') +
        '<button type="button" data-ma="fwd" title="转发到短信 / 私信"><i>↗</i><span>转发</span></button>' +
        '<button type="button" data-ma="fav"><i>★</i><span>' + (faved ? '取消收藏' : '收藏') + '</span></button>' +
        (item.kind === 'image' ? '<button type="button" data-ma="album"><i>▣</i><span>存相册</span></button>' : '') +
        '<button type="button" data-ma="multi"><i>☑</i><span>多选</span></button>' +
        '<button type="button" data-ma="del" class="danger"><i>⌫</i><span>删除</span></button>' +
        '<i class="ma-arrow" aria-hidden="true"></i>' +
      '</div>';
    document.body.appendChild(host);
    menuPop = { host: host, anchor: item.el };
    placePop(host, item.el);
    requestAnimationFrame(function(){ host.classList.add('show'); });
    document.addEventListener('keydown', onMenuKey);
    document.addEventListener('pointerdown', onMenuOutside, true);
    chat.addEventListener('scroll', closeMenu, { passive: true });

    host.addEventListener('click', function(e){
      var btn = e.target.closest('[data-ma]');
      if(!btn) return;
      var act = btn.dataset.ma;
      if(act === 'quote'){
        closeMenu();
        setQuote({ from: item.from, text: item.text });
        return;
      }
      if(act === 'speak'){
        closeMenu();
        var par = null;
        try { par = (window.parent && window.parent !== window) ? window.parent : null; } catch(e) {}
        var sys = par && par.YanioSystem;
        if(!sys || typeof sys.speak !== 'function'){
          fwdToast('从桌面打开聊天后才能朗读');
          return;
        }
        fwdToast('正在合成语音…');
        sys.speak(item.text).then(function(r){
          if(r && r.ok) fwdToast('正在朗读…');
          else if(r && r.msg) fwdToast(r.msg);
        });
        return;
      }
      if(act === 'fwd'){
        closeMenu();
        var par = null;
        try { par = (window.parent && window.parent !== window) ? window.parent : null; } catch(e) {}
        var HM = par && par.Home;
        if(HM && typeof HM.forwardToThread === 'function'){
          /* 用存储里的原始消息转发：图片 / 表情包 / 语音 / 网页卡才不会被压成文字 */
          var payload = findMsg(item.id) || { kind: item.kind, text: item.text };
          if(HM.forwardToThread(payload, '聊天')) fwdToast('已转发到短信 / 私信');
          else fwdToast('这条内容转发不了');
        } else {
          fwdToast('从桌面打开聊天后才能转发');
        }
        return;
      }
      if(act === 'fav'){
        setFav([item], !faved);
        closeMenu();
        return;
      }
      if(act === 'album'){
        closeMenu();
        savePicToAlbum(item);
        return;
      }
      if(act === 'multi'){
        closeMenu();
        enterMs(item);
        return;
      }
      if(act === 'del'){
        closeMenu();
        if(confirm('删除这条消息？')) deleteMsgs([item]);
        return;
      }
    });
  }

  /* ---------- 多选 ---------- */
  var selecting = false;
  var multiBar = null;
  var multiCount = null;
  var selectable = [];

  function buildMultiBar(){
    if(multiBar) return;
    multiBar = document.createElement('div');
    multiBar.className = 'ms-bar';
    multiBar.hidden = true;
    multiBar.innerHTML =
      '<span class="ms-count"><b>0</b> 条已选</span>' +
      '<div class="ms-acts">' +
        '<button type="button" data-ms-act="fav">收藏</button>' +
        '<button type="button" data-ms-act="del" class="danger">删除</button>' +
        '<button type="button" data-ms-act="cancel">取消</button>' +
      '</div>';
    document.getElementById('app').appendChild(multiBar);
    multiCount = multiBar.querySelector('.ms-count b');
    multiBar.addEventListener('click', function(e){
      var btn = e.target.closest('[data-ms-act]');
      if(!btn) return;
      var act = btn.dataset.msAct;
      if(act === 'cancel'){ exitMs(); return; }
      var items = selectedItems();
      if(!items.length) return;
      if(act === 'fav'){
        setFav(items, true);
        exitMs();
        return;
      }
      if(act === 'del'){
        if(confirm('删除选中的 ' + items.length + ' 条消息？')){
          deleteMsgs(items);
          exitMs();
        }
      }
    });
  }

  function selectedItems(){
    var out = [];
    chat.querySelectorAll('article.msg.ms-sel').forEach(function(a){
      var it = msgOf(a);
      if(it) out.push(it);
    });
    return out;
  }
  function addDots(){
    selectable.forEach(function(a){
      if(a.querySelector(':scope > .ms-dot')) return;
      var dot = document.createElement('span');
      dot.className = 'ms-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '✓';
      a.appendChild(dot);
    });
  }
  function removeDots(){
    chat.querySelectorAll('article.msg > .ms-dot').forEach(function(d){ d.remove(); });
  }
  function syncMs(){
    var n = chat.querySelectorAll('article.msg.ms-sel').length;
    if(multiCount) multiCount.textContent = String(n);
    if(multiBar){
      multiBar.querySelectorAll('[data-ms-act="fav"],[data-ms-act="del"]').forEach(function(b){
        b.disabled = n === 0;
      });
    }
  }
  function enterMs(start){
    buildMultiBar();
    selecting = true;
    chat.classList.add('ms-on');
    app.classList.add('ms-on');
    selectable = Array.prototype.slice.call(chat.querySelectorAll('article.msg:not(.typing)'));
    selectable.forEach(function(a){ a.classList.remove('ms-sel'); });
    if(start && start.el){
      start.el.classList.add('ms-sel');
      if(start.el.scrollIntoView) start.el.scrollIntoView({ block: 'nearest' });
    }
    addDots();
    if(multiBar) multiBar.hidden = false;
    syncMs();
  }
  function exitMs(){
    selecting = false;
    chat.classList.remove('ms-on');
    app.classList.remove('ms-on');
    removeDots();
    chat.querySelectorAll('article.msg.ms-sel').forEach(function(a){ a.classList.remove('ms-sel'); });
    if(multiBar) multiBar.hidden = true;
  }

  /* 多选状态下点消息 = 勾选，不触发语音/链接等原行为 */
  chat.addEventListener('click', function(e){
    if(!selecting) return;
    var art = e.target.closest('article.msg');
    e.preventDefault();
    e.stopPropagation();
    if(!art || art.classList.contains('typing')) return;
    art.classList.toggle('ms-sel');
    syncMs();
  }, true);

  var msEsc = function(e){
    if(e.key === 'Escape' && selecting) exitMs();
  };
  document.addEventListener('keydown', msEsc);

  /* ---------- 长按 / 右键 ---------- */
  var timer = null;
  var pressEl = null;
  var startX = 0, startY = 0;
  var suppressClick = false;

  function cancelPress(){
    if(timer){ clearTimeout(timer); timer = null; }
    pressEl = null;
  }
  chat.addEventListener('pointerdown', function(e){
    if(selecting || e.button === 2 || e.pointerType === 'mouse') return;
    var art = e.target.closest('article.msg');
    if(!isMsg(art)) return;
    pressEl = art;
    startX = e.clientX;
    startY = e.clientY;
    if(timer) clearTimeout(timer);
    timer = setTimeout(function(){
      timer = null;
      var it = msgOf(pressEl);
      pressEl = null;
      if(!it) return;
      suppressClick = true;
      try { if(navigator.vibrate) navigator.vibrate(8); } catch(err) {}
      openMenu(it);
    }, 480);
  }, { passive: true });

  chat.addEventListener('pointermove', function(e){
    if(!timer) return;
    if(Math.abs(e.clientX - startX) > 9 || Math.abs(e.clientY - startY) > 9) cancelPress();
  }, { passive: true });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function(ev){
    chat.addEventListener(ev, cancelPress, { passive: true });
  });

  chat.addEventListener('click', function(e){
    if(!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  chat.addEventListener('contextmenu', function(e){
    var art = e.target.closest('article.msg');
    if(!isMsg(art)) return;
    e.preventDefault();
    var it = msgOf(art);
    if(it) openMenu(it);
  });

  /* 引用发出去以后（core 调 takeQuote），引用条已由 takeQuote 清掉 */
  window.addEventListener('storage', function(e){
    if(e.key === KEY && selecting) syncMs();
  });
})();
