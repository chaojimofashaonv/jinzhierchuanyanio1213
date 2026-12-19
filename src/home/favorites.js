/* yanio · 收藏
   桌面：只放我收藏的（聊天 / 短信 / 私信 / 动态）；
   查手机（H.pov==='ta'）：放联系人的收藏，按「TA 收藏我发的 / TA 收藏自己的」分开，
   消息和动态都分开显示。消息 / 动态字段：
     fav       我收藏的（聊天 / 短信 / 私信 / 动态共用）
     taFav     联系人收藏我发的（消息 / 动态）
     taSelfFav 联系人收藏自己发的（消息 / 动态）
   旧数据只有 taFav 的：联系人发的旧消息算进「TA 收藏自己的」，展示时兼容。 */
(function () {
  const H = window.Home;
  const esc = H.esc, dayLabel = H.dayLabel;
  const Y = window.Y || {};
  const RK = Y.recordkit || {};
  const CHAT_KEY = 'yanio.chat.v1';
  const HOME_KEY = 'yanio.glass.home.v1';
  const POV = !!(H && H.pov === 'ta');
  let favState = RK.createState();
  let favFlat = [];

  function chatStore(){
    try { return JSON.parse(localStorage.getItem(CHAT_KEY)); } catch(e){ return null; }
  }
  function chatSave(d){
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(d)); return true; } catch(e){ return false; }
  }
  function readHome(){
    try {
      if (H && H.S && Array.isArray(H.S.sms)) return H.S;
      const d = JSON.parse(localStorage.getItem(HOME_KEY) || 'null');
      if (d && typeof d === 'object') {
        if (!Array.isArray(d.sms)) d.sms = [];
        if (!Array.isArray(d.moments)) d.moments = [];
        return d;
      }
    } catch(e) {}
    return { sms: [], moments: [] };
  }
  function saveHome(){
    try {
      if (H && H.S && typeof H.save === 'function') { H.save(); return true; }
      localStorage.setItem(HOME_KEY, JSON.stringify(readHome()));
      return true;
    } catch(e) { return false; }
  }

  function msgText(m){
    if(!m) return '[消息]';
    if(m.kind === 'poke') return '[拍一拍] ' + (m.text || '');
    if(m.kind === 'pic' || m.kind === 'image') return m.text ? '[图片] ' + m.text : '[图片]';
    if(m.kind === 'gif') return '[GIF]' + (m.text && m.text !== '[GIF]' ? ' ' + m.text : '');
    if(m.kind === 'voice') return '[语音 ' + (m.dur || 4) + '″]' + (m.text && m.text !== '（语音）' ? ' ' + m.text : '');
    if(m.kind === 'sticker') return '[表情] ' + (m.text || '');
    if(m.kind === 'card') return String((m.card && m.card.quote) || m.text || '').replace(/\n/g, ' ');
    return m.text || '[消息]';
  }
  function postText(m){
    if(!m) return '[动态]';
    let out = '';
    if(m.shot) out += '[截图] ';
    else if(m.photo) out += '[图片] ';
    out += String(m.text || '').trim();
    return out.trim() || '[动态]';
  }

  function names(chat){
    const p = (chat && chat.profile) || {};
    const taName = String(p.name || '').trim() || '联系人';
    const me = String(p.me || '').trim();
    const meName = (!me || me === '我' || me === '序') ? '用户' : me;
    return { taName, meName };
  }

  /* 收集四个来源的收藏候选 */
  function collect(chat, home){
    const items = [];
    const n = names(chat);
    function pushMsg(m, store, source, thread, idx){
      if(!m) return;
      const senderUser = m.from === 'me';
      items.push({
        type: 'msg', store: store, source: source,
        ref: m, thread: thread, idx: idx,
        senderUser: senderUser, viaPhone: !!m.viaPhone,
        at: Number(m.at) || 0,
        text: msgText(m),
        favAtUser: Number(m.fav) || 0,
        favAtTaMine: senderUser ? (Number(m.taFav) || 0) : 0,
        favAtTaSelf: !senderUser ? (Number(m.taSelfFav) || Number(m.taFav) || 0) : 0,
        byUser: m.taFavBy === 'me' || m.taSelfFavBy === 'me'
      });
    }
    (chat && Array.isArray(chat.messages) ? chat.messages : []).forEach(function(m){
      if(m) pushMsg(m, 'chat', '聊天', null, -1);
    });
    (home.sms || []).forEach(function(t){
      if(!t || !Array.isArray(t.msgs)) return;
      if(!/^(sms|dm)-/.test(String(t.id || ''))) return;
      const isDm = t.ch === 'dm' || String(t.id || '').indexOf('dm-') === 0;
      t.msgs.forEach(function(m, idx){
        if(m) pushMsg(m, isDm ? 'dm' : 'sms', isDm ? '私信' : '短信', t, idx);
      });
    });
    (home.moments || []).forEach(function(m){
      if(!m) return;
      const contactOwn = !!m.by;
      items.push({
        type: 'post', store: 'moment', source: '动态',
        ref: m, at: Number(m.at) || 0,
        senderUser: !contactOwn,
        viaPhone: !!m.viaPhone,
        viaSender: m.viaSender || '',
        text: postText(m),
        favAtUser: Number(m.fav) || 0,
        favAtTaMine: !contactOwn ? (Number(m.taFav) || 0) : 0,
        favAtTaSelf: contactOwn ? (Number(m.taSelfFav) || Number(m.taFav) || 0) : 0,
        byUser: m.taFavBy === 'me' || m.taSelfFavBy === 'me'
      });
    });
    return { items: items, names: n };
  }

  function speakerName(it, nm){
    /* viaPhone：账号不是按键人，实际说话的是对方；动态内容按 viaSender 写真实操作人 */
    if(it.viaPhone && it.viaSender){
      if(it.viaSender === 'user') return nm.meName;
      if(it.viaSender === 'contact') return nm.taName;
    }
    const userAccount = it.senderUser;
    const actualUser = it.viaPhone ? !userAccount : userAccount;
    return actualUser ? nm.meName : nm.taName;
  }
  function favAtOf(it, mode){
    if(mode === 'user') return it.favAtUser;
    if(mode === 'mine') return it.favAtTaMine;
    return it.favAtTaSelf;
  }

  function byFav(mode){
    return function(a, b){ return favAtOf(b, mode) - favAtOf(a, mode); };
  }

  function cardHtml(it, i, mode, nm, parsed){
    const favAt = favAtOf(it, mode);
    const who = speakerName(it, nm);
    const seal = (mode === 'user' ? nm.meName : nm.taName).slice(0, 1);
    const label = mode === 'user'
      ? it.source
      : it.source + (mode === 'mine' ? ' · TA 收藏我发的' : ' · TA 收藏自己的');
    const byBit = mode !== 'user' && it.byUser ? ' · 由 ' + nm.meName + ' 收藏' : '';
    const viaBit = it.viaPhone ? '<i class="favc-via">由 ' + esc(who) + ' 发送</i>' : '';
    const jump = it.type === 'post' ? 'post:' + String(it.ref.id || '') : it.ref.id ? 'chat:' + it.ref.id : '';
    const hi = function (v) { return parsed ? RK.highlight(v, parsed) : esc(v); };
    return '<div class="rp-card favc">' +
      '<button class="favc-main" type="button" data-fjump="' + esc(jump) + '" data-fkey="' + i + '">' +
        '<span class="favc-top"><span class="favc-tag">' + hi(label) + '</span><span class="favc-no">NO.' + String(i + 1).padStart(3, '0') + '</span></span>' +
        '<span class="favc-quote">「' + hi(it.text) + '」</span>' +
        '<span class="favc-foot"><span>' + hi(who) + (it.type === 'post' ? ' 发的' : ' 说的') + ' · ' + esc(dayLabel(favAt || it.at)) + esc(byBit) + '</span>' + viaBit + '<span class="favc-seal">' + esc(seal) + '</span></span>' +
      '</button>' +
      '<button class="favc-star" type="button" data-unfav="' + i + '" data-mode="' + mode + '" aria-label="取消收藏" title="取消收藏">★</button>' +
    '</div>';
  }

  /* 清掉一条收藏；返回是否成功 */
  function clearFav(it, mode){
    if(!it) return false;
    if(it.store === 'chat'){
      const d = chatStore();
      if(!d || !Array.isArray(d.messages)) return false;
      const m = d.messages.filter(function(x){ return x && x.id === it.ref.id; })[0];
      if(!m) return false;
      if(mode === 'user') delete m.fav;
      else if(mode === 'mine') { delete m.taFav; delete m.taFavBy; }
      else { delete m.taSelfFav; delete m.taSelfFavBy; delete m.taFav; delete m.taFavBy; }
      return chatSave(d);
    }
    const home = readHome();
    if(it.store === 'moment'){
      const m = (home.moments || []).filter(function(x){ return x && x.id === it.ref.id; })[0];
      if(!m) return false;
      if(mode === 'user') delete m.fav;
      else if(mode === 'mine') { delete m.taFav; delete m.taFavBy; }
      else { delete m.taSelfFav; delete m.taSelfFavBy; delete m.taFav; delete m.taFavBy; }
      return saveHome();
    }
    const t = (home.sms || []).filter(function(x){ return x && x.id === it.thread.id; })[0];
    if(!t || !Array.isArray(t.msgs)) return false;
    let m = t.msgs[it.idx];
    if(!m || m.at !== it.at || (m.text || '') !== (it.ref.text || '')){
      /* 索引变了就按内容回找 */
      m = t.msgs.filter(function(x){
        if(!x) return false;
        return (x.at || 0) === it.at && String(x.text || '') === String(it.ref.text || '') && x.from === it.ref.from;
      })[0];
    }
    if(!m) return false;
    if(mode === 'user') delete m.fav;
    else if(mode === 'mine') { delete m.taFav; delete m.taFavBy; }
    else { delete m.taSelfFav; delete m.taSelfFavBy; delete m.taFav; delete m.taFavBy; }
    return saveHome();
  }

  function favGroupsData(){
    const chat = chatStore() || {};
    const home = readHome();
    const collected = collect(chat, home);
    const all = collected.items;
    const nm = collected.names;
    const myItems = all.filter(function(it){ return it.favAtUser > 0; }).sort(byFav('user'));
    const taMineMsgs = all.filter(function(it){ return it.type === 'msg' && it.senderUser && it.favAtTaMine > 0; }).sort(byFav('mine'));
    const taSelfMsgs = all.filter(function(it){ return it.type === 'msg' && !it.senderUser && it.favAtTaSelf > 0; }).sort(byFav('self'));
    const taMinePosts = all.filter(function(it){ return it.type === 'post' && it.senderUser && it.favAtTaMine > 0; }).sort(byFav('mine'));
    const taSelfPosts = all.filter(function(it){ return it.type === 'post' && !it.senderUser && it.favAtTaSelf > 0; }).sort(byFav('self'));
    const groups = POV ? [
      { key: 'g-fav-mine', no: '01', title: 'TA 收藏我发的消息', list: taMineMsgs, mode: 'mine', empty: '还没有收藏你发的消息。' },
      { key: 'g-fav-self', no: '02', title: 'TA 收藏自己的消息', list: taSelfMsgs, mode: 'self', empty: '还没有收藏 TA 自己发的消息。' },
      { key: 'g-fav-mine-post', no: '03', title: 'TA 收藏我的动态', list: taMinePosts, mode: 'mine', empty: '还没有收藏你发的动态。' },
      { key: 'g-fav-self-post', no: '04', title: 'TA 收藏自己的动态', list: taSelfPosts, mode: 'self', empty: '还没有收藏 TA 自己发的动态。' }
    ] : [
      { key: 'g-fav-user', no: '01', title: '我收藏的', list: myItems, mode: 'user', empty: '还没有我收藏的消息。<br>在聊天 / 短信 / 私信里长按一条消息，或在动态里点星就会出现在这里。' }
    ];
    return { nm: nm, groups: groups };
  }
  function favFields(it, mode, nm){
    const favAt = favAtOf(it, mode) || it.at || 0;
    return [
      it.text || '', speakerName(it, nm), it.source || '', dayLabel(favAt),
      RK.dayLabel ? RK.dayLabel(favAt) : '', it.type === 'post' ? '动态' : '消息'
    ];
  }
  function favFilterList(list, mode, nm){
    return RK.filter(list, {
      state: favState,
      ts: function (it) { return favAtOf(it, mode) || it.at || 0; },
      fields: function (it) { return favFields(it, mode, nm); }
    }).list;
  }
  function favTotalAndMatched(d){
    let total = 0, matched = 0;
    d.groups.forEach(function(g){
      total += g.list.length;
      matched += favFilterList(g.list, g.mode, d.nm).length;
    });
    return { total: total, matched: matched };
  }
  function renderFavGroups(el, d){
    favFlat = [];
    const parsed = RK.parseQuery(favState.query);
    const hasFilter = RK.stateHasFilter(favState);
    let out = '';
    d.groups.forEach(function(g){
      const list = favFilterList(g.list, g.mode, d.nm);
      let body;
      if (list.length) {
        const groups = RK.groups(list, {
          ts: function (it) { return favAtOf(it, g.mode) || it.at || 0; },
          state: favState
        });
        body = RK.groupsHtml(groups, {
          state: favState,
          dayItemsClass: 'fav-msgs',
          renderItem: function (it) {
            const idx = favFlat.push({ it: it, mode: g.mode }) - 1;
            return cardHtml(it, idx, g.mode, d.nm, parsed);
          }
        });
      } else if (hasFilter) {
        body = '<div class="id-empty">没有符合条件的收藏。</div>';
      } else {
        body = '<div class="id-empty">' + g.empty + '</div>';
      }
      out += '<div class="rp-group" data-fav-group="' + esc(g.key) + '">' +
        '<h4 class="rp-gt"><span>' + g.no + '</span>' + g.title + (g.list.length ? ' · ' + g.list.length + ' 条' : '') +
          (hasFilter && list.length !== g.list.length ? ' <em>命中 ' + list.length + '</em>' : '') + '</h4>' +
        body +
      '</div>';
    });
    return out;
  }
  function refreshFavs(el){
    if (!el || !el.isConnected) return;
    const d = favGroupsData();
    const box = el.querySelector('#fav-groups');
    if (!box) return;
    box.innerHTML = renderFavGroups(el, d);
    const c = favTotalAndMatched(d);
    const cnt = el.querySelector('.pg-favs [data-rk-count]');
    if (cnt) cnt.textContent = RK.countText(c.matched, c.total, RK.stateHasFilter(favState));
  }
  function buildFavs(el){
    try { if(window.Y && Y.fav && Y.fav.scan) Y.fav.scan(); } catch(e) {}
    const d = favGroupsData();
    const counts = favTotalAndMatched(d);
    let html = '<div class="rp-sec rp-page pg-favs">';
    if(POV){
      html += H.hero('FAVORITES', esc(d.nm.taName + ' 收藏的句子'),
        '联系人的收藏按「TA 收藏我发的 / TA 收藏自己的」分开显示，聊天、短信、私信和动态都在这里。');
    } else {
      html += H.hero('FAVORITES', '我收藏的句子',
        '在聊天、短信、私信里长按消息选「收藏」，或在动态里点星，就会落在这里；只保存在这台设备上。');
    }
    html += RK.barHtml({
      id: 'fav-q',
      state: favState,
      total: counts.total,
      shown: counts.matched,
      placeholder: '搜收藏的句子、说话人、来源或日期… 多词/“短语”/-排除'
    });
    html += '<div id="fav-groups">' + renderFavGroups(el, d) + '</div>';
    if(POV){
      html += '<div class="rp-line col fav-foot">' +
        '<span class="rp-hint">这些收藏留在联系人手机里（也有你从聊天 / 短信 / 私信 / 动态标星的）；点卡片可以回去看上下文。</span>' +
      '</div>';
    } else {
      html += '<div class="rp-line col fav-foot">' +
        '<span class="rp-hint">TA 收藏的聊天不在这里，去「查手机 → 收藏」就能看到。</span>' +
        '<button class="id-btn" type="button" data-checkphone>去查手机看 TA 的收藏</button>' +
      '</div>';
    }
    html += '</div>';
    el.innerHTML = html;
    const favRoot = el.querySelector('.pg-favs');
    if (RK.bind && favRoot) RK.bind(favRoot, { state: favState, onChange: function(){ refreshFavs(el); } });

    function jumpTo(it){
      if(POV){
        try {
          if(window.Y && Y.phoneUI && typeof Y.phoneUI.go === 'function'){
            if(it.store === 'chat') Y.phoneUI.go('chat');
            else if(it.store === 'sms') Y.phoneUI.go('sms');
            else Y.phoneUI.go('moments');
            return;
          }
        } catch(e) {}
      }
      if(it.store === 'chat'){
        if(window.YanioShell) window.YanioShell.open('chat');
        else location.href = 'index.html';
        return;
      }
      if(H.closePanel) H.closePanel();
      if(it.store === 'sms'){
        if(H.openApp) H.openApp('sms');
      } else if(it.store === 'dm'){
        if(H.openMomentsDms) H.openMomentsDms();
        else if(H.openApp) H.openApp('moments');
      } else {
        if(H.openApp) H.openApp('moments');
      }
    }

    el.onclick = function(e){
      const phone = e.target.closest('[data-checkphone]');
      if(phone){
        H.closePanel();
        if(window.YanioShell) window.YanioShell.open('phone');
        return;
      }
      const unfav = e.target.closest('[data-unfav]');
      if(unfav){
        const rec = favFlat[Number(unfav.dataset.unfav)];
        if(!rec) return;
        if(clearFav(rec.it, rec.mode)){
          H.toast('已取消收藏');
          buildFavs(el);
        }
        return;
      }
      const jump = e.target.closest('[data-fjump]');
      if(jump){
        const rec = favFlat[Number(jump.dataset.fkey)];
        if(rec) jumpTo(rec.it);
      }
    };
  }
  H.register('favorites', { title: '收藏', build: buildFavs });
  /* 联系人的自动标星到点时，正开着收藏页就刷新一下 */
  window.addEventListener('yanio:fav-updated', function(){
    try {
      if (!H || H.current !== 'favorites') return;
      const el = H.panelBody || (H.panel && H.panel.querySelector && H.panel);
      if (el && el.querySelector && el.querySelector('.pg-favs')) buildFavs(el);
    } catch(e) {}
  });
})();
