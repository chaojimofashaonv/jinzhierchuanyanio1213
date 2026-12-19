/* yanio · 桌面：浏览器
   站内搜索：直接嵌手机版搜索结果（神马），全部在站内打开，不做跳转、不走代理。
   搜到的东西可以「发给 TA」，写进聊天记录（yanio.chat.v1）。 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc;
  const Y = window.Y || {};
  const RK = Y.recordkit || {};
  /* 联系人手机里直接跑桌面同一份原生浏览器页（H.pov==='ta'）：只读联系人手机本地搜索记录，不联网 */
  const POV = !!(H && H.pov === 'ta');

  const SEARCH = 'https://m.sm.cn/s?q=';
  const BILI_SEARCH = 'https://m.bilibili.com/search?keyword=';
  const BILI_VIDEO = 'https://www.bilibili.com/video/';
  const BILI_OPEN = 'https://m.bilibili.com/video/';
  const BILI_PLAYER = 'https://player.bilibili.com/player.html?bvid=';
  const IS_MOBILE = /Mobile|Android|iPhone|iPad|HarmonyOS/i.test(navigator.userAgent || '');

  const ICON = {
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    reload: '<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M19.4 4.4v4.4H15"/>',
    open: '<path d="M9 15 15.4 8.6"/><path d="M10.2 8.6h5.2v5.2"/>',
    share: '<path d="M12 15.2V4.4"/><path d="M8.5 7.6 12 4.1l3.5 3.5"/><path d="M5.6 13.4v5.4h12.8v-5.4"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.9"/>',
    search: '<circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4.3 4.3"/>',
    play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>';
  }

  /* ---------------- 地址 ---------------- */
  function looksLikeUrl(v) {
    if (/^https?:\/\//i.test(v)) return true;
    return /^[\w-]+(\.[a-z]{2,})(:\d+)?([/?#]|$)/i.test(v);
  }
  function targetOf(v) {
    if (/^https?:\/\//i.test(v)) return v;
    if (looksLikeUrl(v)) return 'https://' + v;
    return SEARCH + encodeURIComponent(v);
  }
  function isSearchUrl(url) {
    return String(url).indexOf(SEARCH) === 0;
  }
  function hostOf(url) {
    let h = url;
    try { h = new URL(url).host; } catch (e) {}
    return String(h || '').replace(/^www\./i, '');
  }
  function shortUrl(url) {
    return String(url).replace(/^https?:\/\//i, '').replace(/\/$/, '');
  }
  function contactName() {
    try {
      if (POV && H.identity && typeof H.identity.get === 'function') {
        const v = H.identity.get('chat');
        if (v && v.peer) return String(v.peer);
      }
      const c = H.contact && H.contact('chat');
      if (c && c.name) return c.name;
    } catch (e) {}
    return POV ? '你' : 'TA';
  }

  /* ---------------- B 站（官方链接 / 官方播放器） ---------------- */
  function biliId(v) {
    const s = String(v || '');
    const bv = s.match(/BV[0-9A-Za-z]{10}/);
    if (bv) return { bvid: bv[0] };
    const av = s.match(/\bav(\d+)\b/i);
    if (av) return { aid: av[1] };
    return null;
  }
  function fmtNum(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + ' 亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万';
    return String(n);
  }
  function durText(sec) {
    sec = Number(sec) || 0;
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  let biliSeq = 0;
  let biliReq = 0;
  function biliFetch(idObj, cb) {
    const name = '__ybili' + (++biliSeq);
    const q = idObj.bvid ? 'bvid=' + encodeURIComponent(idObj.bvid) : 'aid=' + encodeURIComponent(idObj.aid);
    const s = document.createElement('script');
    let done = false;
    function finish(data) {
      if (done) return;
      done = true;
      try { delete window[name]; } catch (e) { window[name] = undefined; }
      if (s.parentNode) s.parentNode.removeChild(s);
      cb(data);
    }
    window[name] = function (res) { finish(res && res.code === 0 ? res.data : null); };
    s.onerror = function () { finish(null); };
    s.src = 'https://api.bilibili.com/x/web-interface/view?' + q + '&jsonp=jsonp&callback=' + name;
    document.head.appendChild(s);
    setTimeout(function () { finish(null); }, 8000);
  }

  /* ---------------- 一起看：联系人的弹幕 / 聊天 ---------------- */
  const WATCH_LINES = [
    '这段我循环了好几遍', '你也在看吗', '别快进这一段', '画面好好看',
    '声音开小一点', '这里有点想哭', '一起看到结尾吧', '这个镜头我喜欢',
    '刚刚卡了一下', '记得喝水'
  ];
  const WATCH_REPLIES = [
    '嗯，我在看', '这一段我也喜欢', '你看得比我快', '刚刚走神了一下',
    '别跳，等下这段', '好，看到最后', '和你一起看感觉不一样', '记得眨眼', '我在'
  ];
  let watchStops = [];
  function watchStop() {
    var pn = document.querySelector('#panel');
    if (pn) pn.classList.remove('watch-fs');
    if (document.fullscreenElement) {
      try { document.exitFullscreen().catch(function () {}); } catch (e) {}
    }
    var bw = document.querySelector('#watch');
    if (bw && bw.parentNode === document.body) bw.parentNode.removeChild(bw);
    for (let i = 0; i < watchStops.length; i++) {
      try { watchStops[i](); } catch (e) {}
    }
    watchStops = [];
  }
  function watchLater(fn, ms) {
    const id = setTimeout(fn, ms);
    watchStops.push(function () { clearTimeout(id); });
  }
  function pickLine(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ---------------- 分享 ---------------- */
  /* 聊天 / 短信 / 私信里的链接卡点过来：先记下网址，面板一打开就直接开它 */
  let pendingUrl = '';
  function readChat() {
    let d = null;
    try { d = window.Y.store.chat(); } catch (e) {}
    if (!d || typeof d !== 'object') d = {};
    if (!Array.isArray(d.messages)) d.messages = [];
    if (!d.profile) {
      d.profile = { id: 'ta', name: '联系人', me: '用户', status: 'yanio · 在线', avatarImg: '', signature: '' };
    }
    if (!d.meta) d.meta = { used: {}, lastReplyAt: 0, statusAt: Date.now() };
    if (!d.v) d.v = 1;
    return d;
  }
  function sendShare(page, note) {
    const d = readChat();
    const title = page.q || hostOf(page.url);
    const id = 'web-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    d.messages.push({
      id: id,
      from: POV ? 'ta' : 'me',
      viaPhone: POV ? 1 : undefined,
      kind: 'card',
      text: title + (note ? ' · ' + note : ''),
      card: {
        label: page.search ? '浏览器 · 搜索结果' : '浏览器 · 网页',
        no: '',
        quote: title,
        foot: hostOf(page.url),
        seal: '网',
        note: note || ''
      },
      url: page.url,
      at: Date.now(),
      fav: false,
      taFav: 0
    });
    let ok = false;
    try { ok = window.Y.store.saveChat(d); } catch (e) { ok = false; }
    if (!ok) {
      H.toast('聊天记录这次没发出去，请稍后再试');
      return false;
    }
    H.toast('已发给 ' + contactName() + ' · 在聊天里能看到');
    return true;
  }

  function closeShare() {
    const old = document.querySelector('.share-layer');
    if (old) old.remove();
  }
  function shareSheet(page) {
    closeShare();
    const who = contactName();
    const label = page.search ? '浏览器 · 搜索结果' : '浏览器 · 网页';
    const title = page.q || hostOf(page.url);

    const layer = document.createElement('div');
    layer.className = 'share-layer';
    layer.innerHTML =
      '<div class="share-backdrop" data-share-cancel></div>' +
      '<section class="share-sheet" role="dialog" aria-modal="true" aria-label="发给 ' + esc(who) + '">' +
        '<div class="share-grab"></div>' +
        '<div class="share-head"><b>发给 ' + esc(who) + '</b><span>' + esc(label) + '</span></div>' +
        '<div class="share-card">' +
          '<span class="share-card-tag">' + (page.search ? '搜索结果' : '网页') + '</span>' +
          '<b class="share-card-title">' + esc(title) + '</b>' +
          '<span class="share-card-url">' + esc(shortUrl(page.url)) + '</span>' +
        '</div>' +
        '<label class="share-note"><input id="share-note" type="search" maxlength="40" placeholder="加一句话（可选）" autocomplete="off"></label>' +
        '<div class="share-actions">' +
          '<button type="button" class="ghost" data-share-cancel>取消</button>' +
          '<button type="button" class="primary" data-share-send>发送</button>' +
        '</div>' +
      '</section>';
    const shell = H.overlayRoot || document.querySelector('.home') || document.body;
    shell.appendChild(layer);

    const input = layer.querySelector('#share-note');
    const send = layer.querySelector('[data-share-send]');

    function onKey(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
    function close() {
      document.removeEventListener('keydown', onKey, true);
      closeShare();
    }
    function doSend() {
      const note = input.value.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (sendShare(page, note)) close();
    }
    layer.querySelectorAll('[data-share-cancel]').forEach(b => b.addEventListener('click', close));
    send.addEventListener('click', doSend);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSend(); } });
    document.addEventListener('keydown', onKey, true);
  }

  /* ---------------- 浏览器 ---------------- */
  function buildBrowser(el) {
    el.innerHTML =
      '<div class="rp-sec rp-page pg-browser">' +
        '<div id="b-hero">' + (POV
          ? H.hero('BROWSER', 'TA 的浏览器',
              '联系人手机里搜过的东西和当时看到的页面摘要；只读本机记录，不联网。')
          : H.hero('BROWSER', '站内搜一搜',
              '搜点什么，或者粘贴链接 / BV 号。结果在站内打开，顺手也能发给 TA。')) + '</div>' +
        '<div class="rp-card browser-bar">' +
          '<input class="id-input" id="b-q" type="search" placeholder="搜索、粘贴链接或 BV 号…" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
          '<button class="id-btn" id="b-go" type="button">搜索</button>' +
        '</div>' +
        '<div id="b-out"></div>' +
      '</div>';
    const out = $('#b-out', el), q = $('#b-q', el), heroEl = $('#b-hero', el);
    const browserState = RK.createState();
    function showHero(on) { if (heroEl) heroEl.hidden = !on; }

    function userHistRows(list, parsed) {
      if (!list.length) {
        return '<div class="id-empty">' + (RK.stateHasFilter(browserState) ? '没有匹配的搜索记录。' : '还没有搜索记录。搜点什么，或者直接输入网址。') + '</div>';
      }
      return '<div class="hist-list">' + list.map(function (s) {
        const hi = parsed ? RK.highlight(s, parsed) : esc(s);
        return '<div class="rp-card hist-row">' +
          '<button class="hist-main" type="button" data-q="' + esc(s) + '">' + icon('clock') + '<span>' + hi + '</span></button>' +
          '<button class="hist-share" type="button" data-share-q="' + esc(s) + '" aria-label="把这条发给 TA" title="发给 TA">' + icon('share') + '</button>' +
        '</div>';
      }).join('') + '</div>';
    }
    function bindUserHistRows() {
      out.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
        q.value = b.dataset.q;
        search(b.dataset.q);
      }));
      out.querySelectorAll('[data-share-q]').forEach(b => b.addEventListener('click', () => {
        const v = b.dataset.shareQ;
        const url = targetOf(v);
        shareSheet({ q: v, url: url, search: isSearchUrl(url) });
      }));
    }
    function renderUserHist() {
      const list = H.S.searches;
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function () { return Date.now(); },
        fields: function (s) { return [s, '搜索记录']; }
      }).list;
      const box = out.querySelector('#b-hist-list');
      if (box) {
        box.innerHTML = userHistRows(filtered, RK.parseQuery(browserState.query));
        bindUserHistRows();
      }
      const cnt = out.querySelector('.pg-browser [data-rk-count]');
      if (cnt) cnt.textContent = RK.countText(filtered.length, list.length, RK.stateHasFilter(browserState));
    }
    function history() {
      watchStop();
      showHero(true);
      if (POV && H.povBrowserList) { renderPovHistory(); return; }
      const list = H.S.searches;
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function () { return Date.now(); },
        fields: function (s) { return [s, '搜索记录']; }
      }).list;
      out.innerHTML =
        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>01</span>搜索记录' + (list.length ? ' · ' + list.length : '') + '</h4>' +
          RK.barHtml({
            id: 'b-hist-q',
            state: browserState,
            total: list.length,
            shown: filtered.length,
            placeholder: '筛选搜索记录… 多词/“短语”/-排除',
            dateRange: false
          }) +
          '<div id="b-hist-list">' + userHistRows(filtered, RK.parseQuery(browserState.query)) + '</div>' +
        '</div>' +
        '<p class="rp-hint lib-tiny">搜索会真的联网，结果直接开在站内 · 记录只保存在这台设备上。</p>';
      bindUserHistRows();
      if (RK.bind) RK.bind(out, { state: browserState, onChange: renderUserHist });
    }

    function povHistRows(list, parsed) {
      if (!list.length) {
        return '<div class="id-empty">' + (RK.stateHasFilter(browserState) ? '没有匹配的搜索记录。' : '还没有搜索记录。搜点什么，或者直接输入网址。') + '</div>';
      }
      const groups = RK.groups(list, { ts: function (s) { return s.at; }, state: browserState });
      return RK.groupsHtml(groups, {
        state: browserState,
        dayItemsClass: 'hist-list',
        renderItem: function (s) {
          const hi = parsed ? RK.highlight(s.q || '', parsed) : esc(s.q);
          return '<div class="rp-card hist-row">' +
            '<button class="hist-main" type="button" data-povrec="' + esc(s.id) + '">' + icon('clock') + '<span>' + hi + '</span></button>' +
          '</div>';
        }
      });
    }
    function bindPovHistRows() {
      out.querySelectorAll('[data-povrec]').forEach(function (b) {
        b.addEventListener('click', function () {
          const rec = H.povBrowserList().filter(function (x) { return x.id === b.dataset.povrec; })[0];
          if (rec) openPovRecord(rec);
        });
      });
    }
    function renderPovHist() {
      const list = H.povBrowserList();
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function (s) { return s.at; },
        fields: function (s) { return [s.q || '', s.cat || '', s.note || '', s.at || '']; }
      }).list;
      const box = out.querySelector('#b-hist-list');
      if (box) {
        box.innerHTML = povHistRows(filtered, RK.parseQuery(browserState.query));
        bindPovHistRows();
      }
      const cnt = out.querySelector('.pg-browser [data-rk-count]');
      if (cnt) cnt.textContent = RK.countText(filtered.length, list.length, RK.stateHasFilter(browserState));
    }
    function renderPovHistory() {
      const list = H.povBrowserList();
      const filtered = RK.filter(list, {
        state: browserState,
        ts: function (s) { return s.at; },
        fields: function (s) { return [s.q || '', s.cat || '', s.note || '', s.at || '']; }
      }).list;
      out.innerHTML =
        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>01</span>搜索记录' + (list.length ? ' · ' + list.length : '') + '</h4>' +
          RK.barHtml({
            id: 'b-hist-q',
            state: browserState,
            total: list.length,
            shown: filtered.length,
            placeholder: '搜搜索词、分类或日期… 多词/“短语”/-排除'
          }) +
          '<div id="b-hist-list">' + povHistRows(filtered, RK.parseQuery(browserState.query)) + '</div>' +
        '</div>' +
        '<p class="rp-hint lib-tiny">这是联系人手机浏览器里留下的搜索记录 · 只看本机，不联网。</p>';
      bindPovHistRows();
      if (RK.bind) RK.bind(out, { state: browserState, onChange: renderPovHist });
    }

    function povResults(qText) {
      const M = window.Y && window.Y.materials;
      const rows = (M && M.DEF && M.DEF.results) || [];
      if (!rows.length) return [];
      const U = window.Y && window.Y.util;
      const start = (U && U.hash ? U.hash(qText) : 0) % rows.length;
      return [rows[start], rows[(start + 2) % rows.length], rows[(start + 4) % rows.length]].filter(Boolean);
    }

    function openPovRecord(rec) {
      watchStop();
      showHero(false);
      const U = window.Y && window.Y.util;
      const when = U && U.dateLabel ? U.dateLabel(rec.at, true) : (U && U.hm ? U.hm(rec.at) : '');
      const picked = povResults(rec.q || '');
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host">' + esc(rec.cat || '网页') + '</span><span></span>' +
        '</div>' +
        '<div class="web-stage">' +
          '<div class="web-screen b-local"><div class="b-local-scroll">' +
            '<div class="b-local-head"><span>' + esc((rec.cat || '网页') + ' · ' + when) + '</span>' +
              '<b>' + esc(rec.q || '') + '</b>' +
              (rec.note ? '<small>' + esc(rec.note) + '</small>' : '') + '</div>' +
            picked.map(function (r) {
              return '<div class="b-local-res"><h4>' + esc(r.title || '') + '</h4><p>' + esc(r.text || '') + '</p><span>' + esc(rec.q || '') + ' · 搜索记录</span></div>';
            }).join('') +
          '</div></div>' +
          '<p class="web-note">这是联系人当时看到的页面摘要，留在手机浏览器记录里 · 不联网</p>' +
        '</div>';
      const back = $('#b-back', out);
      if (back) back.addEventListener('click', history);
    }

    function search(text) {
      const v = (text != null ? text : q.value).trim();
      if (!v) { q.focus(); return; }
      if (POV && H.povBrowserAdd) {
        const rec = H.povBrowserAdd(v);
        q.value = '';
        if (rec) openPovRecord(rec);
        return;
      }
      H.S.searches = [v].concat(H.S.searches.filter(x => x !== v)).slice(0, 8);
      H.save();
      /* B 站：链接 / BV 号直接看官方播放器；「b站 关键词」走 B 站搜索页 */
      const bili = biliId(v);
      if (bili) return openBili(bili);
      const kw = v.match(/^(?:b站|bilibili|哔哩哔哩)[\s:：]*(.+)$/i);
      if (kw) return biliSearch(kw[1].trim());
      const url = targetOf(v);
      page({ q: v, url: url, search: isSearchUrl(url) });
    }

    function biliSearch(keyword) {
      if (!keyword) { q.focus(); return; }
      page({
        q: keyword,
        url: BILI_SEARCH + encodeURIComponent(keyword),
        search: true,
        note: IS_MOBILE ? '' : '当前是桌面浏览器，B 站会按 UA 跳 PC 版；用手机打开就是手机版'
      });
    }

    function openBili(idObj) {
      const req = ++biliReq;
      showHero(false);
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host">bilibili.com</span><span></span>' +
        '</div>' +
        '<div class="bili"><p class="bili-wait">正在读取视频信息…</p></div>';
      $('#b-back', out).addEventListener('click', history);
      biliFetch(idObj, function (info) {
        /* 用户已经离开这个等待页 / 开了另一个视频：迟到的回调不能盖回当前页面 */
        if (req !== biliReq || !out.isConnected || !out.querySelector('.bili-wait')) return;
        paintBili(info, idObj);
      });
    }

    function paintBili(info, idObj) {
      watchStop();
      showHero(false);
      const bvid = (info && info.bvid) || idObj.bvid || '';
      const title = (info && info.title) || 'B 站视频';
      const url = bvid ? (BILI_VIDEO + bvid) : (BILI_VIDEO + 'av' + idObj.aid);
      const openUrl = bvid ? (BILI_OPEN + bvid) : (BILI_OPEN + 'av' + idObj.aid);
      const cover = info && info.pic ? String(info.pic).replace(/^http:/i, 'https:') : '';
      const owner = info && info.owner ? info.owner.name : '';
      const stat = (info && info.stat) || {};
      current = { q: title, title: title, url: url, search: false };

      const meta = [owner,
        stat.view != null ? fmtNum(stat.view) + ' 播放' : '',
        stat.danmaku != null ? fmtNum(stat.danmaku) + ' 弹幕' : ''
      ].filter(Boolean).join(' · ');

      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host" title="' + esc(url) + '">bilibili.com</span>' +
          '<div class="web-tools">' +
            '<a class="web-icon" href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="在 B 站打开" title="新标签">' + icon('open') + '</a>' +
            '<button class="web-share" id="b-share" type="button">' + icon('share') + '<span>发给 TA</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="bili">' +
          (cover ? '<figure class="bili-cover"><img src="' + esc(cover) + '" alt="" referrerpolicy="no-referrer" onerror="this.closest(\'figure\').style.display=\'none\'"><span>' + esc(durText(info && info.duration)) + '</span></figure>' : '') +
          '<h1 class="bili-title">' + esc(title) + '</h1>' +
          (meta ? '<div class="bili-meta">' + esc(meta) + '</div>' : '') +
          (bvid
            ? '<div class="bili-player"><iframe src="' + esc(BILI_PLAYER + encodeURIComponent(bvid) + '&page=1&high_quality=1&danmaku=0&autoplay=0') +
              '" title="' + esc(title) + '" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>'
            : '<p class="bili-wait">没取到视频信息，<a href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站打开</a></p>') +
          '<div class="bili-actions">' +
            '<button id="bili-watch" type="button">' + icon('play') + '<span>一起看</span></button>' +
            '<button id="bili-share" type="button">' + icon('share') + '<span>发给 TA</span></button>' +
            '<a href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站打开</a>' +
          '</div>' +
          '<p class="bili-note">官方播放器嵌入 · 内容版权归 UP 主与 B 站，分享只发原链接</p>' +
        '</div>';

      $('#b-back', out).addEventListener('click', history);
      $('#b-share', out).addEventListener('click', () => shareSheet(current));
      $('#bili-share', out).addEventListener('click', () => shareSheet(current));
      $('#bili-watch', out).addEventListener('click', () => watch(info, idObj));
    }

    /* ---- 一起看：站内播放 + 联系人弹幕 + 聊天 ---- */
    function watch(info, idObj) {
      watchStop();
      showHero(false);
      const bvid = (info && info.bvid) || idObj.bvid || '';
      const title = (info && info.title) || 'B 站视频';
      const url = bvid ? (BILI_VIDEO + bvid) : (BILI_VIDEO + 'av' + idObj.aid);
      const openUrl = bvid ? (BILI_OPEN + bvid) : (BILI_OPEN + 'av' + idObj.aid);
      const who = contactName();
      current = { q: title, title: title, url: url, search: false };
      const src = BILI_PLAYER + encodeURIComponent(bvid) +
        '&page=1&high_quality=1&danmaku=0&autoplay=1&as_wide=1' +
        '&hideCoverInfo=1&hideDanmakuButton=1&noFullScreenButton=1' +
        '&noShareButton=1&noRecommendButton=1&noRelated=1&noEndPage=1&noLogo=1';

      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>视频</span></button>' +
          '<span class="web-host" title="' + esc(url) + '">' + esc(title) + '</span>' +
          '<div class="web-tools">' +
            '<button class="web-icon" id="b-share" type="button" aria-label="把这条发给 TA">' + icon('share') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="watch" id="watch">' +
          '<div class="watch-stage">' +
            (bvid ? '<iframe id="watch-frame" src="' + esc(src) + '" title="' + esc(title) + '" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="eager" referrerpolicy="no-referrer"></iframe>' : '') +
            '<div class="dm-layer" id="dm-layer"></div>' +
          '</div>' +
          '<div class="watch-btns">' +
            '<button class="dm-toggle on" id="dm-toggle" type="button">弹幕</button>' +
            '<button class="dm-toggle watch-chat-btn" id="watch-chat-btn" type="button">聊天</button>' +
            '<button class="dm-toggle watch-orient-btn" id="watch-orient" type="button">竖屏</button>' +
            '<button class="dm-toggle" id="watch-reload" type="button">重播</button>' +
            '<button class="dm-toggle" id="watch-fs" type="button">全屏</button>' +
          '</div>' +
          '<div class="watch-rotate-tip">把手机横过来看</div>' +
          '<div class="watch-head">' +
            '<div><b>' + esc(title) + '</b><span>和 ' + esc(who) + ' 一起看</span></div>' +
            '<a class="watch-open" href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">在 B 站</a>' +
          '</div>' +
          '<div class="watch-chat">' +
            '<div class="wc-head"><b>' + esc(who) + '</b><span>边看边聊 · 发的话也会进聊天记录</span></div>' +
            '<div class="wc-list" id="wc-list"></div>' +
            '<div class="wc-input">' +
              '<input id="wc-text" type="search" maxlength="60" placeholder="说点什么…" autocomplete="off">' +
              '<button id="wc-send" type="button">发送</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const listEl = $('#wc-list', out);

      function renderMsgs() {
        const d = readChat();
        const msgs = d.messages.filter(function (m) { return m && m.kind === 'text' && m.text; }).slice(-24);
        listEl.innerHTML = msgs.length
          ? msgs.map(function (m) {
              return '<div class="wc-row ' + (m.from === 'me' ? 'me' : '') + '">' +
                '<span class="who">' + (m.from === 'me' ? '我' : esc(who)) + '</span>' +
                '<span class="txt">' + esc(m.text) + '</span>' +
                '<time>' + H.hm(m.at) + '</time>' +
              '</div>';
            }).join('')
          : '<p class="wc-empty">还没有聊过，说一句一起看吧。</p>';
        listEl.scrollTop = listEl.scrollHeight;
      }

      function spawnDm(text) {
        const layer = document.querySelector('#dm-layer');
        const toggle = document.querySelector('#dm-toggle');
        if (!layer || !text || !toggle || !toggle.classList.contains('on')) return;
        const dm = document.createElement('span');
        dm.className = 'dm';
        dm.textContent = text;
        dm.style.top = (8 + Math.floor(Math.random() * 5) * 13) + '%';
        dm.style.animationDuration = (7 + Math.random() * 4).toFixed(1) + 's';
        layer.appendChild(dm);
        dm.addEventListener('animationend', function () { dm.remove(); });
      }

      function pushMsg(from, text) {
        const d = readChat();
        d.messages.push({
          id: 'watch-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          from: from,
          kind: 'text',
          text: text,
          at: Date.now()
        });
        try { window.Y.store.saveChat(d); } catch (e) {}
        renderMsgs();
        if (from === 'ta') spawnDm(text);
      }

      function send() {
        const inp = $('#wc-text', out);
        const text = inp.value.replace(/\s+/g, ' ').trim();
        if (!text) { inp.focus(); return; }
        inp.value = '';
        pushMsg('me', text);
        watchLater(function () { pushMsg('ta', pickLine(WATCH_REPLIES)); }, 800 + Math.random() * 900);
      }

      function ambient() {
        if (!document.querySelector('#dm-layer')) { watchStop(); return; }
        spawnDm(pickLine(WATCH_LINES));
        watchLater(ambient, 9000 + Math.random() * 7000);
      }

      renderMsgs();
      $('#b-back', out).addEventListener('click', function () { watchStop(); paintBili(info, idObj); });
      $('#b-share', out).addEventListener('click', function () { shareSheet(current); });
      document.querySelector('#dm-toggle').addEventListener('click', function () {
        const on = this.classList.toggle('on');
        this.textContent = on ? '弹幕' : '弹幕关';
        if (!on) document.querySelector('#dm-layer').innerHTML = '';
      });
      function setWatchFs(on) {
        const w = document.querySelector('#watch');
        if (!w) return;
        w.classList.toggle('fs', on);
        w.classList.toggle('landscape', on);
        const btn = document.querySelector('#watch-fs');
        if (btn) btn.textContent = on ? '退出' : '全屏';
        const panel = document.querySelector('#panel');
        if (panel) panel.classList.toggle('watch-fs', on);
        const ob = document.querySelector('#watch-orient');
        if (ob) ob.textContent = on ? '竖屏' : '横屏';
        if (!on) w.classList.remove('chat-open');
      }
      function unlockOrient() {
        try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      }
      function onFsChange() {
        const w = document.querySelector('#watch');
        if (w && w.classList.contains('fs') && !document.fullscreenElement) {
          setWatchFs(false);
          unlockOrient();
        }
      }
      document.addEventListener('fullscreenchange', onFsChange);
      watchStops.push(function () { document.removeEventListener('fullscreenchange', onFsChange); });

      document.querySelector('#watch-fs').addEventListener('click', function () {
        const w = document.querySelector('#watch');
        const on = !w.classList.contains('fs');
        setWatchFs(on);
        if (on) {
          try { if (w.requestFullscreen) w.requestFullscreen().catch(function () {}); } catch (e) {}
          setTimeout(function () {
            try {
              if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
            } catch (e) {}
          }, 150);
          /* 原生全屏被拒时退回到 body，保证铺满窗口；成功则不动，免得视频重载 */
          setTimeout(function () {
            const w2 = document.querySelector('#watch');
            if (!w2 || !w2.classList.contains('fs')) return;
            if (!document.fullscreenElement && w2.parentNode !== document.body) {
              document.body.appendChild(w2);
              w2.dataset.bodyMounted = '1';
            }
          }, 400);
          H.toast('全屏了 · 自动播放中');
          setTimeout(function () { renderMsgs(); }, 60);
        } else {
          if (document.fullscreenElement) {
            try { document.exitFullscreen().catch(function () {}); } catch (e) {}
          }
          const w2 = document.querySelector('#watch');
          if (w2 && w2.dataset.bodyMounted) {
            delete w2.dataset.bodyMounted;
            out.appendChild(w2);
          }
          unlockOrient();
        }
      });
      document.querySelector('#watch-orient').addEventListener('click', function () {
        const w = document.querySelector('#watch');
        const on = w.classList.toggle('landscape');
        this.textContent = on ? '竖屏' : '横屏';
      });
      document.querySelector('#watch-reload').addEventListener('click', function () {
        const f = document.querySelector('#watch-frame');
        if (f) f.src = src + '&autoplay=1&_=' + Date.now();
      });
      document.querySelector('#watch-chat-btn').addEventListener('click', function () {
        document.querySelector('#watch').classList.toggle('chat-open');
        setTimeout(function () { renderMsgs(); }, 60);
      });
      $('#wc-send', out).addEventListener('click', send);
      $('#wc-text', out).addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); send(); }
      });

      /* 样式卡还没回来就点了「一起看」：补一次标题 */
      if (!info) {
        biliFetch(idObj, function (got) {
          if (!got || !document.querySelector('.watch-head')) return;
          const t = got.title || title;
          current.title = t;
          current.q = t;
          const h = document.querySelector('.web-host');
          if (h) h.textContent = t;
          const b = document.querySelector('.watch-head b');
          if (b) b.textContent = t;
        });
      }

      watchLater(ambient, 2600);
      const wd = setInterval(function () {
        if (!document.querySelector('#dm-layer') || (H.panel && H.panel.hidden)) { clearInterval(wd); watchStop(); }
      }, 1200);
      watchStops.push(function () { clearInterval(wd); });
    }

    function page(st) {
      watchStop();
      showHero(false);
      out.innerHTML =
        '<div class="web-top">' +
          '<button class="web-back" id="b-back" type="button">' + icon('back') + '<span>搜索记录</span></button>' +
          '<span class="web-host" title="' + esc(st.url) + '">' + esc(hostOf(st.url)) + '</span>' +
          '<div class="web-tools">' +
            '<button class="web-icon" id="b-reload" type="button" aria-label="重新载入" title="重新载入">' + icon('reload') + '</button>' +
            '<a class="web-icon" href="' + esc(st.url) + '" target="_blank" rel="noopener noreferrer" aria-label="在新标签打开" title="新标签">' + icon('open') + '</a>' +
            '<button class="web-share" id="b-share" type="button" aria-label="把这条发给 TA">' + icon('share') + '<span>发给 TA</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="web-stage">' +
          '<div class="web-screen">' +
            '<div class="web-load" id="b-load"><i class="web-spin"></i><b>正在打开网页…</b></div>' +
            /* 不给 allow-downloads：不少分享页（如 xhslink.com）在移动端会直接拉 APK，沙箱里下载会被浏览器拦掉，只留页面本身 */
            '<iframe class="web-frame" id="b-frame" src="' + esc(st.url) + '" title="' + esc(st.q) + '" loading="eager" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-presentation"></iframe>' +
            '<button class="web-float-close" id="b-float-close" type="button" aria-label="关闭网页" title="关闭网页，回到搜索记录">×</button>' +
          '</div>' +
          '<p class="web-note">' + esc(st.note || '结果直接开在站内 · 个别网站不允许被嵌进来，打不开时点右上角「新标签」') + '</p>' +
        '</div>';

      const frame = $('#b-frame', out), load = $('#b-load', out);
      let hidden = false;
      function loaded() { if (hidden) return; hidden = true; load.classList.add('gone'); }
      frame.addEventListener('load', () => setTimeout(loaded, 200));
      setTimeout(loaded, 9000);

      $('#b-back', out).addEventListener('click', history);
      $('#b-reload', out).addEventListener('click', () => {
        hidden = false;
        load.classList.remove('gone');
        frame.src = st.url;
      });
      $('#b-share', out).addEventListener('click', () => shareSheet(st));
      const floatClose = $('#b-float-close', out);
      if (floatClose) floatClose.addEventListener('click', history);
    }

    $('#b-go', el).addEventListener('click', () => search());
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    if (pendingUrl) {
      const u = pendingUrl;
      pendingUrl = '';
      q.value = u;
      search(u);
    } else {
      history();
    }
  }

  /* 站内别处要「打开这个网址」时走这里（链接卡是第一个用户） */
  H.openUrl = function (url) {
    const u = String(url || '').trim();
    if (!/^https?:\/\//i.test(u)) return;
    pendingUrl = u;
    H.openApp('browser');
  };

  H.register('browser', { title: '浏览器', build: buildBrowser });
})();
