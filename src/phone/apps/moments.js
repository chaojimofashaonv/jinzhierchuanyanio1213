/* yanio · 梦角的手机应用：动态（原生黑X 时间线的对面视角） */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const PD = Y.phoneData;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty;

  const IC = {
    verified: '<svg class="px-ic px-fill" viewBox="0 0 24 24"><path d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"/></svg>',
    reply: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/></svg>',
    repost: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M17 1.5 21 5.5l-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22.5 3 18.5l4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    like: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/></svg>',
    views: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M6 20V10M12 20V4M18 20v-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    bookmark: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/></svg>',
    share: '<svg class="px-ic" viewBox="0 0 24 24"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ---------------- 和桌面动态一致的确定性数字 ---------------- */
  function hashStr(s) {
    let h = 2166136261;
    s = String(s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fmt(n) {
    n = Number(n) || 0;
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }
  function ago(ts) {
    const s = Math.max(0, (Date.now() - (Number(ts) || Date.now())) / 1000);
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.floor(s / 60) + '分钟';
    if (s < 86400) return Math.floor(s / 3600) + '小时';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function stats(m) {
    const r = rng(hashStr(String(m.id || '') + '|' + String(m.text || '')));
    const hrs = Math.max(0, (Date.now() - (Number(m.at) || Date.now())) / 36e5);
    const grow = (k) => Math.min(1, hrs / k);
    const cm = Array.isArray(m.comments) ? m.comments.length : 0;
    const lk = Array.isArray(m.likes) ? m.likes.length : 0;
    return {
      reply: cm,
      repost: Math.floor((3 + r() * 160) * grow(7)),
      like: Math.floor((9 + r() * 720) * grow(4)) + lk,
      view: Math.floor((320 + r() * 21000) * grow(3))
    };
  }

  /* ---------------- 头像：和桌面黑X 一样的渐变字母 ---------------- */
  const AVA_COLORS = [
    ['#5b8def', '#8e6cf0'], ['#f91880', '#ff8a3d'], ['#00ba7c', '#1d9bf0'],
    ['#7856ff', '#f91880'], ['#ffb700', '#ff6b6b']
  ];
  const avaCache = Object.create(null);
  function avatarFor(name) {
    const key = String(name == null ? '?' : name).trim() || '?';
    if (avaCache[key]) return avaCache[key];
    const c = AVA_COLORS[hashStr(key) % AVA_COLORS.length];
    const ch = key.slice(0, 1);
    const font = ch.charCodeAt(0) > 127 ? 'Songti SC,SimSun,serif' : 'Georgia,serif';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs>' +
      '<rect width="64" height="64" fill="url(#g)"/>' +
      '<text x="32" y="44" font-family="' + font + '" font-size="30" font-weight="600" fill="#fff" text-anchor="middle">' + esc(ch) + '</text></svg>';
    return (avaCache[key] = 'data:image/svg+xml,' + encodeURIComponent(svg));
  }

  function handleFor(name) {
    const s = String(name || 'ta').replace(/[^\w\u4e00-\u9fa5-]/g, '').slice(0, 20);
    return '@' + (s || 'ta');
  }

  function commentHtml(m, ta) {
    const list = Array.isArray(m.comments) ? m.comments : [];
    if (!list.length) return '';
    return '<div class="px-cmts">' + list.slice(-3).map((c) => {
      const who = c.me ? H.meName() : String(c.by || '');
      const label = who === ta ? '我' : who;
      const to = c.to ? ' 回复 ' + (String(c.to) === ta ? '我' : c.to) + '：' : '：';
      return '<div class="px-cmt"><span class="px-cmt-ava ' + (who === ta ? 'ta' : 'me') + '">' + U.personIcon() + '</span>' +
        '<div class="px-cmt-body"><b>' + esc(label) + '</b>' + esc(to) + esc(c.text || '') + '</div></div>';
    }).join('') + '</div>';
  }

  function draftHtml(drafts) {
    if (!drafts.length) return '';
    return drafts.slice(0, 5).map((w) =>
      '<div class="px-draft">' +
        '<div class="px-draft-top"><span>草稿 · 未发布</span><time>' + esc(U.dateLabel(w.at)) + '</time></div>' +
        '<p>' + esc(w.text || '') + '</p>' +
      '</div>').join('');
  }

  function theme() {
    try {
      const ui = JSON.parse(localStorage.getItem('yanio.x.ui.v1') || '{}') || {};
      return ui.theme === 'dark' ? 'dark' : 'light';
    } catch (e) { return 'light'; }
  }

  Y.phoneApps.register('moments', {
    render() {
      const list = H.moments();
      const ta = H.taName();
      const me = H.meName();
      const drafts = PD.drafts('moments');
      const top = '<header class="px-top">' +
        '<button class="px-back" type="button" data-app-back aria-label="返回">‹</button>' +
        '<span class="px-top-ava me">' + U.personIcon() + '</span>' +
        '<div class="px-title">主页</div><span class="px-top-space" aria-hidden="true"></span></header>';

      let feed = draftHtml(drafts);
      if (!list.length && !drafts.length) {
        feed += empty('还没有动态', '梦角和你的动态会出现在这里');
      } else {
        list.forEach((m) => {
          const mine = !!m.by;                         // 梦角自己发的
          const author = mine ? ta : me;
          const st = stats(m);
          const photo = m.photo ? H.mediaSrc(m.photo) : '';
          feed += '<article class="px-item">' +
            '<span class="px-ava ' + (mine ? 'ta' : 'me') + '">' + U.personIcon() + '</span>' +
            '<div class="px-main">' +
              '<div class="px-head"><b class="px-name">' + esc(author) + '</b>' +
              (mine ? '<span class="px-badge">' + IC.verified + '</span>' : '') +
              '<span class="px-meta">' + esc(handleFor(author)) + ' · ' + esc(ago(m.at)) + '</span></div>' +
              '<div class="px-text">' + esc(m.text || '') + '</div>' +
              (photo ? '<div class="px-photo"><img src="' + esc(photo) + '" alt=""></div>' : '') +
              '<div class="px-acts">' +
                '<span class="px-act reply">' + IC.reply + '<i>' + fmt(st.reply) + '</i></span>' +
                '<span class="px-act repost">' + IC.repost + '<i>' + fmt(st.repost) + '</i></span>' +
                '<span class="px-act like">' + IC.like + '<i>' + fmt(st.like) + '</i></span>' +
                '<span class="px-act views">' + IC.views + '<i>' + fmt(st.view) + '</i></span>' +
                '<span class="px-act bookmark">' + IC.bookmark + '</span>' +
                '<span class="px-act share">' + IC.share + '</span>' +
              '</div>' +
              commentHtml(m, ta) +
            '</div></article>';
        });
      }

      return {
        bare: true,
        title: '动态',
        body: '<div class="px-app ' + theme() + '">' + top + '<div class="px-feed" id="px-feed">' + feed + '</div></div>'
      };
    },

    bind(ctx, root) {
      const feed = root.querySelector('#px-feed');
      if (feed) feed.scrollTop = 0;
    }
  });
})();
