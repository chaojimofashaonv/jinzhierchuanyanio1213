/* yanio · 梦角的手机应用：通话（原生 iOS 电话的对面视角） */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const A = Y.art;
  const PD = Y.phoneData;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty;
  const typeLabel = H.typeLabel, durText = H.durText, totalText = H.totalText;

  const IC = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.4V12l3.3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.3" r="3.7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.2 19.5c.8-3.5 3.4-5.5 6.8-5.5s6 2 6.8 5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    keypad: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="8" cy="5.6" r="1.5"/><circle cx="12" cy="5.6" r="1.5"/><circle cx="16" cy="5.6" r="1.5"/><circle cx="8" cy="10.4" r="1.5"/><circle cx="12" cy="10.4" r="1.5"/><circle cx="16" cy="10.4" r="1.5"/><circle cx="8" cy="15.2" r="1.5"/><circle cx="12" cy="15.2" r="1.5"/><circle cx="16" cy="15.2" r="1.5"/><circle cx="12" cy="20" r="1.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 3.8 9.8 7l-1.6 2.2c.9 2.1 2.5 3.7 4.6 4.6L15 12.2l3.2 2.4-1.4 3.2c-.5 1.1-1.7 1.6-2.8 1.2C8.5 17.3 4.4 13 2.8 7.8c-.4-1.1.1-2.3 1.2-2.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    sms: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h15v10h-8l-4 3v-3h-3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    video: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6.5" width="12" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m15.5 10 5-2.6v9.2l-5-2.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
  };

  function allCalls(d) {
    const list = (d.calls || []).map((c) => ({
      id: c.id || ('c-' + c.at),
      name: c.name || H.meName(),
      type: c.type || 'in',
      at: Number(c.at) || 0,
      sec: Math.max(0, Number(c.sec) || 0),
      mode: c.mode || 'voice'
    }));
    H.homeCalls().forEach((c) => {
      if (!list.some((x) => x.id === c.id)) list.push(c);
    });
    return list.sort((a, b) => b.at - a.at);
  }

  function draftCard(drafts) {
    if (!drafts.length) return '';
    return '<div class="pcalls-drafts">' +
      '<div class="pcalls-drafts-head"><b>没说完的话</b><em>' + drafts.length + ' 条草稿</em></div>' +
      drafts.slice(0, 6).map((w) =>
        '<div class="pcalls-draft">' +
          '<div class="pcalls-draft-meta"><span>' + esc(w.cat || '草稿') + '</span><time>' + esc(U.dateLabel(w.at)) + '</time></div>' +
          '<p>' + esc(w.text || '') + '</p>' +
        '</div>').join('') +
      '</div>';
  }

  function recent(c, calls, drafts) {
    const total = calls.reduce((n, x) => n + x.sec, 0);
    const today = U.todayKey();
    const todaySec = calls.reduce((n, x) => n + (U.dayKey(x.at) === today ? x.sec : 0), 0);
    let html = '<div class="pcalls-head"><h1 class="pcalls-title">最近通话</h1>' +
      '<p class="pcalls-sum">总通话 ' + esc(totalText(total)) + ' · 今天 ' + esc(totalText(todaySec)) + '</p></div>';

    if (!calls.length) {
      html += empty('没有最近通话', '和梦女的通话会显示在这里');
    } else {
      html += '<div class="pcalls-group">' + calls.slice(0, 60).map((x) => {
        const missed = x.type === 'missed' || !x.sec;
        const typ = x.type === 'out' ? '已拨' : missed ? '未接来电' : '已接';
        const icon = missed ? A.icon('phoneMiss') : x.type === 'out' ? A.icon('phoneOut') : A.icon('phoneIn');
        return '<div class="pcalls-cell">' +
          '<div class="pcalls-main"><b>' + esc(x.name) + '</b>' +
          '<small class="' + (missed ? 'miss' : '') + '"><i class="pcalls-ic">' + icon + '</i>' + esc(typ) +
          (x.sec ? ' · ' + esc(durText(x.sec)) : '') + (x.mode === 'video' ? ' · 视频' : '') + '</small></div>' +
          '<span class="pcalls-time">' + esc(U.dateLabel(x.at)) + '</span></div>';
      }).join('') + '</div>';
    }
    html += draftCard(drafts);
    return html;
  }

  function contacts(c) {
    return '<div class="pcalls-scroll"><div class="pcalls-contact-card">' +
      '<span class="pcalls-contact-ava">' + U.personIcon() + '</span>' +
      '<h2 class="pcalls-contact-name">' + esc(c.name) + '</h2>' +
      '<div class="pcalls-quick">' +
        '<button type="button" data-pcall="sms"><span class="pcalls-qbtn sms">' + IC.sms + '</span><b>短信</b></button>' +
        '<button type="button" data-pcall="voice"><span class="pcalls-qbtn voice">' + IC.phone + '</span><b>呼叫</b></button>' +
        '<button type="button" data-pcall="video"><span class="pcalls-qbtn video">' + IC.video + '</span><b>视频</b></button>' +
      '</div></div>' +
      '<div class="pcalls-contact-group"><div class="pcalls-contact-line"><span>手机</span><b>520</b></div></div>' +
      '<p class="pcalls-foot">这是梦角手机里的通讯录，只能看。</p></div>';
  }

  function dial(ctx) {
    const val = ctx.dial || '';
    const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
    return '<div class="pcalls-scroll pcalls-dial-wrap">' +
      '<div class="pcalls-dial-num">' + (esc(val) || '&nbsp;') + '</div>' +
      '<div class="pcalls-keys">' + keys.map(([k, sub]) =>
        '<button type="button" class="pcalls-key" data-key="' + esc(k) + '"><b>' + esc(k) + '</b><span>' + esc(sub) + '</span></button>').join('') + '</div>' +
      '<button type="button" class="pcalls-callbtn" data-pcall="voice">' + IC.phone + '</button>' +
      '<p class="pcalls-foot">只能看，不能替梦角拨号。</p></div>';
  }

  function firstChar(s) {
    const a = Array.from(String(s || '').trim());
    return a.length ? a[0] : '·';
  }

  Y.phoneApps.register('calls', {
    render(ctx, d) {
      const c = { name: H.meName() };
      const calls = allCalls(d);
      const drafts = PD.drafts('calls');
      const tab = ctx.tab || 'recent';
      const body = '<div class="pcalls-app">' +
        '<header class="pcalls-top"><button class="pcalls-back" type="button" data-app-back aria-label="返回">‹</button></header>' +
        '<div class="pcalls-pane">' +
        (tab === 'contacts' ? contacts(c) : tab === 'dial' ? dial(ctx) : '<div class="pcalls-scroll">' + recent(c, calls, drafts) + '</div>') +
        '</div>' +
        '<nav class="pcalls-tabbar">' +
        '<button type="button" class="pcalls-tab' + (tab === 'recent' ? ' on' : '') + '" data-pctab="recent">' + IC.clock + '<span>最近通话</span></button>' +
        '<button type="button" class="pcalls-tab' + (tab === 'contacts' ? ' on' : '') + '" data-pctab="contacts">' + IC.person + '<span>通讯录</span></button>' +
        '<button type="button" class="pcalls-tab' + (tab === 'dial' ? ' on' : '') + '" data-pctab="dial">' + IC.keypad + '<span>拨号键盘</span></button>' +
        '</nav></div>';
      return { bare: true, title: '通话', body };
    },

    bind(ctx, root, rerender) {
      root.querySelectorAll('[data-pctab]').forEach((b) => b.addEventListener('click', () => {
        ctx.tab = b.dataset.pctab;
        rerender();
      }));
      root.querySelectorAll('[data-pcall]').forEach((b) => b.addEventListener('click', () => {
        U.toast('只能看，不能替梦角操作');
      }));
      root.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
        ctx.dial = (ctx.dial || '') + b.dataset.key;
        rerender();
      }));
    }
  });
})();
