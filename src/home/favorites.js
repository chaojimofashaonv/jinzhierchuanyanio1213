/* yanio · 桌面：收藏（只放我收藏的消息；TA 收藏的聊天去查手机里看） */
(function () {
  const H = window.Home;
  const esc = H.esc, dayLabel = H.dayLabel;
  const CHAT_KEY = 'yanio.chat.v1';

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
    const mine = msgs.filter(m => m.fav).sort((a, b) => b.at - a.at);

    let body;
    if(!mine.length){
      body = '<div class="id-empty">还没有我收藏的消息。<br>在聊天里长按一条消息，选「收藏」就会出现在这里。</div>';
    } else {
      body = '<div class="fav-msgs">' + mine.map((m, i) => {
        const fromMe = m.from === 'me';
        /* 梦角偷用我的手机发的：说话人写联系人，不写我 */
        const byPeer = !!(m.viaPhone && fromMe);
        const who = byPeer ? taName : (fromMe ? meName : taName);
        return '<div class="rp-card favc">' +
          '<button class="favc-main" type="button" data-fjump="' + esc(m.id) + '">' +
            '<span class="favc-top"><span class="favc-tag">我收藏的</span><span class="favc-no">NO.' + String(i + 1).padStart(3, '0') + '</span></span>' +
            '<span class="favc-quote">「' + esc(msgText(m)) + '」</span>' +
            '<span class="favc-foot"><span>' + esc(who) + ' 说的 · ' + esc(dayLabel(m.at)) + '</span><span class="favc-seal">' + esc(meName.slice(0, 1)) + '</span></span>' +
          '</button>' +
          '<button class="favc-star" type="button" data-unfavmsg="' + esc(m.id) + '" aria-label="取消收藏" title="取消收藏">★</button>' +
        '</div>';
      }).join('') + '</div>';
    }

    el.innerHTML = '<div class="rp-sec rp-page pg-favs">' +
      H.hero('FAVORITES', '我收藏的句子',
        '在聊天里长按一条消息、选「收藏」就会落在这里；只保存在这台设备上。') +
      '<div class="rp-group">' +
        '<h4 class="rp-gt"><span>01</span>我收藏的' + (mine.length ? ' · ' + mine.length + ' 条' : '') + '</h4>' +
        body +
      '</div>' +
      '<div class="rp-line col fav-foot">' +
        '<span class="rp-hint">TA 收藏的聊天不在这里，去「查手机 → 收藏」就能看到。</span>' +
        '<button class="id-btn" type="button" data-checkphone>去查手机看 TA 的收藏</button>' +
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
        m.fav = false;
        if(chatSave(d)){ H.toast('已取消收藏'); buildFavs(el); }
        return;
      }
      const jump = e.target.closest('[data-fjump]');
      if(jump){ if(window.YanioShell) window.YanioShell.open('chat'); else location.href = 'index.html'; }
    };
  }
  H.register('favorites', { title: '收藏', build: buildFavs });
})();
