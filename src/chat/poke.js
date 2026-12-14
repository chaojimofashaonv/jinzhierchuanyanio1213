/* ============================================================
   拍一拍：点聊天里左侧（联系人）消息头像打开拍一拍面板
   参考「情绪字卡」的做法：
   - 系统预设拍一拍 + 字卡库「拍一拍」分类合并出 chips，点卡直接拍
   - 拍了在聊天流里落一条系统话「你拍了拍「TA」 · 后缀」（与 TA 拍你同一套胶囊）
   - 拍完 TA 走 core 的回复队列回话（window.YanioChat.pokeReply）
   - 不新增存储键：预设写在代码里，自定义卡读字卡库 import.拍一拍
   - 梦角视角（?pov=ta）不开这个面板
   ============================================================ */
(function(){
  "use strict";

  if(/(?:^|[?&])pov=ta(?:&|$)/.test(location.search)) return;
  if(window.YANIO_PREVIEW) return;

  /* 系统预设拍一拍已写入字卡库 import.拍一拍 的内置卡（shared/materials.js），
     和自定义卡共用同一份池子，字卡库里关掉哪张这里就少哪张。 */
  var sheet = null;

  function readChatDoc(){
    try {
      var d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null');
      return d && typeof d === 'object' ? d : null;
    } catch(e) { return null; }
  }
  function peerName(){
    var d = readChatDoc();
    return (d && d.profile && d.profile.name) || '联系人';
  }
  function matId(){
    var d = readChatDoc();
    return (d && d.profile && d.profile.id) || 'ta';
  }
  /* 字卡库「拍一拍」分类：桌面刚加的卡，聊天页（iframe 常驻）也能立刻读到 */
  function pokeItems(){
    var M = window.Y && window.Y.materials;
    if(!M || !M.pool) return [];
    var out = [];
    try {
      if(M.invalidate) M.invalidate();
      var id = matId();
      M.pool(id, 'import.拍一拍').forEach(function(x){
        var t = x && (x.text || x.title || x.name);
        t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
        if(!t) return;
        var custom = !(x && typeof x === 'object' && x.system);
        out.push({ id: (x && x.id) || ('mat-' + t), text: t, custom: custom });
      });
    } catch(e) { out = []; }
    return out;
  }
  /* 预设在前，自定义在后，按文字去重 */
  function pokeCards(){
    var seen = {}, out = [];
    pokeItems().forEach(function(c){
      if(seen[c.text]) return;
      seen[c.text] = 1;
      out.push(c);
    });
    return out;
  }
  function escHtml(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 拍 ---------- */
  function nearBottom(){
    var chat = document.getElementById('chat');
    if(!chat) return true;
    return chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140;
  }
  function scrollBottom(smooth){
    var chat = document.getElementById('chat');
    if(!chat) return;
    try { chat.scrollTo({ top: chat.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); }
    catch(e) { chat.scrollTop = chat.scrollHeight; }
  }
  function poke(suffix){
    var chat = document.getElementById('chat');
    var typing = document.getElementById('typing');
    if(!chat || !typing) return;
    var line = document.createElement('div');
    line.className = 'sys-line poke';
    var span = document.createElement('span');
    span.textContent = '你拍了拍「' + peerName() + '」' + (suffix ? ' · ' + suffix : '');
    line.appendChild(span);
    var stick = nearBottom();
    chat.insertBefore(line, typing);
    if(stick) scrollBottom(true);
    closeSheet();
    /* 拍完 TA 按回复设置回话 */
    setTimeout(function(){
      if(window.YanioChat && window.YanioChat.pokeReply) window.YanioChat.pokeReply();
    }, 620);
  }

  /* ---------- 面板 ---------- */
  function buildSheet(){
    var el = document.createElement('div');
    el.className = 'st-sheet poke-sheet';
    el.hidden = true;
    el.innerHTML =
      '<div class="st-backdrop" data-poke-close></div>' +
      '<div class="st-panel" role="dialog" aria-modal="true" aria-label="拍一拍">' +
        '<div class="st-head"><b>拍一拍</b><button class="st-close" type="button" data-poke-close aria-label="关闭">×</button></div>' +
        '<div class="st-me-preview poke-preview" id="poke-preview"></div>' +
        '<button class="st-go st-go-me" type="button" id="poke-random">随便拍一下</button>' +
        '<div class="st-gt">拍一拍字卡 · 点了就拍</div>' +
        '<div class="st-chips" id="poke-chips"></div>' +
        '<div class="st-note" id="poke-note"></div>' +
        '<button class="st-go ghost" type="button" id="poke-go-cards">去字卡库添加拍一拍</button>' +
      '</div>';
    el.addEventListener('click', function(e){
      if(e.target.closest('[data-poke-close]')){ closeSheet(); return; }
      if(e.target.closest('#poke-random')){
        var cards = pokeCards();
        var pick = cards[Math.floor(Math.random() * cards.length)];
        poke(pick ? pick.text : '');
        return;
      }
      var chip = e.target.closest('[data-poke-suffix]');
      if(chip){ poke(chip.dataset.pokeSuffix); return; }
      if(e.target.closest('#poke-go-cards')){
        closeSheet();
        if(window.parent && window.parent !== window){
          try { window.parent.postMessage('yanio:cards', '*'); } catch(e2) {}
        } else {
          location.href = 'index.html';
        }
      }
    });
    (document.getElementById('app') || document.body).appendChild(el);
    return el;
  }
  function renderSheet(){
    if(!sheet) return;
    var preview = sheet.querySelector('#poke-preview');
    if(preview){
      preview.innerHTML = '';
      /* 预览头像：顶栏的优先，兜底拿左侧消息里的 */
      var ava = document.querySelector('.topbar .peer .avatar') ||
                document.querySelector('.msg.left .avatar');
      if(ava) preview.appendChild(ava.cloneNode(true));
      var t = document.createElement('span');
      t.className = 'poke-preview-t';
      t.textContent = '轻轻拍一下「' + peerName() + '」，看 TA 什么反应';
      preview.appendChild(t);
    }
    var chips = sheet.querySelector('#poke-chips');
    if(chips){
      chips.innerHTML = pokeCards().map(function(c){
        return '<button class="st-chip' + (c.custom ? ' custom' : '') + '" type="button" data-poke-suffix="' + escHtml(c.text) + '">' +
          '<span>' + escHtml(c.text) + '</span></button>';
      }).join('');
    }
    var all = pokeItems();
    var custom = all.filter(function(c){ return c.custom; }).length;
    var preset = all.length - custom;
    var note = sheet.querySelector('#poke-note');
    if(note){
      note.textContent = '预设 ' + preset + ' 条' + (custom ? '，字卡库自定义 ' + custom + ' 条' : '') +
        '。点字卡直接拍；想要自己的拍一拍，去桌面「字卡库 → 自行添加字卡 → 聊天 → 拍一拍」加。';
    }
  }
  function openSheet(){
    if(!sheet) sheet = buildSheet();
    renderSheet();
    sheet.hidden = false;
  }
  function closeSheet(){
    if(sheet) sheet.hidden = true;
  }

  /* ---------- 点聊天左侧（联系人）消息头像打开 ----------
     消息是动态插的，挂 #chat 事件委托；顶栏头像归状态面板（status.js） */
  (function bindMsgAvatar(){
    var chat = document.getElementById('chat');
    if(!chat) return;
    chat.addEventListener('click', function(e){
      var ava = e.target.closest('.avatar');
      if(!ava) return;
      var msg = ava.closest('.msg.left');
      if(!msg || msg.id === 'typing') return;
      e.stopPropagation();
      openSheet();
    });
  })();
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && sheet && !sheet.hidden){
      e.stopPropagation();
      closeSheet();
    }
  }, true);
  /* 点到面板外面（聊天区、输入框、空白）就收起 */
  document.addEventListener('pointerdown', function(e){
    if(!sheet || sheet.hidden) return;
    if(e.target.closest('.poke-sheet .st-panel')) return;
    closeSheet();
  }, true);
})();
