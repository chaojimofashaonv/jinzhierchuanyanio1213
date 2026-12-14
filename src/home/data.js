/* yanio · 桌面：统计
   只读聊天记录（yanio.chat.v1），算多少条、多少字、什么时候最常聊。
   不联网、不上传；「查看存储 / 导入导出」在控制中心的「数据」页。 */
(function () {
  const H = window.Home;
  const Y = window.Y;
  const esc = H.esc;

  const STOP = '的了是我你他她它们在有就不都一也这那和与吗呢吧啊呀很还又去来说着过给把被对要会能好没';

  function chatDoc() {
    try { return Y.store.chat(); } catch (e) { return null; }
  }
  function allMsgs() {
    const d = chatDoc();
    const list = (d && Array.isArray(d.messages)) ? d.messages : [];
    return list.filter(function (m) { return m && (+m.at || 0) > 0; });
  }
  function kindOf(m) {
    const k = String(m.kind || 'text');
    if (k === 'image' || k === 'pic') return 'image';
    if (k === 'voice' || k === 'audio') return 'voice';
    if (k === 'sticker' || k === 'emoji') return 'sticker';
    /* card 有两种：浏览器分享的网页卡带 url，字卡（「言」印）没有 url */
    if (k === 'card') return /^https?:\/\//i.test(String(m.url || '')) ? 'card' : 'letter';
    if (k === 'call') return 'call';
    return 'text';
  }
  function fmtDay(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function fmtDayTime(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function pct(n, max) {
    if (!max) return 0;
    return Math.max(n > 0 ? 5 : 0, Math.round(n / max * 100));
  }
  function topList(map, n, label) {
    return Object.keys(map).map(function (k) {
      return { k: k, n: map[k] };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, n).map(label);
  }

  function compute() {
    const d = chatDoc() || {};
    const list = allMsgs();
    const p = d.profile || {};
    const out = {
      meName: p.me || '我',
      peerName: p.name || '联系人',
      total: list.length, me: 0, ta: 0,
      chars: 0, textN: 0, longest: 0, longestText: '',
      first: 0, last: 0,
      kinds: { text: 0, image: 0, voice: 0, sticker: 0, letter: 0, card: 0, call: 0 },
      days: {}, hours: {}, weeks: {},
      emoji: {}, charsTop: {}, last7: [], streak: 0,
      dayCount: 0, max7: 0, sum7: 0,
      topHours: [], topWeeks: [], topEmoji: [], topChars: []
    };
    const now = new Date();
    const dayMs = 86400000;
    const weekCn = ['日', '一', '二', '三', '四', '五', '六'];

    list.forEach(function (m) {
      const at = +m.at || 0;
      const kind = kindOf(m);
      out.kinds[kind] = (out.kinds[kind] || 0) + 1;
      if (m.from === 'me') out.me++; else out.ta++;

      const day = new Date(at);
      const dk = day.toDateString();
      out.days[dk] = (out.days[dk] || 0) + 1;
      const h = day.getHours();
      out.hours[h] = (out.hours[h] || 0) + 1;
      const w = day.getDay();
      out.weeks[w] = (out.weeks[w] || 0) + 1;

      if (!out.first || at < out.first) out.first = at;
      if (at > out.last) out.last = at;

      const text = String(m.text || '');
      if (kind === 'text' || kind === 'sticker') {
        const len = Array.from(text).length;
        if (len) {
          out.textN++;
          out.chars += len;
          if (len > out.longest) { out.longest = len; out.longestText = text; }
          Array.from(text).forEach(function (ch) {
            if (/[\u4e00-\u9fa5]/.test(ch) && STOP.indexOf(ch) < 0) {
              out.charsTop[ch] = (out.charsTop[ch] || 0) + 1;
            }
          });
        }
      }
      const em = text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu);
      if (em) em.forEach(function (e) { out.emoji[e] = (out.emoji[e] || 0) + 1; });
    });

    out.dayCount = Object.keys(out.days).length;

    /* 连续聊天天数：今天有就从今天数，没有就从昨天数 */
    let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!out.days[cursor.toDateString()]) cursor = new Date(cursor.getTime() - dayMs);
    while (out.days[cursor.toDateString()]) {
      out.streak++;
      cursor = new Date(cursor.getTime() - dayMs);
    }

    /* 近七天 */
    for (let i = 6; i >= 0; i--) {
      const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d0.toDateString();
      const n = out.days[key] || 0;
      out.max7 = Math.max(out.max7, n);
      out.last7.push({
        n: n,
        label: i === 0 ? '今天' : '周' + weekCn[d0.getDay()],
        date: (d0.getMonth() + 1) + '/' + d0.getDate()
      });
    }
    out.sum7 = out.last7.reduce(function (a, b) { return a + b.n; }, 0);

    out.topHours = topList(out.hours, 3, function (x) { return x.k + ' 点（' + x.n + '）'; });
    out.topWeeks = topList(out.weeks, 2, function (x) { return '周' + weekCn[+x.k] + '（' + x.n + '）'; });
    out.topEmoji = topList(out.emoji, 6, function (x) { return x.k; });
    out.topChars = topList(out.charsTop, 8, function (x) { return x; });
    return out;
  }

  function stat(n, label) {
    return '<div class="rp-tile stat"><b>' + n + '</b><span>' + label + '</span></div>';
  }
  function line(k, v, small) {
    return '<div class="rp-line"><span class="rp-k">' + k +
      (small ? '<small>' + esc(small) + '</small>' : '') + '</span><b class="st-v">' + v + '</b></div>';
  }

  function buildStats(el) {
    const s = compute();
    const root = document.createElement('div');
    root.className = 'yg-page pg-stats';
    el.innerHTML = '';
    el.appendChild(root);

    if (!s.total) {
      root.innerHTML = '<div class="rp-sec yg-sec">' +
        H.hero('STATS', '我们说了多少话', '只统计这台设备上的聊天记录；不联网、不上传。') +
        '<div class="rp-group"><h4 class="rp-gt"><span>01</span>概览</h4>' +
          '<div class="rp-card"><p class="rp-hint">还没有聊天记录。先去和 TA 说一句，再回来看看。</p>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-st-go>去聊天</button></div></div>' +
        '</div></div>';
      root.querySelector('[data-st-go]').addEventListener('click', function () { H.openApp('chat'); });
      return;
    }

    const bars = s.last7.map(function (d) {
      return '<div class="st-day' + (d.n ? '' : ' zero') + '" title="' + d.date + ' · ' + d.n + ' 条">' +
        '<span class="st-n">' + (d.n || '') + '</span>' +
        '<i style="height:' + pct(d.n, s.max7) + '%"></i>' +
        '<em>' + d.label + '</em></div>';
    }).join('');

    const emoji = s.topEmoji.length
      ? '<div class="st-chars">' + s.topEmoji.map(function (e) {
          return '<span class="st-char">' + e + '</span>';
        }).join('') + '</div>'
      : '<p class="rp-hint">还没发过 emoji。</p>';
    const chars = s.topChars.length
      ? '<div class="st-chars">' + s.topChars.map(function (c) {
          return '<span class="st-char">' + esc(c.k) + '<i>' + c.n + '</i></span>';
        }).join('') + '</div>'
      : '<p class="rp-hint">文字还不多，算不出常用字。</p>';

    root.innerHTML = '<div class="rp-sec yg-sec">' +
      H.hero('STATS', '我们说了多少话', '只统计这台设备上的聊天记录，不联网、不上传。点下面的「再算一次」可手动刷新。') +

      '<div class="rp-group"><h4 class="rp-gt"><span>01</span>概览</h4>' +
        '<div class="rp-card"><div class="rp-grid stat-grid">' +
          stat(s.total, '聊天消息') + stat(s.me, '我发的') +
          stat(s.ta, s.peerName + '发的') + stat(s.dayCount, '有聊的天数') +
        '</div><div class="rp-grid stat-grid" style="margin-top:7px">' +
          stat(s.streak, '连续天数') + stat(s.chars, '说过的字') +
          stat(s.textN, '文字条数') + stat(s.textN ? Math.round(s.chars / s.textN) : 0, '平均每条字') +
        '</div></div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>02</span>近七天</h4>' +
        '<div class="rp-card">' +
          '<div class="st-bars">' + bars + '</div>' +
          '<p class="rp-hint">这七天共 ' + s.sum7 + ' 条，最多的一天 ' + s.max7 + ' 条。</p>' +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>03</span>时间与习惯</h4>' +
        '<div class="rp-card">' +
          line('最活跃时段', s.topHours.length ? esc(s.topHours.join(' · ')) : '还没有') +
          line('最活跃星期', s.topWeeks.length ? esc(s.topWeeks.join(' · ')) : '还没有') +
          line('第一条', s.first ? fmtDayTime(s.first) : '—') +
          line('最近一条', s.last ? fmtDay(s.last) : '—') +
          (s.longest ? '<p class="rp-hint st-long">最长的一条 ' + s.longest + ' 字：' +
            esc(s.longestText.slice(0, 42)) + (s.longestText.length > 42 ? '…' : '') + '</p>' : '') +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>04</span>消息类型</h4>' +
        '<div class="rp-card"><div class="rp-grid stat-grid">' +
          stat(s.kinds.text, '文字') + stat(s.kinds.image, '图片') +
          stat(s.kinds.voice, '语音') + stat(s.kinds.sticker, '表情') +
          stat(s.kinds.letter, '字卡') + stat(s.kinds.card, '网页卡') +
          stat(s.kinds.call, '通话消息') +
        '</div></div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>05</span>常出现</h4>' +
        '<div class="rp-card">' +
          '<div class="st-sub">常用 emoji</div>' + emoji +
          '<div class="st-sub" style="margin-top:12px">常用字</div>' + chars +
        '</div>' +
      '</div>' +

      '<button class="rp-reset" type="button" data-st-again>再算一次</button>' +
    '</div>';

    const again = root.querySelector('[data-st-again]');
    if (again) again.addEventListener('click', function () { buildStats(el); H.toast('统计已刷新'); });
  }

  H.register('data', { title: '统计', build: buildStats });
})();
