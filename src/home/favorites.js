/* yanio · 桌面：收藏（只放我收藏的消息；TA 收藏的聊天去查手机里看） */
(function () {
  const H = window.Home;
  const esc = H.esc, dayLabel = H.dayLabel;
  const CHAT_KEY = 'yanio.chat.v1';
  /* 联系人手机里直接跑桌面同一份原生收藏页（H.pov==='ta'）：显示 TA 的收藏（taFav） */
  const POV = !!(H && H.pov === 'ta');

  function chatStore(){
    try { return JSON.parse(localStorage.getItem(CHAT_KEY)); } catch(e){ return null; }
  }
  function chatSave(d){
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(d)); return true; } catch(e){ return false; }
  }
  function msgText(m){
    if(!m) return '[消息]';
    if(m.kind === 'poke') return '[拍一拍] ' + (m.text || '');
    if(m.kind === 'pic' || m.kind === 'image') return m.text ? '[图片] ' + m.text : '[图片]';
    if(m.kind === 'voice') return '[语音 ' + (m.dur || 4) + '″]' + (m.text && m.text !== '（语音）' ? ' ' + m.text : '');
    if(m.kind === 'sticker') return '[表情] ' + (m.text || '');
    if(m.kind === 'card') return String((m.card && m.card.quote) || m.text || '').replace(/\n/g, ' ');
    return m.text || '[消息]';
  }

  function buildFavs(el){
    const chat = chatStore();
    const msgs = chat && Array.isArray(chat.messages) ? chat.messages : [];
    const taName = chat && chat.profile ? (chat.profile.name || 'TA') : 'TA';
    const meName = (function () {
      const me = chat && chat.profile ? String(chat.profile.me || '').trim() : '';
      /* 默认昵称就是「用户」：旧档里的「序 / 我」不显示成名字 */
      return (!me || me === '我' || me === '序') ? '用户' : me;
    })();
    function favAtOf(m) {
      if (!POV) return Number(m.at) || 0;
      const t = Number(m.taFav);
      return (isFinite(t) && t > 0) ? t : (Number(m.at) || 0);
    }
    const mine = (POV ? msgs.filter(m => m.taFav) : msgs.filter(m => m.fav))
      .sort((a, b) => favAtOf(b) - favAtOf(a));

    let body;
    if(!mine.length){
      body = '<div class="id-empty">' + (POV
        ? '还没有收到收藏的消息。<br>在聊天里长按一条消息，选「收藏」就会出现在这里。'
        : '还没有我收藏的消息。<br>在聊天里长按一条消息，选「收藏」就会出现在这里。') + '</div>';
    } else {
      body = '<div class="fav-msgs">' + mine.map((m, i) => {
        const fromMe = m.from === 'me';
        /* 谁说的：桌面看手机借用关系；联系人视角下 from:ta 是机主（联系人）、from:me 是用户，viaPhone 时再翻一次 */
        let who;
        if (POV) {
          if (m.viaPhone) who = m.from === 'ta' ? meName : taName;
          else who = m.from === 'ta' ? taName : meName;
        } else {
          const byPeer = !!(m.viaPhone && fromMe);
          who = byPeer ? taName : (fromMe ? meName : taName);
        }
        const byUserBit = POV && m.taFavBy === 'me' ? ' · 由 ' + meName + ' 收藏' : '';
        const seal = POV ? taName.slice(0, 1) : meName.slice(0, 1);
        return '<div class="rp-card favc">' +
          '<button class="favc-main" type="button" data-fjump="' + esc(m.id) + '">' +
            '<span class="favc-top"><span class="favc-tag">' + (POV ? 'TA 收藏的' : '我收藏的') + '</span><span class="favc-no">NO.' + String(i + 1).padStart(3, '0') + '</span></span>' +
            '<span class="favc-quote">「' + esc(msgText(m)) + '」</span>' +
            '<span class="favc-foot"><span>' + esc(who) + ' 说的 · ' + esc(dayLabel(favAtOf(m))) + esc(byUserBit) + '</span><span class="favc-seal">' + esc(seal) + '</span></span>' +
          '</button>' +
          '<button class="favc-star" type="button" data-unfavmsg="' + esc(m.id) + '" aria-label="取消收藏" title="取消收藏">★</button>' +
        '</div>';
      }).join('') + '</div>';
    }

    const titleText = POV ? (taName + ' 收藏的句子') : '我收藏的句子';
    const descText = POV
      ? '这些是联系人在聊天里标星的消息；在聊天里长按一条消息可以取消收藏。'
      : '在聊天里长按一条消息、选「收藏」就会落在这里；只保存在这台设备上。';
    const groupName = POV ? 'TA 收藏的' : '我收藏的';
    el.innerHTML = '<div class="rp-sec rp-page pg-favs">' +
      H.hero('FAVORITES', esc(titleText), descText) +
      '<div class="rp-group">' +
        '<h4 class="rp-gt"><span>01</span>' + groupName + (mine.length ? ' · ' + mine.length + ' 条' : '') + '</h4>' +
        body +
      '</div>' +
      '<div class="rp-line col fav-foot">' +
        (POV
          ? '<span class="rp-hint">这些收藏只留在联系人这台手机上；点卡片可以回聊天看上下文。</span>'
          : '<span class="rp-hint">TA 收藏的聊天不在这里，去「查手机 → 收藏」就能看到。</span>' +
            '<button class="id-btn" type="button" data-checkphone>去查手机看 TA 的收藏</button>') +
      '</div>' +
    '</div>';

    el.onclick = function(e){
      const phone = e.target.closest('[data-checkphone]');
      if(phone){
        H.closePanel();
        if(window.YanioShell) window.YanioShell.open('phone');
        return;
      }
      const unm = e.target.closest('[data-unfavmsg]');
      if(unm){
        const d = chatStore();
        const m = d && d.messages ? d.messages.find(x => x.id === unm.dataset.unfavmsg) : null;
        if(!m) return;
        if (POV) {
          m.taFav = 0;
          delete m.taFavBy;
          if(chatSave(d)){ H.toast('已取消收藏'); buildFavs(el); }
          return;
        }
        m.fav = false;
        if(chatSave(d)){ H.toast('已取消收藏'); buildFavs(el); }
        return;
      }
      const jump = e.target.closest('[data-fjump]');
      if(jump){
        if (POV && window.Y && Y.phoneUI && typeof Y.phoneUI.go === 'function') { try { Y.phoneUI.go('chat'); return; } catch (err) {} }
        if(window.YanioShell) window.YanioShell.open('chat'); else location.href = 'index.html';
      }
    };
  }
  H.register('favorites', { title: '收藏', build: buildFavs });
})();
