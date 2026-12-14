/* ============================================================
   yanio · 聊天美化
   昵称 / 聊天壁纸 / 顶栏与输入栏 / 气泡外观，全部存在本机
   壁纸写入沿用 yanio.chat.style.v1，新字段都是可缺省的。
   ============================================================ */
(function(){
  "use strict";
  var KEY = 'yanio.chat.style.v1';
  var CHAT_KEY = 'yanio.chat.v1';
  var NAMES_KEY = 'yanio.chat.names.v2';
  var D = {
    peer: '联系人', me: '用户', bg: '', fit: 'cover',
    bgList: [], bgIdx: -1,
    peerAvatar: '', meAvatar: '',
    avatarShape: 'rounded',
    fontFile: '',
    bgX: 50, bgY: 50, bgScale: 100,
    barsFull: false, headOp: 92, inputOp: 92,
    receipts: true,
    bubbleOn: false,
    inBg: 'rgba(255,255,255,.9)', inInk: '#26241f',
    outBg: 'rgba(240,236,226,.94)', outInk: '#26241f',
    radius: 18, fontSize: 15,
    bubbleAlpha: 100, bubblePad: 18, metaInk: '',
    fontFamily: '', fontCss: '', bubbleCss: ''
  };
  var fontCache = {};
  var PRESETS = [
    { id: 'glass', name: '玻璃', inBg: 'rgba(255,255,255,.9)', inInk: '#26241f', outBg: 'rgba(240,236,226,.94)', outInk: '#26241f' },
    { id: 'mist', name: '雾蓝', inBg: 'rgba(214,234,255,.94)', inInk: '#13243c', outBg: '#7fb2ff', outInk: '#081a30' },
    { id: 'deep', name: '深海', inBg: 'rgba(40,60,94,.94)', inInk: '#eaf2ff', outBg: '#3f6fae', outInk: '#ffffff' },
    { id: 'pink', name: '樱粉', inBg: 'rgba(255,255,255,.95)', inInk: '#33262b', outBg: '#f6c6d8', outInk: '#4a2230' }
  ];
  var st = load();
  applyReceipts();
  applyCustomCss();

  /* 桌面【设置 → 形象】改的是同一份昵称 / 头像：嵌在桌面 iframe 里时，
     父页写入 localStorage 会在本页触发 storage，收起来也能即时换掉。 */
  window.addEventListener('storage', function(e){
    if(!e || (e.key !== KEY && e.key !== CHAT_KEY)) return;
    st = load();
    applyNames();
    applyAvatars();
    applyReceipts();
  });

  function $(id){ return document.getElementById(id); }
  function num(v, def, min, max){
    var n = Number(v);
    if(!isFinite(n)) return def;
    return Math.max(min, Math.min(max, Math.round(n)));
  }
  function load(){
    var o = {};
    try {
      var raw = localStorage.getItem(KEY);
      o = raw ? JSON.parse(raw) : {};
    } catch(e) { o = {}; }
    var out = {}, k;
    for(k in D) out[k] = D[k];
    /* 只认本页认识的字段：头像库 / 昵称库 / 自动轮换等桌面字段不能被这里写丢 */
    for(k in D) if(o[k] !== undefined) out[k] = o[k];
    out.bgX = num(out.bgX, 50, 0, 100);
    out.bgY = num(out.bgY, 50, 0, 100);
    out.bgScale = num(out.bgScale, 100, 100, 300);
    out.headOp = num(out.headOp, 92, 0, 100);
    out.inputOp = num(out.inputOp, 92, 0, 100);
    out.barsFull = !!out.barsFull;
    /* 消息回执默认开；只有明确写过 false 才关闭 */
    out.receipts = out.receipts !== false;
    out.fontSize = num(out.fontSize, 15, 12, 22);
    out.bubbleAlpha = num(out.bubbleAlpha, 100, 0, 100);
    out.bubblePad = num(out.bubblePad, 18, 8, 26);
    out.metaInk = typeof out.metaInk === 'string' ? out.metaInk.slice(0, 24) : '';
    /* 壁纸图库：最多 12 张；老的单张 bg 自动迁进列表，之后只读写 bgList */
    out.bgList = Array.isArray(out.bgList)
      ? out.bgList.filter(function(s){ return typeof s === 'string' && s; }).slice(-12)
      : [];
    if(!out.bgList.length && typeof out.bg === 'string' && out.bg){ out.bgList = [out.bg]; }
    out.bg = '';
    out.bgIdx = num(out.bgIdx, out.bgList.length ? 0 : -1, -1, Math.max(-1, out.bgList.length - 1));
    out.fontFile = typeof out.fontFile === 'string' ? out.fontFile : '';
    out.avatarShape = out.avatarShape === 'circle' ? 'circle' : 'rounded';
    out.fontFamily = typeof out.fontFamily === 'string' ? out.fontFamily.slice(0, 60) : '';
    out.fontCss = typeof out.fontCss === 'string' ? out.fontCss.slice(0, 4000) : '';
    out.bubbleCss = typeof out.bubbleCss === 'string' ? out.bubbleCss.slice(0, 4000) : '';
    /* 头像只收本机生成的小图 dataURL；别的手写值一律当没设置，避免把页面撑坏 */
    ['peerAvatar', 'meAvatar'].forEach(function(k){
      if(typeof out[k] !== 'string' || !/^data:image\//i.test(out[k]) || out[k].length > 1600000) out[k] = '';
    });
    /* 旧默认的「玻璃」气泡是给深色极光底的（白字半透明），在浅色纸面上看不见；
       只有原封不动没改过的旧默认才迁到浅色玻璃，用户自己调过的颜色不动。 */
    if(out.inBg === 'rgba(255,255,255,.16)' && out.inInk === '#faf7f0'){
      out.inBg = D.inBg; out.inInk = D.inInk;
    }
    if(['cover','contain','tile','stretch'].indexOf(out.fit) < 0) out.fit = 'cover';
    try {
      if(!localStorage.getItem(NAMES_KEY)){
        if(!out.me || out.me === '序' || out.me === '我') out.me = '用户';
        if(!out.peer) out.peer = '联系人';
        localStorage.setItem(NAMES_KEY, '1');
      }
    } catch(e) {}
    return out;
  }
  function save(){
    try {
      /* 合并写：只覆盖本页管的外观字段，保留桌面「形象」写的头像库 / 昵称库 / 轮换配置 */
      var cur = {};
      try { cur = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch(e) { cur = {}; }
      for(var k in st) cur[k] = st[k];
      localStorage.setItem(KEY, JSON.stringify(cur));
      return true;
    }
    catch(e) { return false; }
  }
  function chatData(){
    try {
      var raw = localStorage.getItem(CHAT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch(e) { return null; }
  }
  function writeChat(d){
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(d)); } catch(e) {}
  }
  function peerName(){
    var d = chatData();
    return (d && d.profile && d.profile.name) || st.peer || '联系人';
  }
  function meName(){
    var d = chatData();
    return (d && d.profile && d.profile.me) || st.me || '用户';
  }
  function initial(name, fallback){
    var s = String(name || '').trim();
    if(!s) return fallback;
    var ch = Array.from(s)[0];
    return /[a-z]/i.test(ch) ? ch.toUpperCase() : ch;
  }
  function setVar(k, v){ document.documentElement.style.setProperty(k, v); }
  function setText(id, v){
    var el = $(id);
    if(el && el.textContent !== String(v)) el.textContent = v;
  }

  /* ---------------- 昵称 ---------------- */
  function applyNames(){
    var pn = peerName(), mn = meName(), pi = initial(pn, '联'), mi = initial(mn, '用');
    var nameEl = document.querySelector('.peer-name');
    if(nameEl && nameEl.textContent !== pn) nameEl.textContent = pn;
    setText('csPvName', pn);
    document.querySelectorAll('.avatar-yan i').forEach(function(el){ if(el.textContent !== pi) el.textContent = pi; });
    document.querySelectorAll('.avatar-xu i').forEach(function(el){ if(el.textContent !== mi) el.textContent = mi; });
    document.title = pn + ' · yanio';
    var pe = $('csPeer'), me = $('csMe');
    if(pe && document.activeElement !== pe) pe.value = pn;
    if(me && document.activeElement !== me) me.value = mn;
  }
  function setNames(which, value){
    var v = String(value || '').trim();
    if(!v) v = which === 'peer' ? '联系人' : '用户';
    if(which === 'peer') st.peer = v; else st.me = v;
    var d = chatData();
    if(d && d.profile){
      if(which === 'peer') d.profile.name = v; else d.profile.me = v;
      writeChat(d);
    }
    save();
    applyNames();
  }

  /* ---------------- 头像 ----------------
     图片压成小方图存 dataURL（和壁纸同一个键，字段可缺省）。
     CSS 变量交给 settings.css 铺到顶栏与每条消息头像上。 */
  function avaKey(which){ return which === 'peer' ? 'peerAvatar' : 'meAvatar'; }
  function avaData(which){
    var v = st[avaKey(which)];
    return /^data:image\//i.test(v || '') ? v : '';
  }
  function paintThumb(id, data){
    var el = $(id);
    if(!el) return;
    el.classList.toggle('has-img', !!data);
    el.style.backgroundImage = data ? 'url("' + data + '")' : '';
  }
  function applyAvatars(){
    var pa = avaData('peer'), ma = avaData('me');
    var app = $('app');
    if(app){
      app.classList.toggle('ava-peer', !!pa);
      app.classList.toggle('ava-me', !!ma);
    }
    setVar('--cs-ava-peer', pa ? 'url("' + pa + '")' : 'none');
    setVar('--cs-ava-me', ma ? 'url("' + ma + '")' : 'none');
    paintThumb('csAvaPeerPrev', pa);
    paintThumb('csAvaMePrev', ma);
    setText('csAvaPeerVal', pa ? '已设置' : '默认');
    setText('csAvaMeVal', ma ? '已设置' : '默认');
    var pr = $('csAvaPeerRm'), mr = $('csAvaMeRm');
    if(pr) pr.hidden = !pa;
    if(mr) mr.hidden = !ma;
    document.body.classList.toggle('ava-round', st.avatarShape === 'circle');
    document.querySelectorAll('#csAvaShape [data-shape]').forEach(function(b){
      b.classList.toggle('on', b.dataset.shape === st.avatarShape);
    });
  }
  function commitAvatar(which, data){
    var k = avaKey(which), old = st[k];
    st[k] = data;
    if(save()){ applyAvatars(); return true; }
    st[k] = old;
    return false;
  }
  function resetAvatar(which){
    st[avaKey(which)] = '';
    save();
    applyAvatars();
  }
  function readAvatar(file, which){
    if(!file || !/^image\//.test(file.type)) return;
    if(file.size > 12 * 1024 * 1024){ alert('图片太大，换一张 12MB 以内的吧'); return; }
    var reader = new FileReader();
    reader.onload = function(){
      var img = new Image();
      img.onload = function(){
        var tries = [[320, .92], [240, .9], [160, .86], [96, .82]];
        for(var i = 0; i < tries.length; i++){
          var data = encodeImg(img, tries[i][0], tries[i][1], true);
          if(data && commitAvatar(which, data)) return;
        }
        alert('这张图处理后还是太大，本地放不下，换一张小一点的吧');
      };
      img.onerror = function(){ alert('这张图片读不出来，换一张试试'); };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  /* ---------------- 壁纸 ----------------
     多张壁纸：大图存 IndexedDB（mref 引用），bgList 里不放整段图片；
     老的单张 bg 在 load 时已经迁进 bgList，之后只认 bgList + bgIdx。 */
  var bgCache = {};
  var pendingBgDel = null;

  function mediaStore(){
    try { return window.Y && window.Y.store && window.Y.store.media ? window.Y.store.media : null; }
    catch(e) { return null; }
  }
  function currentBg(){
    var list = st.bgList || [];
    var i = Number(st.bgIdx);
    if(i >= 0 && i < list.length) return list[i];
    return '';
  }
  function resolveRef(ref, cb){
    if(!ref) return cb('');
    if(String(ref).indexOf('mref:') !== 0) return cb(String(ref));
    if(bgCache[ref] !== undefined) return cb(bgCache[ref]);
    var m = mediaStore();
    if(!m) return cb('');
    var sync = '';
    try { sync = m.src(ref) || ''; } catch(e) {}
    if(sync){ bgCache[ref] = sync; return cb(sync); }
    bgCache[ref] = '';
    m.getRaw(m.nameFrom(ref)).then(function(v){
      bgCache[ref] = v || '';
      cb(bgCache[ref]);
    }, function(){ bgCache[ref] = ''; cb(''); });
  }
  function bgSize(){
    var scale = num(st.bgScale, 100, 100, 300);
    if(st.fit === 'contain') return 'contain';
    if(st.fit === 'tile') return 'auto';
    if(st.fit === 'stretch') return '100% 100%';
    return scale === 100 ? 'cover' : scale + '% auto';
  }
  function bgPos(){
    return num(st.bgX, 50, 0, 100) + '% ' + num(st.bgY, 50, 0, 100) + '%';
  }
  function paintBgLayers(src, on){
    var url = on && src ? 'url("' + String(src).replace(/"/g, '%22') + '")' : '';
    var size = bgSize(), pos = bgPos();
    var repeat = st.fit === 'tile' ? 'repeat' : 'no-repeat';
    [ $('userBg'), $('csBgPrev'), $('csPvBg') ].forEach(function(layer){
      if(!layer) return;
      layer.style.backgroundImage = url;
      layer.style.backgroundSize = size;
      layer.style.backgroundRepeat = repeat;
      layer.style.backgroundPosition = pos;
    });
  }
  function applyBg(){
    var active = currentBg();
    var on = !!active;
    var src = active ? (active.indexOf('mref:') === 0 ? (bgCache[active] || '') : active) : '';
    paintBgLayers(src, on);
    if(active && active.indexOf('mref:') === 0 && !bgCache[active]){
      resolveRef(active, function(v){
        if(currentBg() !== active) return;
        paintBgLayers(v, true);
      });
    }
    var bgLayer = $('userBg');
    if(bgLayer) bgLayer.classList.toggle('on', on);
    var app = $('app');
    if(app) app.classList.toggle('has-bg', on);
    setText('csBgCap', on ? '自定义壁纸' : '默认 · 素白');
    setText('csBgVal', on ? '已设置' : '默认');
    var rm = $('csBgRm');
    if(rm) rm.hidden = !on;
    document.querySelectorAll('#csFit [data-fit]').forEach(function(b){
      b.classList.toggle('on', b.dataset.fit === st.fit);
    });
    renderBgGallery();
    applyBars();
  }

  /* 图库：横向缩略图；点缩略图切换，点右上角 × 删除（5 秒内可撤销） */
  function renderBgGallery(){
    var gal = $('csBgGal'), grid = $('csBgGalGrid'), count = $('csBgGalCount');
    var list = st.bgList || [];
    /* 删到空也要留意图库，让「撤销删除」还能点到 */
    if(gal) gal.hidden = !list.length && !pendingBgDel;
    if(count) count.textContent = list.length;
    if(!grid) return;
    var sig = list.join('\u0001') + '#' + st.bgIdx;
    if(grid.dataset.sig === sig){
      grid.querySelectorAll('.cs-bgthumb').forEach(function(cell){
        cell.classList.toggle('on', Number(cell.dataset.i) === Number(st.bgIdx));
      });
      return;
    }
    grid.dataset.sig = sig;
    grid.innerHTML = '';
    list.forEach(function(ref, i){
      var cell = document.createElement('div');
      cell.className = 'cs-bgthumb' + (i === Number(st.bgIdx) ? ' on' : '');
      cell.dataset.i = String(i);
      cell.innerHTML =
        '<button type="button" class="cs-bgthumb-pick" data-bgpick="' + i + '" aria-label="使用这张壁纸"></button>' +
        '<button type="button" class="cs-bgthumb-del" data-bgdel="' + i + '" aria-label="删除这张壁纸">×</button>';
      var pick = cell.querySelector('.cs-bgthumb-pick');
      grid.appendChild(cell);
      resolveRef(ref, function(v){
        if(v && pick.isConnected) pick.style.backgroundImage = 'url("' + v.replace(/"/g, '%22') + '")';
      });
    });
  }

  function finalizeBgDelete(){
    if(!pendingBgDel) return;
    clearTimeout(pendingBgDel.timer);
    var ref = pendingBgDel.ref;
    pendingBgDel = null;
    var undo = $('csBgGalUndo');
    if(undo) undo.hidden = true;
    if(ref && ref.indexOf('mref:') === 0 && (st.bgList || []).indexOf(ref) < 0){
      var m = mediaStore();
      if(m && m.remove) m.remove(m.nameFrom(ref));
    }
    renderBgGallery();
  }
  function deleteBgAt(idx){
    var list = (st.bgList || []).slice();
    if(idx < 0 || idx >= list.length) return;
    finalizeBgDelete();
    var ref = list[idx];
    list.splice(idx, 1);
    var cur = Number(st.bgIdx);
    if(cur === idx) st.bgIdx = list.length ? Math.min(idx, list.length - 1) : -1;
    else if(cur > idx) st.bgIdx = cur - 1;
    st.bgList = list;
    pendingBgDel = { ref: ref, index: idx };
    pendingBgDel.timer = setTimeout(finalizeBgDelete, 5000);
    var undo = $('csBgGalUndo');
    if(undo) undo.hidden = false;
    save(); applyBg();
  }
  function undoBgDelete(){
    if(!pendingBgDel) return;
    clearTimeout(pendingBgDel.timer);
    var list = (st.bgList || []).slice();
    var idx = Math.max(0, Math.min(pendingBgDel.index, list.length));
    list.splice(idx, 0, pendingBgDel.ref);
    st.bgList = list;
    st.bgIdx = idx;
    pendingBgDel = null;
    var undo = $('csBgGalUndo');
    if(undo) undo.hidden = true;
    save(); applyBg();
  }

  /* ---------------- 顶栏 / 输入栏 ---------------- */
  function applyBars(){
    var full = !!st.barsFull;
    var head = full ? 0 : num(st.headOp, 92, 0, 100) / 100;
    var input = full ? 0 : num(st.inputOp, 92, 0, 100) / 100;
    /* 整条颜色都拼好再交给 CSS：部分 WebView 不认 color 里的 var() 透明通道 */
    setVar('--cs-head-bg', 'rgba(246,246,245,' + head + ')');
    setVar('--cs-input-bg', 'rgba(246,246,245,' + input + ')');
    setVar('--cs-input-bg-mid', 'rgba(246,246,245,' + (input * 0.42).toFixed(3) + ')');
    var app = $('app');
    if(app) app.classList.toggle('bars-clear', full || head === 0);
    var h = $('csHeadOp'), i = $('csInputOp');
    if(h && document.activeElement !== h) h.value = num(st.headOp, 92, 0, 100);
    if(i && document.activeElement !== i) i.value = num(st.inputOp, 92, 0, 100);
    setText('csHeadOpVal', (full ? 0 : num(st.headOp, 92, 0, 100)) + '%');
    setText('csInputOpVal', (full ? 0 : num(st.inputOp, 92, 0, 100)) + '%');
    var sw = $('csBarsFullSw');
    if(sw) sw.classList.toggle('on', full);
    var row = $('csBarsFull');
    if(row){
      row.classList.toggle('on', full);
      row.setAttribute('aria-checked', full ? 'true' : 'false');
    }
    ['csBgX','csBgY','csBgScale'].forEach(function(id){
      var el = $(id);
      if(!el) return;
      var v = id === 'csBgX' ? num(st.bgX, 50, 0, 100)
        : id === 'csBgY' ? num(st.bgY, 50, 0, 100)
        : num(st.bgScale, 100, 100, 300);
      if(document.activeElement !== el) el.value = v;
      setText(id + 'Val', v + '%');
    });
  }

  /* ---------------- 消息回执 ----------------
     只切聊天页的显示：CSS 用 body.no-receipts 把 meta 里的回执段收掉，
     存储里的消息内容完全不动。 */
  function applyReceipts(){
    var on = st.receipts !== false;
    document.body.classList.toggle('no-receipts', !on);
    var sw = $('csReceiptsSw');
    if(sw) sw.classList.toggle('on', on);
    var row = $('csReceipts');
    if(row) row.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  /* ---------------- 气泡 ---------------- */
  function hex(c){
    if(!c) return '#ffffff';
    c = String(c).trim();
    if(c.charAt(0) === '#'){
      if(c.length === 4) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      return c.slice(0, 7);
    }
    var m = c.match(/rgba?\(([^)]+)\)/);
    if(!m) return '#ffffff';
    var p = m[1].split(',').map(function(x){ return Math.max(0, Math.min(255, parseInt(x, 10) || 0)); });
    return '#' + p.slice(0, 3).map(function(x){ return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  /* 底色浓度只改背景 alpha，文字始终清晰 */
  function withAlpha(c, a){
    if(a >= .999) return c;
    var r = 255, g = 255, b = 255;
    var m = String(c || '').match(/rgba?\(([^)]+)\)/i);
    if(m){
      var p = m[1].split(',').map(Number);
      r = p[0] || 0; g = p[1] || 0; b = p[2] || 0;
    } else {
      var h = hex(c);
      r = parseInt(h.slice(1, 3), 16) || 0;
      g = parseInt(h.slice(3, 5), 16) || 0;
      b = parseInt(h.slice(5, 7), 16) || 0;
    }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, a)) + ')';
  }

  function applyBubbles(){
    var b = document.body;
    var alpha = num(st.bubbleAlpha, 100, 0, 100) / 100;
    var pad = num(st.bubblePad, 18, 8, 26);
    if(st.bubbleOn){
      b.dataset.bubble = 'on';
      var r = Math.max(6, Math.min(28, Number(st.radius) || 18));
      setVar('--cs-in-bg', withAlpha(st.inBg, alpha));
      setVar('--cs-in-ink', st.inInk);
      setVar('--cs-out-bg', withAlpha(st.outBg, alpha));
      setVar('--cs-out-ink', st.outInk);
      setVar('--cs-r', r + 'px');
      setVar('--cs-tail', Math.min(6, r) + 'px');
      setVar('--cs-fs', (Number(st.fontSize) || 15) + 'px');
      setVar('--cs-pad-x', pad + 'px');
      setVar('--cs-pad-y', Math.max(4, Math.round(pad * 0.66)) + 'px');
    } else {
      delete b.dataset.bubble;
    }
    if(st.metaInk) setVar('--cs-meta', st.metaInk);
    else document.documentElement.style.removeProperty('--cs-meta');
    syncBubbleUI();
  }

  function activePreset(){
    return PRESETS.filter(function(p){
      return p.inBg === st.inBg && p.inInk === st.inInk && p.outBg === st.outBg && p.outInk === st.outInk;
    })[0] || null;
  }

  function syncBubbleUI(){
    var wrap = $('csSwatches');
    if(wrap){
      var act = activePreset();
      wrap.querySelectorAll('[data-p]').forEach(function(b){
        b.classList.toggle('on', !!(st.bubbleOn && act && b.dataset.p === act.id));
      });
    }
    var map = { csInBg: 'inBg', csInInk: 'inInk', csOutBg: 'outBg', csOutInk: 'outInk' };
    Object.keys(map).forEach(function(id){
      var el = $(id);
      if(el && document.activeElement !== el) el.value = hex(st[map[id]]);
    });
    var r = $('csRadius'), rv = $('csRadiusVal');
    if(r && document.activeElement !== r) r.value = st.radius;
    if(rv) rv.textContent = Math.round(st.radius) + 'px';
    var ba = $('csBubbleAlpha'), bav = $('csBubbleAlphaVal');
    var alpha = num(st.bubbleAlpha, 100, 0, 100);
    if(ba && document.activeElement !== ba) ba.value = alpha;
    setText('csBubbleAlphaVal', alpha + '%');
    var bp = $('csBubblePad'), bpv = $('csBubblePadVal');
    var pad = num(st.bubblePad, 18, 8, 26);
    if(bp && document.activeElement !== bp) bp.value = pad;
    setText('csBubblePadVal', pad + 'px');
    var mi = $('csMetaInk');
    if(mi && document.activeElement !== mi) mi.value = hex(st.metaInk || 'rgba(60,56,50,.56)');
    var fsEl = $('csFontSize');
    var fs = num(st.fontSize, 15, 12, 22);
    if(fsEl && document.activeElement !== fsEl) fsEl.value = fs;
    setText('csFontSizeVal', fs + 'px');
    paintPreview();
  }

  /* 预览里的两条气泡：颜色 / 圆角 / 字号直接照当前设置画 */
  function paintPreview(){
    var r = Math.max(6, Math.min(28, Number(st.radius) || 18));
    var fs = num(st.fontSize, 15, 12, 22);
    var alpha = num(st.bubbleAlpha, 100, 0, 100) / 100;
    var pad = num(st.bubblePad, 18, 8, 26);
    [[document.querySelector('.cs-pv-in'), st.inBg, st.inInk],
     [document.querySelector('.cs-pv-out'), st.outBg, st.outInk]].forEach(function(t){
      var el = t[0];
      if(!el) return;
      /* 用 CSS 变量而不是 inline 声明：用户写的气泡 CSS 才能盖过这里的颜色/圆角 */
      el.style.setProperty('--pv-bg', withAlpha(t[1], alpha));
      el.style.setProperty('--pv-ink', t[2]);
      el.style.setProperty('--pv-fs', fs + 'px');
      el.style.setProperty('--pv-r', r + 'px');
      el.style.setProperty('--pv-pad-y', Math.max(4, Math.round(pad * 0.34)) + 'px');
      el.style.setProperty('--pv-pad-x', Math.round(pad * 0.55) + 'px');
    });
  }

  /* 上传字体：文件本体存 media（mref），style 里只留引用 */
  function resolveFont(cb){
    var ref = st.fontFile;
    if(!ref){ cb(''); return; }
    if(fontCache[ref] !== undefined){ cb(fontCache[ref]); return; }
    if(String(ref).indexOf('mref:') !== 0){ fontCache[ref] = String(ref); cb(fontCache[ref]); return; }
    var m = mediaStore();
    if(!m){ fontCache[ref] = ''; cb(''); return; }
    var sync = '';
    try { sync = m.src(ref) || ''; } catch(e) {}
    if(sync){ fontCache[ref] = sync; return cb(sync); }
    fontCache[ref] = '';
    m.getRaw(m.nameFrom(ref)).then(function(v){
      fontCache[ref] = v || '';
      cb(fontCache[ref]);
    }, function(){ fontCache[ref] = ''; cb(''); });
  }

  /* 自定义 CSS：字体 / 气泡各注入一段，同时命中聊天页与预览。
     选择器带 #chat / .cs-pv 前缀，只写声明就够，不污染设置页本身。 */
  function applyCustomCss(){
    var el = document.getElementById('cs-custom-css');
    if(!el){
      el = document.createElement('style');
      el.id = 'cs-custom-css';
      document.head.appendChild(el);
    }
    var fontRef = st.fontFile;
    var fontData = fontRef ? fontCache[fontRef] : '';
    if(fontRef && fontCache[fontRef] === undefined){
      resolveFont(function(){ applyCustomCss(); });
    }
    var css = '';
    var sel = 'body #chat .msg,body #chat .msg .bubble,body #chat .meta,body .cs-pv-bubble,body .cs-pv-time,body #input,body .cs-pv-composer';
    if(fontData){
      css += '@font-face{font-family:"cs-user-font";src:url("' + String(fontData).replace(/"/g, '%22') + '");font-display:swap;}';
      css += sel + '{font-family:"cs-user-font",var(--sans);}';
    } else {
      var fam = String(st.fontFamily || '').trim().replace(/["\\<>]/g, '');
      if(fam) css += sel + '{font-family:"' + fam + '",var(--sans);}';
    }
    var fcss = String(st.fontCss || '').trim();
    if(fcss){
      css += sel + '{' + fcss + '}';
    }
    var bcss = String(st.bubbleCss || '').trim();
    if(bcss){
      css += 'body #chat .msg .bubble,body .cs-pv-bubble{' + bcss + '}';
    }
    el.textContent = css;
  }

  /* 把存储里的字体 / CSS 回填到输入框（正在输入的不覆盖） */
  function syncCustomUI(){
    var ff = $('csFontFamily');
    if(ff && document.activeElement !== ff) ff.value = st.fontFamily || '';
    var fc = $('csFontCss');
    if(fc && document.activeElement !== fc) fc.value = st.fontCss || '';
    var bc = $('csBubbleCss');
    if(bc && document.activeElement !== bc) bc.value = st.bubbleCss || '';
    setText('csFontFileVal', st.fontFile ? '已上传' : '默认');
    var fr = $('csFontRm');
    if(fr) fr.hidden = !st.fontFile;
    applyCustomCss();
  }

  function renderSwatches(){
    var wrap = $('csSwatches');
    if(!wrap || wrap.dataset.done) return;
    wrap.innerHTML = PRESETS.map(function(p){
      return '<button type="button" class="cs-swatch" data-p="' + p.id + '" title="' + p.name + '">' +
        '<i style="background:' + p.inBg + '"></i><i style="background:' + p.outBg + '"></i></button>';
    }).join('');
    wrap.dataset.done = '1';
  }

  /* ---------------- 壁纸导入 ----------------
     原则：能原样存就不重编码（画质 1:1）；
     必须缩时用高质量平滑 + WebP/PNG，透明像素保留，绝不铺深色底。 */
  var webpOK = null;
  function canWebp(){
    if(webpOK !== null) return webpOK;
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 1;
      webpOK = c.toDataURL('image/webp', .8).indexOf('data:image/webp') === 0;
    } catch(e) { webpOK = false; }
    return webpOK;
  }

  function encodeImg(img, maxSide, quality, keepAlpha){
    var iw = img.naturalWidth || img.width || 1;
    var ih = img.naturalHeight || img.height || 1;
    var k = Math.min(1, maxSide / Math.max(iw, ih));
    var w = Math.max(1, Math.round(iw * k));
    var h = Math.max(1, Math.round(ih * k));
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    if(!ctx) return '';
    ctx.imageSmoothingEnabled = true;
    if(ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
    var url = '';
    try {
      if(keepAlpha){
        ctx.drawImage(img, 0, 0, w, h);
        url = (canWebp() && w * h > 1600000) ? c.toDataURL('image/webp', quality) : c.toDataURL('image/png');
        if(url.indexOf('data:image/webp') !== 0 && url.length > 2600000 && canWebp()){
          url = c.toDataURL('image/webp', quality);
        }
      } else {
        /* 不透明图：铺纸白再画，JPEG/WebP 编码不会把透明区变黑 */
        ctx.fillStyle = '#f2f2f2';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        url = canWebp() ? c.toDataURL('image/webp', quality) : '';
        if(url.indexOf('data:image/webp') !== 0) url = c.toDataURL('image/jpeg', quality);
      }
    } catch(e) { url = ''; }
    return url;
  }

  function dropBgBlob(ref){
    if(!ref || ref.indexOf('mref:') !== 0) return;
    var m = mediaStore();
    if(m && m.remove) m.remove(m.nameFrom(ref));
  }

  function commitBg(data){
    if(!data) return false;
    var list = (st.bgList || []).slice();
    var dropped = '';
    if(list.length >= 12) dropped = list.shift();
    list.push(data);
    var oldList = st.bgList, oldIdx = st.bgIdx;
    st.bgList = list;
    st.bgIdx = list.length - 1;
    if(save()){
      finalizeBgDelete();
      dropBgBlob(dropped);
      applyBg();
      return true;
    }
    st.bgList = oldList;
    st.bgIdx = oldIdx;
    return false;
  }

  /* 大图走 IndexedDB，只把 mref 放进 style；小图 media 会原样返回 dataURL */
  function addBg(data){
    var m = mediaStore();
    if(!m || !m.put) return Promise.resolve(commitBg(data));
    var name = 'chat-bg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    return m.put(name, data).then(function(ref){
      var ok = commitBg(ref || data);
      if(!ok) dropBgBlob(ref);
      return ok;
    }, function(){ return commitBg(data); });
  }

  function readBg(file){
    if(!file || !/^image\//.test(file.type)) return;
    var reader = new FileReader();
    reader.onload = function(){
      var src = String(reader.result || '');
      var img = new Image();
      img.onload = function(){
        var long = Math.max(img.naturalWidth || 1, img.naturalHeight || 1);
        var dpr = Math.max(1, window.devicePixelRatio || 1);
        var scrH = (window.screen && window.screen.height) || 1920;
        var maxSide = Math.max(1920, Math.min(3200, Math.round(scrH * dpr)));
        var alpha = /^data:image\/(png|webp|gif)/i.test(src) && file.size <= 6 * 1024 * 1024;
        var cands = [];
        /* 长边够小、体积不大：原图直存，不经过 canvas，画质零损失 */
        if(!/^data:image\/gif/i.test(src) && src.length <= 1600000 && long <= maxSide) cands.push(src);
        [[maxSide, .94], [2200, .92], [1600, .88], [1200, .82]].forEach(function(t){
          var data = encodeImg(img, t[0], t[1], alpha);
          if(data) cands.push(data);
        });
        var i = 0;
        (function next(){
          if(i >= cands.length){ alert('这张图处理后还是太大，本地放不下，换一张小一点的吧'); return; }
          addBg(cands[i++]).then(function(ok){ if(!ok) next(); });
        })();
      };
      img.onerror = function(){ alert('这张图片读不出来，换一张试试'); };
      img.src = src;
    };
    reader.readAsDataURL(file);
  }

  /* ---------------- 字体文件 ---------------- */
  function commitFont(ref, dataUrl){
    var old = st.fontFile;
    st.fontFile = ref;
    if(save()){
      fontCache[ref] = dataUrl || '';
      if(old && old !== ref) dropBgBlob(old);
      syncCustomUI();
      return true;
    }
    st.fontFile = old;
    return false;
  }
  function readFont(file){
    if(!file) return;
    if(!/\.(ttf|otf|woff2?)$/i.test(file.name) && !/^font\//.test(file.type)){
      alert('请选择 ttf / otf / woff / woff2 字体文件');
      return;
    }
    if(file.size > 15 * 1024 * 1024){ alert('字体文件太大，换一个 15MB 以内的吧'); return; }
    var reader = new FileReader();
    reader.onload = function(){
      var data = String(reader.result || '');
      if(!data){ alert('字体文件读取失败，请重试'); return; }
      var m = mediaStore();
      var name = 'chat-font-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      var done = function(ref){
        if(!commitFont(ref || data, data)) alert('字体保存失败，本机空间可能不够');
      };
      if(m && m.put) m.put(name, data).then(done, function(){ done(data); });
      else done(data);
    };
    reader.onerror = function(){ alert('字体文件读取失败，请重试'); };
    reader.readAsDataURL(file);
  }
  function removeFont(){
    var old = st.fontFile;
    st.fontFile = '';
    if(!save()){ st.fontFile = old; return; }
    if(old && old.indexOf('mref:') === 0){ dropBgBlob(old); delete fontCache[old]; }
    syncCustomUI();
  }

  /* ---------------- 面板 ---------------- */
  function open(){
    renderSwatches();
    applyNames();
    applyAvatars();
    applyBg();
    applyBubbles();
    applyBars();
    applyReceipts();
    syncCustomUI();
    $('csSheet').classList.add('show');
    var body = $('csBody');
    if(body) body.scrollTop = 0;
  }
  function close(){
    var sheet = $('csSheet');
    if(sheet) sheet.classList.remove('show');
    var bd = $('csBackdrop');
    if(bd) bd.classList.remove('show');
  }

  function init(){
    var sheet = $('csSheet');
    if(!sheet){
      setTimeout(init, 120);
      return;
    }
    renderSwatches();
    applyNames();
    applyAvatars();
    applyBg();
    applyBubbles();
    applyBars();
    applyReceipts();
    syncCustomUI();

    document.addEventListener('yanio-chat-settings', open);
    document.querySelectorAll('[data-cs-close]').forEach(function(b){ b.addEventListener('click', close); });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape') close(); });

    /* 分页 */
    var tabs = $('csTabs');
    if(tabs){
      tabs.addEventListener('click', function(e){
        var t = e.target.closest('[data-cs-tab]');
        if(!t) return;
        tabs.querySelectorAll('[data-cs-tab]').forEach(function(x){ x.classList.toggle('on', x === t); });
        document.querySelectorAll('.cs-sec').forEach(function(sec){
          sec.classList.toggle('on', sec.dataset.csSec === t.dataset.csTab);
        });
        var body = $('csBody');
        if(body) body.scrollTop = 0;
      });
    }

    /* 数据集操作：交给主聊天菜单执行 */
    document.querySelectorAll('[data-cs-act]').forEach(function(b){
      b.addEventListener('click', function(){
        var act = b.dataset.csAct;
        var target = document.querySelector('#chatMenu [data-chat-act="' + act + '"]');
        if(target){ close(); target.click(); }
      });
    });

    if($('csPeer')) $('csPeer').addEventListener('change', function(){ setNames('peer', this.value); });
    if($('csMe')) $('csMe').addEventListener('change', function(){ setNames('me', this.value); });

    /* 头像 */
    [['csAvaPeerUp', 'csAvaPeerFile', 'peer'], ['csAvaMeUp', 'csAvaMeFile', 'me']].forEach(function(t){
      var up = $(t[0]), file = $(t[1]);
      if(up && file) up.addEventListener('click', function(){ file.click(); });
      if(file) file.addEventListener('change', function(){
        var f = this.files && this.files[0];
        this.value = '';
        readAvatar(f, t[2]);
      });
    });
    if($('csAvaPeerRm')) $('csAvaPeerRm').addEventListener('click', function(){ resetAvatar('peer'); });
    if($('csAvaMeRm')) $('csAvaMeRm').addEventListener('click', function(){ resetAvatar('me'); });
    if($('csAvaShape')) $('csAvaShape').addEventListener('click', function(e){
      var b = e.target.closest('[data-shape]');
      if(!b) return;
      st.avatarShape = b.dataset.shape === 'circle' ? 'circle' : 'rounded';
      save(); applyAvatars();
    });

    /* 壁纸 */
    if($('csBgUp')) $('csBgUp').addEventListener('click', function(){ $('csBgFile').click(); });
    if($('csBgFile')) $('csBgFile').addEventListener('change', function(){
      var f = this.files && this.files[0];
      this.value = '';
      readBg(f);
    });
    if($('csBgRm')) $('csBgRm').addEventListener('click', function(){
      /* 只是不使用当前壁纸，图库里的还留着 */
      st.bgIdx = -1; save(); applyBg();
    });
    if($('csBgGalGrid')) $('csBgGalGrid').addEventListener('click', function(e){
      var del = e.target.closest('[data-bgdel]');
      if(del){ deleteBgAt(Number(del.dataset.bgdel)); return; }
      var pick = e.target.closest('[data-bgpick]');
      if(!pick) return;
      st.bgIdx = Number(pick.dataset.bgpick);
      save(); applyBg();
    });
    if($('csBgGalUndo')) $('csBgGalUndo').addEventListener('click', undoBgDelete);
    if($('csFit')) $('csFit').addEventListener('click', function(e){
      var b = e.target.closest('[data-fit]');
      if(!b) return;
      st.fit = b.dataset.fit; save(); applyBg();
    });
    [['csBgX','bgX',0,100], ['csBgY','bgY',0,100], ['csBgScale','bgScale',100,300]].forEach(function(t){
      var el = $(t[0]);
      if(!el) return;
      el.addEventListener('input', function(){
        st[t[1]] = num(this.value, D[t[1]], t[2], t[3]);
        setText(t[0] + 'Val', st[t[1]] + '%');
        save(); applyBg();
      });
    });
    if($('csFontUp')) $('csFontUp').addEventListener('click', function(){ $('csFontFile').click(); });
    if($('csFontFile')) $('csFontFile').addEventListener('change', function(){
      var f = this.files && this.files[0];
      this.value = '';
      readFont(f);
    });
    if($('csFontRm')) $('csFontRm').addEventListener('click', removeFont);

    if($('csBarsFull')) $('csBarsFull').addEventListener('click', function(){
      st.barsFull = !st.barsFull;
      save(); applyBars();
    });
    if($('csReceipts')) $('csReceipts').addEventListener('click', function(){
      st.receipts = st.receipts === false;
      save(); applyReceipts();
    });
    if($('csHeadOp')) $('csHeadOp').addEventListener('input', function(){
      st.headOp = num(this.value, 92, 0, 100);
      save(); applyBars();
    });
    if($('csInputOp')) $('csInputOp').addEventListener('input', function(){
      st.inputOp = num(this.value, 92, 0, 100);
      save(); applyBars();
    });

    /* 气泡 */
    if($('csSwatches')) $('csSwatches').addEventListener('click', function(e){
      var b = e.target.closest('[data-p]');
      if(!b) return;
      var p = PRESETS.filter(function(x){ return x.id === b.dataset.p; })[0];
      if(!p) return;
      st.bubbleOn = true;
      st.inBg = p.inBg; st.inInk = p.inInk; st.outBg = p.outBg; st.outInk = p.outInk;
      save(); applyBubbles();
    });
    ['csInBg', 'csInInk', 'csOutBg', 'csOutInk'].forEach(function(id){
      var el = $(id);
      if(!el) return;
      el.addEventListener('input', function(){
        st.bubbleOn = true;
        st[{ csInBg: 'inBg', csInInk: 'inInk', csOutBg: 'outBg', csOutInk: 'outInk' }[id]] = this.value;
        save(); applyBubbles();
      });
    });
    if($('csRadius')) $('csRadius').addEventListener('input', function(){
      st.bubbleOn = true;
      st.radius = Number(this.value) || 18;
      save(); applyBubbles();
    });
    if($('csBubbleAlpha')) $('csBubbleAlpha').addEventListener('input', function(){
      st.bubbleOn = true;
      st.bubbleAlpha = num(this.value, 100, 0, 100);
      save(); applyBubbles();
    });
    if($('csBubblePad')) $('csBubblePad').addEventListener('input', function(){
      st.bubbleOn = true;
      st.bubblePad = num(this.value, 18, 8, 26);
      save(); applyBubbles();
    });
    if($('csMetaInk')) $('csMetaInk').addEventListener('input', function(){
      st.metaInk = this.value;
      save(); applyBubbles();
    });
    if($('csFontSize')) $('csFontSize').addEventListener('input', function(){
      st.bubbleOn = true;
      st.fontSize = num(this.value, 15, 12, 22);
      save(); applyBubbles();
    });
    var famTimer = 0;
    if($('csFontFamily')) $('csFontFamily').addEventListener('input', function(){
      st.fontFamily = this.value.trim().slice(0, 60);
      save();
      clearTimeout(famTimer);
      famTimer = setTimeout(applyCustomCss, 160);
    });
    var cssTimer = 0;
    [['csFontCss', 'fontCss'], ['csBubbleCss', 'bubbleCss']].forEach(function(t){
      var el = $(t[0]);
      if(!el) return;
      el.addEventListener('input', function(){
        st[t[1]] = this.value.slice(0, 4000);
        save();
        clearTimeout(cssTimer);
        cssTimer = setTimeout(applyCustomCss, 160);
      });
    });

    var chat = $('chat');
    if(chat){
      var paint = function(){
        var pi = initial(peerName(), '联'), mi = initial(meName(), '用');
        document.querySelectorAll('.avatar-yan i').forEach(function(el){ if(el.textContent !== pi) el.textContent = pi; });
        document.querySelectorAll('.avatar-xu i').forEach(function(el){ if(el.textContent !== mi) el.textContent = mi; });
      };
      new MutationObserver(paint).observe(chat, { childList: true, subtree: true });
    }
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
