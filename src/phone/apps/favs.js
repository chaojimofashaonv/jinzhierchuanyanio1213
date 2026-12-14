/* yanio · TA 的手机应用：收藏（联系人的收藏） */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const PD = Y.phoneData;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty;

  function preview(m) {
    if (!m) return '[消息]';
    if (m.kind === 'pic' || m.kind === 'image') return m.text && m.text !== '[图片]' ? '[图片] ' + m.text : '[图片]';
    if (m.kind === 'sticker') return '[表情] ' + (m.text || '');
    if (m.kind === 'voice') return '[语音 ' + (m.dur || 4) + '″]';
    if (m.kind === 'card') return String((m.card && m.card.quote) || m.text || '').replace(/\n/g, ' ');
    const L = window.Y && window.Y.links;
    if (L) {
      const url = L.first(m.text || '');
      if (url) return L.meta(url).title;
    }
    return m.text || '[消息]';
  }

  Y.phoneApps.register('favs', {
    render() {
      const list = PD.favoriteMessages();
      if (!list.length) return { title: '收藏', sub: '梦角的收藏', body: empty('梦角还没有收藏', '梦角替哪句话标了星，就会出现在这里') };
      const body = '<div class="app-note">梦角收藏的聊天 · 和聊天消息下方的 ★ 是同一份。</div>' +
        '<div class="fav-msg-list">' + list.map((x, i) => {
          const m = x.msg;
          return '<div class="fav-msg">' +
            '<div class="fav-msg-top"><span>NO.' + String(i + 1).padStart(2, '0') + '</span>' +
            '<button type="button" data-unfav="' + esc(m.id) + '" aria-label="取消收藏">★</button></div>' +
            '<p class="fav-msg-quote">「' + esc(preview(m)) + '」</p>' +
            '<div class="fav-msg-foot"><span>' + esc(m.from === 'ta' ? '梦角说的' : H.meName() + ' 说的') + ' · ' + U.dateLabel(x.fav.at || m.at, true) + '</span>' +
            (m.taFavBy === 'me' ? '<em class="fav-by">由 ' + esc(H.meName()) + ' 收藏</em>' : '') + '</div>' +
            '</div>';
        }).join('') + '</div>';
      return { title: '收藏', sub: '梦角的收藏', body };
    },

    bind(ctx, root, rerender) {
      root.querySelectorAll('[data-unfav]').forEach((b) => b.addEventListener('click', () => {
        PD.toggleFavorite(b.dataset.unfav);
        U.toast('已取消 梦角的收藏');
        rerender();
      }));
    }
  });
})();
