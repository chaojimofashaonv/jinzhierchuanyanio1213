/* ============================================================
   拍一拍：点聊天里左侧（联系人）消息头像打开拍一拍面板
   按序字卡口径：
   - 字卡是一句动作（「拍了拍你的头」），不是后缀；面板同时预览发出去的样子
   - 第一条永远是「只是拍一拍」（空动作，不靠库）
   - 分组 chips + 两列动作卡；没有字卡时面板也还在，给去字卡库的入口
   - 底部现写一句：存入当前组 / 拍（动作原文入库，主语名字现拼）
   - 发送效果：标准 / 原文 / 加名字 / 自定义模板，记在每条拍一拍消息上
   - 梦角视角（?pov=ta）不开这个面板
   ============================================================ */
(function(){
  "use strict";

  if(/(?:^|[?&])pov=ta(?:&|$)/.test(location.search)) return;
  if(window.YANIO_PREVIEW) return;

  var sheet = null;
  var curGroup = '';

  function readChatDoc(){
    try {
      var d = JSON.parse(localStorage.getItem('yanio.chat.v1') || 'null');
      return d && typeof d === 'object' ? d : null;
    } catch(e) { return null; }
  }
  function names(){
    var d = readChatDoc();
    var p = (d && d.profile) || {};
    var me = String(p.me || '').trim();
    if(!me || me === '序' || me === '我') me = '用户';
    var top = document.querySelector('.peer-name');
    var peer = String(p.name || '').trim() ||
      (top ? String(top.textContent || '').replace(/\s+/g, ' ').trim() : '') || '联系人';
    return { me: me, peer: peer };
  }
  function peerName(){ return names().peer; }
  function matId(){
    var d = readChatDoc();
    return (d && d.profile && d.profile.id) || 'ta';
  }
  function escHtml(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg){
    try { if(window.Y && Y.util && Y.util.toast) Y.util.toast(msg); } catch(e) {}
  }
  function replyApi(){ return window.Y && window.Y.reply; }
  function pokeCfg(){
    var R = replyApi();
    if(!R || !R.load) return { fmt: 'std', tpl: '' };
    try {
      var all = R.load();
      var c = R.cfgFor ? R.cfgFor('chat', all) : all;
      var p = (c && c.poke) || (all && all.poke) || {};
      return {
        fmt: typeof p.fmt === 'string' ? p.fmt : 'std',
        tpl: typeof p.tpl === 'string' ? p.tpl : ''
      };
    } catch(e) { return { fmt: 'std', tpl: '' }; }
  }
  function say(from, action, cfg){
    cfg = cfg || pokeCfg();
    if(window.YanioChat && typeof window.YanioChat.pokeSay === 'function'){
      return window.YanioChat.pokeSay(from, action, cfg.fmt, cfg.tpl);
    }
    var R = replyApi();
    if(R && R.pokeSay) return R.pokeSay(from, action, names(), cfg.fmt, cfg.tpl);
    return String(action == null ? '' : action).trim();
  }

  /* 面板浏览口径（「我发」）：库里的拍一拍全部端出来，哪怕在字卡库里停用了
     也还能挑出来发；TA 主动拍你时抽卡仍走 materials.pool（尊重开关）。 */
  function allPokeItems(){
    var M = window.Y && window.Y.materials;
    if(!M) return [];
    var id = matId();
    var out = [], seen = {};
    function add(x){
      if(!x) return;
      var t = typeof x === 'string' ? x : (x.text || x.title || x.name || '');
      t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
      if(!t || seen[t]) return;
      seen[t] = 1;
      var group = typeof x === 'object' && x.group ? String(x.group).trim() : '';
      out.push({ text: t, group: group || '常用', custom: !(typeof x === 'object' && x.system) });
    }
    try {
      if(M.invalidate) M.invalidate();
      (M.builtin ? (M.builtin('import.拍一拍') || []) : []).forEach(add);
      (M.imported ? (M.imported(id, 'import.拍一拍') || []) : []).forEach(add);
    } catch(e) {}
    return out;
  }
  function groupsOf(items){
    var order = [], map = {};
    items.forEach(function(it){
      var g = it.group || '常用';
      if(!map[g]){ map[g] = []; order.push(g); }
      map[g].push(it);
    });
    return order.map(function(n){ return { name: n, items: map[n] }; });
  }

  /* ---------- 面板 ---------- */
  function buildSheet(){
    var el = document.createElement('div');
    el.className = 'st-sheet poke-sheet';
    el.hidden = true;
    el.innerHTML =
      '<div class="st-backdrop" data-poke-close></div>' +
      '<div class="st-panel pk-panel" role="dialog" aria-modal="true" aria-label="拍一拍">' +
        '<div class="pk-hd">' +
          '<div class="pk-title"><b>拍</b><i>·</i><span id="poke-target"></span></div>' +
          '<button class="pk-x" type="button" data-poke-close aria-label="收起">收起</button>' +
        '</div>' +
        '<div class="pk-chips" id="poke-chips" hidden></div>' +
        '<div class="pk-body">' +
          '<div class="pk-list" id="poke-list"></div>' +
          '<div class="pk-fmt" id="poke-fmt"></div>' +
        '</div>' +
        '<div class="pk-new">' +
          '<input id="poke-input" type="search" maxlength="40" autocomplete="off" placeholder="写一句：拍了拍你的头">' +
          '<button type="button" data-poke-save>存入</button>' +
          '<button type="button" data-poke-go>拍</button>' +
        '</div>' +
      '</div>';

    el.addEventListener('click', function(e){
      if(e.target.closest('[data-poke-close]')){ closeSheet(); return; }
      var g = e.target.closest('[data-poke-group]');
      if(g){ curGroup = g.dataset.pokeGroup || ''; renderSheet(); return; }
      var act = e.target.closest('[data-poke-action]');
      if(act){ doPoke(act.dataset.pokeAction || ''); return; }
      var fmt = e.target.closest('[data-poke-fmt]');
      if(fmt){ setFmt(fmt.dataset.pokeFmt || 'std', null); return; }
      if(e.target.closest('[data-poke-go]')){
        var inp = el.querySelector('#poke-input');
        doPoke(inp ? inp.value.trim() : '');
        return;
      }
      if(e.target.closest('[data-poke-save]')){
        var inp2 = el.querySelector('#poke-input');
        saveAction(inp2 ? inp2.value.trim() : '');
        return;
      }
      if(e.target.closest('[data-poke-cards]')){
        closeSheet();
        if(window.parent && window.parent !== window){
          try { window.parent.postMessage('yanio:cards', '*'); } catch(e2) {}
        } else {
          location.href = 'index.html';
        }
        return;
      }
    });
    el.addEventListener('keydown', function(e){
      if(e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      var inp = e.target.closest('#poke-input, #poke-tpl');
      if(!inp) return;
      e.preventDefault();
      if(inp.id === 'poke-input'){
        doPoke(inp.value.trim());
      } else {
        setFmt('tpl', inp.value);
      }
    });
    el.addEventListener('change', function(e){
      var tpl = e.target.closest('#poke-tpl');
      if(tpl) setFmt('tpl', tpl.value);
    });
    (document.getElementById('app') || document.body).appendChild(el);
    return el;
  }

  function setFmt(fmt, tpl){
    var R = replyApi();
    if(!R || !R.setPokeFormat) return;
    R.setPokeFormat(fmt, tpl == null ? undefined : tpl);
    renderSheet();
  }

  function renderSheet(){
    if(!sheet) return;
    var target = sheet.querySelector('#poke-target');
    if(target) target.textContent = peerName();

    var items = allPokeItems();
    var groups = groupsOf(items);
    if(!groups.some(function(g){ return g.name === curGroup; })){
      curGroup = groups.length ? groups[0].name : '';
    }
    var cfg = pokeCfg();

    var chips = sheet.querySelector('#poke-chips');
    if(chips){
      if(groups.length){
        chips.hidden = false;
        chips.innerHTML = groups.map(function(g){
          return '<button type="button" class="pk-chip' + (g.name === curGroup ? ' on' : '') +
            '" data-poke-group="' + escHtml(g.name) + '">' + escHtml(g.name) +
            '<i>' + g.items.length + '</i></button>';
        }).join('');
      } else {
        chips.hidden = true;
        chips.innerHTML = '';
      }
    }

    var list = sheet.querySelector('#poke-list');
    if(list){
      var cur = null;
      groups.forEach(function(g){ if(g.name === curGroup) cur = g; });
      var html =
        '<button type="button" class="pk-i" data-poke-action="">' +
          '<span class="pk-say">只是拍一拍</span>' +
          '<span class="pk-line">' + escHtml(say('me', '', cfg)) + '</span>' +
        '</button>';
      if(cur && cur.items.length){
        html += cur.items.map(function(it){
          return '<button type="button" class="pk-i" data-poke-action="' + escHtml(it.text) + '">' +
            '<span class="pk-say">' + escHtml(it.text) + '</span>' +
            '<span class="pk-line">' + escHtml(say('me', it.text, cfg)) + '</span>' +
          '</button>';
        }).join('');
      } else {
        html += '<div class="pk-empty">' +
          '<p>还没有拍一拍字卡。</p>' +
          '<span>写一句动作存进来，或去字卡库「聊天字卡 → 拍一拍」添几张。</span>' +
          '<button class="pk-go-cards" type="button" data-poke-cards>去字卡库</button>' +
        '</div>';
      }
      list.innerHTML = html;
    }

    var fmtBar = sheet.querySelector('#poke-fmt');
    if(fmtBar){
      var R = replyApi();
      var fmts = (R && R.POKE_FMTS) || ['std', 'raw', 'subj', 'tpl'];
      var fnames = (R && R.POKE_FMT_NAME) || { std: '标准', raw: '原文', subj: '加名字', tpl: '自定义' };
      var tplDef = (R && R.POKE_TPL_DEF) || '{拍} {动作}';
      fmtBar.innerHTML =
        '<div class="pk-fmt-row"><span class="pk-fmt-lb">发送效果</span>' +
          fmts.map(function(k){
            return '<button type="button" class="pk-fmt-b' + (k === cfg.fmt ? ' on' : '') +
              '" data-poke-fmt="' + escHtml(k) + '">' + escHtml(fnames[k] || k) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="pk-fmt-tpl"' + (cfg.fmt === 'tpl' ? '' : ' hidden') + '>' +
          '<input id="poke-tpl" type="search" maxlength="120" autocomplete="off" placeholder="' +
            escHtml(tplDef) + '" value="' + escHtml(cfg.tpl) + '">' +
          '<span class="pk-fmt-tip">{我} 我的称呼 · {TA} 对方 · {拍} 谁拍的 · {被拍} 被拍的人 · {动作} 卡上原文</span>' +
        '</div>';
    }
  }

  function focusInput(){
    if(!sheet) return;
    var inp = sheet.querySelector('#poke-input');
    if(inp){ try { inp.focus(); } catch(e) {} }
  }

  function doPoke(action){
    var cfg = pokeCfg();
    var act = String(action == null ? '' : action).trim();
    closeSheet();
    if(window.YanioChat && typeof window.YanioChat.sendPoke === 'function'){
      window.YanioChat.sendPoke(act, cfg.fmt, cfg.tpl);
      return;
    }
    /* 兜底：core 没加载时也落一行系统话 */
    var chat = document.getElementById('chat');
    var typing = document.getElementById('typing');
    if(!chat || !typing) return;
    var line = document.createElement('div');
    line.className = 'sys-line poke';
    var span = document.createElement('span');
    span.textContent = say('me', act, cfg);
    line.appendChild(span);
    chat.insertBefore(line, typing);
    chat.scrollTop = chat.scrollHeight;
    setTimeout(function(){
      if(window.YanioChat && window.YanioChat.pokeReply) window.YanioChat.pokeReply();
    }, 620);
  }

  function saveAction(text){
    var t = String(text == null ? '' : text).trim();
    if(!t){ toast('先写一句要做的事，比如「拍了拍你的头」。'); focusInput(); return; }
    var M = window.Y && window.Y.materials;
    if(!M || !M.addText){ toast('字卡库还没准备好'); return; }
    var groups = groupsOf(allPokeItems());
    var gname = curGroup || (groups[0] && groups[0].name) || '常用';
    var dup = groups.some(function(g){
      return g.name === gname && g.items.some(function(it){ return it.text === t; });
    });
    if(dup){
      toast('这句已经在「' + gname + '」里了');
      return;
    }
    try {
      if(M.invalidate) M.invalidate();
      M.addText(matId(), 'import.拍一拍', { text: t, group: gname });
      if(M.invalidate) M.invalidate();
    } catch(e) {}
    curGroup = gname;
    var inp = sheet && sheet.querySelector('#poke-input');
    if(inp) inp.value = '';
    toast('存进「' + gname + '」，下次从上面挑。');
    renderSheet();
  }

  function openSheet(){
    if(!sheet) sheet = buildSheet();
    renderSheet();
    sheet.hidden = false;
    var inp = sheet.querySelector('#poke-input');
    if(inp) inp.value = '';
  }
  function closeSheet(){
    if(sheet) sheet.hidden = true;
  }

  /* ---------- 点聊天左侧（联系人）消息头像打开 ----------
     消息是动态插的，挂 #chat 事件委托；顶栏头像归状态面板（status.js）
     只开不关：面板已经开着时再点头像保持原样（点头像的意图是「拍他」） */
  (function bindMsgAvatar(){
    var chat = document.getElementById('chat');
    if(!chat) return;
    chat.addEventListener('click', function(e){
      var ava = e.target.closest('.avatar');
      if(!ava) return;
      var msg = ava.closest('.msg.left');
      if(!msg || msg.id === 'typing') return;
      e.stopPropagation();
      if(sheet && !sheet.hidden) return;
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
