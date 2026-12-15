/* yanio · 桌面：通话
   参考 iOS 电话：底部页签（最近通话 / 通讯录 / 拨号键盘），
   通讯录里只有联系人；通话是模拟的语音 / 视频通话：不能打字，
   只能按住说话和换表情，联系人用【主字卡】的内容回话。 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc, uid = H.uid, pad = H.pad, hm = H.hm;

  const MAX_DIAL = 15;

  function contact() {
    if (H.contact) return H.contact('sms');
    return { id: 'ta', name: '联系人', me: '用户', digits: '520', number: '520' };
  }
  /* 通讯录（短信）场景的昵称 / 头像：和桌面设置「形象 → 通讯录（短信）」共用同一份 */
  function smsIdent() {
    try {
      if (H.identity && H.identity.get) return H.identity.get('sms');
    } catch (e) {}
    return null;
  }
  function myName() {
    const v = smsIdent();
    if (v && v.me) return v.me;
    const c = contact();
    return String(c.me || '').trim() || '用户';
  }
  function myAvatar() {
    const v = smsIdent();
    return v && v.meAvatar ? v.meAvatar : '';
  }
  function peerAvatar() {
    const v = smsIdent();
    return v && v.peerAvatar ? v.peerAvatar : '';
  }
  /* 通讯录昵称：独立库模式下就是通讯录（短信）这一套里的联系人昵称，不再只是跟随聊天的单字段 */
  function smsNameRaw() {
    const v = smsIdent();
    if (v) return String(v.peer || '').trim();
    return String(contact().name || '').trim();
  }
  function durText(sec) {
    sec = Math.max(0, Number(sec) || 0);
    return Math.floor(sec / 60) + '′' + pad(sec % 60) + '″';
  }
  function sameName(a, b) {
    return String(a == null ? '' : a).trim().toLowerCase() ===
      String(b == null ? '' : b).trim().toLowerCase();
  }
  function prettyDial(d) {
    return String(d || '').replace(/(\d{4})(?=\d)/g, '$1 ');
  }
  /* iOS 最近通话右侧的时间：今天给时刻，昨天给“昨天”，更早给日期 */
  function dayStamp(ts) {
    const d = new Date(ts || Date.now());
    const n = new Date();
    if (d.toDateString() === n.toDateString()) return hm(ts);
    const y = new Date(n.getTime() - 86400000);
    if (d.toDateString() === y.toDateString()) return '昨天';
    if (d.getFullYear() === n.getFullYear()) return (d.getMonth() + 1) + '/' + d.getDate();
    return d.getFullYear() + '/' + (d.getMonth() + 1);
  }
  /* 今天只留时刻，别写成「13:48 13:48」；更早的日期补上时刻 */
  function whenText(ts) {
    const d = new Date(ts || Date.now());
    if (d.toDateString() === new Date().toDateString()) return hm(ts);
    return dayStamp(ts) + ' ' + hm(ts);
  }
  /* 通话记录的时间轴精确到秒 */
  function hms(ts) {
    const d = new Date(ts || Date.now());
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  /* 联系人的默认头像：统一用中性人形矢量，不写名字首字 */
  function personIcon() {
    const U = window.Y && window.Y.util;
    if (U && typeof U.personIcon === 'function') return U.personIcon();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>';
  }

  /* ---------------- 表情 ---------------- */
  const EXPR = [
    { id: 'calm', emoji: '😌', label: '平静' },
    { id: 'happy', emoji: '😊', label: '开心' },
    { id: 'shy', emoji: '😳', label: '害羞' },
    { id: 'love', emoji: '🥰', label: '心动' },
    { id: 'miss', emoji: '🥺', label: '想念' },
    { id: 'surprise', emoji: '😮', label: '惊讶' },
    { id: 'soft', emoji: '💗', label: '温柔' },
    { id: 'play', emoji: '😏', label: '调皮' },
    { id: 'tired', emoji: '😴', label: '困倦' },
    { id: 'sad', emoji: '😔', label: '低落' },
    { id: 'laugh', emoji: '😄', label: '笑' },
    { id: 'think', emoji: '🤔', label: '在想' }
  ];
  const EXPR_MAP = {};
  EXPR.forEach(function (e) { EXPR_MAP[e.id] = e; });
  function exprOf(id) { return EXPR_MAP[id] || EXPR[0]; }
  function randomExpr() { return EXPR[Math.floor(Math.random() * EXPR.length)]; }
  function exprForLine(text) {
    const s = String(text || '');
    if (/晚安|睡|困|梦/.test(s)) return 'tired';
    if (/想你|喜欢|爱|心动|贴贴/.test(s)) return 'love';
    if (/害羞|脸红/.test(s)) return 'shy';
    if (/难过|累|不开心|哭|委屈|生气/.test(s)) return 'sad';
    if (/吃|饭|饿|咖啡/.test(s)) return 'happy';
    if (/笑|开心|高兴|好听/.test(s)) return 'laugh';
    if (/冷|雪|雨|风|暖|夜/.test(s)) return 'soft';
    if (/[?？]|怎么|为什么|吗/.test(s)) return 'think';
    return randomExpr().id;
  }

  /* ---------------- 联系人台词：优先主字卡 ---------------- */
  function dedupe(list) {
    const seen = {};
    return list.filter(function (t) {
      const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
      if (!s || seen[s]) return false;
      seen[s] = 1;
      return true;
    }).map(function (t) { return String(t).replace(/\s+/g, ' ').trim(); });
  }
  function callPool() {
    const c = contact();
    const M = window.Y && window.Y.materials;
    let main = [];
    if (M) {
      main = M.pool(c.id, 'import.主字卡').map(function (x) {
        return x && (x.text || x.title);
      }).filter(Boolean);
    }
    main = dedupe(main);
    if (main.length) return main;

    let back = [];
    if (M) {
      ['reply.通用', 'reply.导入', 'reply.闲聊', 'reply.晚安', 'reply.早安', 'reply.吃饭'].forEach(function (path) {
        M.pool(c.id, path).forEach(function (x) {
          const t = x && (x.text || x.title);
          if (t) back.push(String(t));
        });
      });
    }
    back = dedupe(back);
    if (back.length) return back;
    return ['嗯，我在。', '然后呢？', '你说。', '我听着。', '今天怎么样？', '不用急，慢慢说。', '好。', '我在。'];
  }

  /* ---------------- 图标 ---------------- */
  const IC = {
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 3.8l3.1 3.1-1.6 3c1.4 3 3.3 4.9 6.4 6.4l3-1.6 3.1 3.1-2.2 2.8c-6.2.8-12.6-5.6-13.4-11.8z"/></svg>',
    video: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6.5" width="12" height="11" rx="2.5"/><path d="M15.5 10.5l5-2.8v8.6l-5-2.8z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>',
    face: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M8.6 14.2c.9 1.2 2 1.8 3.4 1.8s2.5-.6 3.4-1.8"/><circle cx="9.3" cy="10" r=".95"/><circle cx="14.7" cy="10" r=".95"/></svg>',
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 8.5h12l-3-3M19.5 15.5h-12l3 3"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5h9.5A1.5 1.5 0 0 1 20 7v10a1.5 1.5 0 0 1-1.5 1.5H9L3.5 12z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>',
    hang: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 3.8l3.1 3.1-1.6 3c1.4 3 3.3 4.9 6.4 6.4l3-1.6 3.1 3.1-2.2 2.8c-6.2.8-12.6-5.6-13.4-11.8z" transform="rotate(135 12 12)"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.3 2"/></svg>',
    person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.3" r="3.7"/><path d="M5.2 19.5c.8-3.5 3.4-5.5 6.8-5.5s6 2 6.8 5.5"/></svg>',
    keypad: '<svg class="ic-fill" viewBox="0 0 24 24" aria-hidden="true"><g><circle cx="8" cy="5.6" r="1.5"/><circle cx="12" cy="5.6" r="1.5"/><circle cx="16" cy="5.6" r="1.5"/><circle cx="8" cy="10.4" r="1.5"/><circle cx="12" cy="10.4" r="1.5"/><circle cx="16" cy="10.4" r="1.5"/><circle cx="8" cy="15.2" r="1.5"/><circle cx="12" cy="15.2" r="1.5"/><circle cx="16" cy="15.2" r="1.5"/><circle cx="12" cy="20" r="1.5"/></g></svg>',
    in: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 7.5l-9 9"/><path d="M7.5 9.6v6.9h6.9"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 16.5l9-9"/><path d="M9.6 7.5h6.9v6.9"/></svg>',
    sms: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h15v10h-8l-4 3v-3h-3z"/></svg>',
    cdown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5 12 15l6-5.5"/></svg>'
  };

  /* ---------------- 通话面板 ---------------- */
  let lastTab = 'recent';
  let contactView = 'list';
  let dialCache = '';
  /* 「最近通话」编辑态：只让记录可删，不影响回拨 / 看消息 */
  let editing = false;

  function buildCalls(el) {
    /* 改名后要重新取一次，所以用 let */
    let c = contact();
    el.innerHTML =
      '<div class="calls-app">' +
        '<div class="calls-pane" id="calls-pane"></div>' +
        '<nav class="calls-tabbar" id="calls-tabbar" aria-label="通话">' +
          '<button type="button" class="calls-tab" data-ctab="recent">' + IC.clock + '<span>最近通话</span></button>' +
          '<button type="button" class="calls-tab" data-ctab="contacts">' + IC.person + '<span>通讯录</span></button>' +
          '<button type="button" class="calls-tab" data-ctab="dial">' + IC.keypad + '<span>拨号键盘</span></button>' +
        '</nav>' +
      '</div>';

    const pane = $('#calls-pane', el);
    const tabbar = $('#calls-tabbar', el);
    let dial = dialCache;
    let contactAvaWho = null;

    function drawRecent() {
      const list = (H.S.calls || []).slice().sort(function (a, b) {
        return (b.at || 0) - (a.at || 0);
      });
      if (!list.length) editing = false;
      let html = '<div class="calls-head"><h1 class="calls-title">最近通话</h1>' +
        (list.length
          ? '<button class="calls-edit" type="button" data-cedit>' + (editing ? '完成' : '编辑') + '</button>'
          : '') +
        '</div>';
      if (!list.length) {
        html += '<div class="calls-empty">' +
            '<span class="calls-empty-ic">' + IC.phone + '</span>' +
            '<b>没有最近通话</b>' +
            '<span>拨给' + esc(c.name) + '之后，记录会留在这里。</span>' +
            '<button class="calls-empty-btn" type="button" data-goto="dial">去拨号</button>' +
          '</div>';
      } else {
        html += '<div class="calls-group">';
        list.forEach(function (x) {
          const isC = sameName(x.name, c.name);
          const typ = x.type === 'in' ? 'in' : x.type === 'miss' ? 'miss' : 'out';
          const txt = typ === 'out' ? '已拨' : typ === 'in' ? '已接' : '未接来电';
          const ico = typ === 'out' ? IC.out : IC.in;
          const hasLog = Array.isArray(x.transcript) && x.transcript.length > 0;
          html += '<div class="rcell-wrap">' +
            '<button class="rcell' + (typ === 'miss' ? ' miss' : '') + (isC ? '' : ' ghost') +
                '" type="button" data-call="' + esc(x.name) + '" data-mode="' + esc(x.mode || 'voice') + '">' +
              '<span class="rcell-main">' +
                '<b>' + esc(x.name) + '</b>' +
                '<small><i class="rcell-ico ' + typ + '">' + ico + '</i>' + txt +
                  (x.sec ? ' · ' + durText(x.sec) : '') +
                  (x.mode === 'video' ? ' · 视频' : '') +
                  (hasLog ? ' · ' + x.transcript.length + ' 条消息' : '') + '</small>' +
              '</span>' +
              '<span class="rcell-time">' + esc(dayStamp(x.at)) + '</span>' +
            '</button>' +
            (editing
              ? '<button class="rcell-del" type="button" data-cdel="' + esc(x.id || ('at-' + x.at)) + '" aria-label="删除这条通话记录">删除</button>'
              : '<button class="rcell-log" type="button" data-log="' + esc(x.id) + '" aria-label="查看通话消息" title="查看通话消息">' + IC.sms + '</button>') +
          '</div>';
        });
        html += '</div>';
        html += editing
          ? '<div class="calls-edit-foot"><button type="button" data-cclear>清空全部记录</button></div>'
          : '<p class="calls-foot">轻点记录回拨 · 右侧按钮查看这通电话里的消息</p>';
      }
      pane.innerHTML = '<div class="calls-scroll">' + html + '</div>';
    }

    function drawContacts() {
      const av = myAvatar();
      const pav = peerAvatar();
      /* 通讯录列表：我的名片 + 联系人；点联系人再进详情 */
      if (contactView !== 'detail') {
        pane.innerHTML =
          '<div class="calls-scroll contact-scroll">' +
            '<div class="contact-sec">我的名片</div>' +
            /* 这里直接改通讯录（短信）场景自己的昵称，会收进这一栏的昵称库 */
            '<div class="contact-me">' +
              '<span class="contact-me-ava"' + (av ? ' style="background-image:url(\'' + esc(av) + '\')"' : '') + ' data-contact-ava="me" role="button" tabindex="0" title="点击更换头像" aria-label="更换我的头像">' +
                (av ? '' : personIcon()) + '</span>' +
              '<div class="contact-me-main">' +
                '<span class="contact-me-k">我 · 本机</span>' +
                '<input class="contact-me-input" id="contact-me-name" type="search" maxlength="16" value="' + esc(myName()) + '" placeholder="用户" aria-label="我的昵称" enterkeyhint="done">' +
                '<small class="contact-me-hint">点左侧头像可更换 · 通讯录（短信）这一套里我的名字</small>' +
              '</div>' +
            '</div>' +
            '<div class="contact-sec">联系人</div>' +
            '<div class="contact-list">' +
              '<button class="contact-row" type="button" data-open-contact>' +
                '<span class="contact-row-ava"' + (pav ? ' style="background-image:url(\'' + esc(pav) + '\')"' : '') + '>' + (pav ? '' : personIcon()) + '</span>' +
                '<span class="contact-row-main">' +
                  '<b class="contact-row-name">' + esc(c.name) + '</b>' +
                  '<small class="contact-row-sub">手机 ' + esc(c.number) + '</small>' +
                '</span>' +
                '<span class="contact-row-chev" aria-hidden="true">›</span>' +
              '</button>' +
            '</div>' +
            '<p class="calls-foot">点联系人查看名片、发短信或呼叫；进入后点头像可以换通讯录头像。</p>' +
          '</div>' +
          '<input type="file" accept="image/*" id="contact-ava-file" class="x-file-off" tabindex="-1" aria-hidden="true">';
        return;
      }
      pane.innerHTML =
        '<div class="calls-scroll contact-scroll">' +
          '<button class="contact-back" type="button" data-contact-back>‹ 通讯录</button>' +
          '<div class="contact-card">' +
            '<span class="contact-ava"' + (pav ? ' style="background-image:url(\'' + esc(pav) + '\')"' : '') + ' data-contact-ava="peer" role="button" tabindex="0" title="点击更换头像" aria-label="更换联系人头像">' + (pav ? '' : personIcon()) + '</span>' +
            '<h2 class="contact-name">' + esc(c.name) + '</h2>' +
            '<div class="contact-quick">' +
              '<button class="qbtn sms" type="button" data-qact="sms">' + IC.sms + '<span>短信</span></button>' +
              '<button class="qbtn voice" type="button" data-qact="voice">' + IC.phone + '<span>呼叫</span></button>' +
              '<button class="qbtn video" type="button" data-qact="video">' + IC.video + '<span>视频</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="contact-group">' +
            '<label class="contact-line contact-name-field">' +
              '<span>通讯录昵称</span>' +
              '<input class="contact-line-input" id="contact-sms-name" type="search" maxlength="16" value="' + esc(smsNameRaw()) + '" placeholder="联系人" aria-label="通讯录昵称" enterkeyhint="done">' +
            '</label>' +
            '<div class="contact-line"><span>手机</span><b>' + esc(c.number) + '</b></div>' +
          '</div>' +
          '<p class="calls-foot">点头像可以更换「通讯录（短信）」这一套的头像；通讯录昵称只改这一套里的称呼，留空恢复为「联系人」；动态私信请到设置「形象 → 动态及私信」里改。</p>' +
          '<p class="calls-foot">通话里不能打字；按住说话或切到点按发送，' + esc(c.name) + '会用主字卡回你。</p>' +
          '<input type="file" accept="image/*" id="contact-ava-file" class="x-file-off" tabindex="-1" aria-hidden="true">' +
        '</div>';
    }

    const KEYS = [
      ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
      ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
      ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
      ['*', ''], ['0', '+'], ['#', '']
    ];

    function drawDial() {
      const match = dial && dial === c.digits;
      pane.innerHTML =
        '<div class="dial">' +
          '<div class="dial-top">' +
            '<div class="dial-num' + (dial ? '' : ' empty') + '">' + (dial ? esc(prettyDial(dial)) : '输入号码') + '</div>' +
            '<button class="dial-del" type="button" data-key="del" aria-label="删除一位"' + (dial ? '' : ' disabled') + '>' + IC.back + '</button>' +
          '</div>' +
          '<div class="dial-sub">' +
            (match
              ? '<span>呼叫 · ' + esc(c.name) + '</span>'
              : (dial ? '<span>仅可拨打 ' + esc(c.number) + '</span>' : '') +
                '<button class="dial-fill" type="button" data-fill-contact>填入 ' + esc(c.number) + '</button>') +
          '</div>' +
          '<div class="dial-grid">' + KEYS.map(function (k) {
            return '<button class="dial-key" type="button" data-key="' + k[0] + '">' +
              '<b>' + k[0] + '</b>' + (k[1] ? '<span>' + k[1] + '</span>' : '') + '</button>';
          }).join('') + '</div>' +
          '<div class="dial-bottom">' +
            '<button class="dial-call" type="button" data-dial-call aria-label="呼叫联系人">' + IC.phone + '</button>' +
          '</div>' +
        '</div>';
    }

    function draw() {
      tabbar.querySelectorAll('[data-ctab]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.ctab === lastTab);
      });
      if (lastTab === 'contacts') drawContacts();
      else if (lastTab === 'dial') drawDial();
      else drawRecent();
    }

    /* 删除一条 / 清空：记录就存桌面状态里，删完立刻落盘 */
    function removeCall(id) {
      const list = H.S.calls || [];
      const key = String(id);
      const i = list.findIndex(function (x) {
        return x && (String(x.id) === key || ('at-' + x.at) === key);
      });
      if (i < 0) return false;
      list.splice(i, 1);
      H.save();
      if (!list.length) editing = false;
      drawRecent();
      H.toast('已删除这条通话记录');
      return true;
    }
    function clearCalls() {
      const list = H.S.calls || [];
      if (!list.length) return;
      H.confirm('清空通话记录', '删除全部 ' + list.length + ' 条通话记录？删除后不能恢复。', '清空').then(function (ok) {
        if (!ok) return;
        list.length = 0;
        editing = false;
        H.save();
        drawRecent();
        H.toast('已清空通话记录');
      });
    }

    function tryCall(name, mode) {
      if (!sameName(name, c.name)) {
        H.toast('只能呼叫联系人「' + c.name + '」');
        return;
      }
      startCall(mode);
    }

    tabbar.addEventListener('click', function (e) {
      const b = e.target.closest('[data-ctab]');
      if (!b) return;
      if (b.dataset.ctab === 'contacts') contactView = 'list';
      if (b.dataset.ctab !== 'recent') editing = false;
      lastTab = b.dataset.ctab;
      draw();
    });

    pane.addEventListener('click', function (e) {
      if (e.target.closest('[data-cedit]')) {
        editing = !editing;
        drawRecent();
        return;
      }
      const delBtn = e.target.closest('[data-cdel]');
      if (delBtn) {
        removeCall(delBtn.dataset.cdel);
        return;
      }
      if (e.target.closest('[data-cclear]')) {
        clearCalls();
        return;
      }
      const openContact = e.target.closest('[data-open-contact]');
      if (openContact) {
        contactView = 'detail';
        drawContacts();
        return;
      }
      const avaBtn = e.target.closest('[data-contact-ava]');
      if (avaBtn) {
        contactAvaWho = avaBtn.dataset.contactAva === 'me' ? 'me' : 'peer';
        const inp = pane.querySelector('#contact-ava-file');
        if (inp) { inp.value = ''; inp.click(); }
        return;
      }
      const contactBack = e.target.closest('[data-contact-back]');
      if (contactBack) {
        contactView = 'list';
        drawContacts();
        return;
      }
      const logBtn = e.target.closest('[data-log]');
      if (logBtn) {
        const rec = (H.S.calls || []).find(function (x) { return x && x.id === logBtn.dataset.log; });
        if (rec) openCallLog(rec, false);
        return;
      }
      const go = e.target.closest('[data-goto]');
      if (go) {
        lastTab = go.dataset.goto;
        draw();
        return;
      }
      const q = e.target.closest('[data-qact]');
      if (q) {
        const act = q.dataset.qact;
        if (act === 'sms') H.openApp('sms');
        else tryCall(c.name, act);
        return;
      }
      const call = e.target.closest('[data-call]');
      if (call) {
        tryCall(call.dataset.call, call.dataset.mode || 'voice');
        return;
      }
      const key = e.target.closest('[data-key]');
      if (key) {
        const v = key.dataset.key;
        if (v === 'del') dial = dial.slice(0, -1);
        else if (dial.length < MAX_DIAL) {
          dial += v;
          try { if (window.Y && window.Y.util) window.Y.util.dialTone(v); } catch (err) {}
        }
        dialCache = dial;
        drawDial();
        return;
      }
      if (e.target.closest('[data-dial-call]')) {
        if (!dial) { H.toast('先输入号码'); return; }
        if (dial !== c.digits) { H.toast('这个号码不在通讯录里，只能拨给联系人。'); return; }
        dial = ''; dialCache = '';
        drawDial();
        startCall('voice');
        return;
      }
      if (e.target.closest('[data-fill-contact]')) {
        dial = c.digits; dialCache = dial;
        drawDial();
      }
    });

    /* 通讯录里直接改我的昵称：写「通讯录（短信）」这一套（会收进这一栏的昵称库） */
    function saveMyName(input) {
      if (!input) return;
      const v = String(input.value || '').trim().slice(0, 16) || '用户';
      const ok = !!(H.identity && H.identity.setName && H.identity.setName('sms', 'me', v));
      if (!ok) {
        H.toast('本地存储满了，昵称这次没保存上');
        drawContacts();
        return;
      }
      H.toast('我的昵称已设为「' + v + '」');
      drawContacts();
    }
    /* 联系人的通讯录昵称：写「通讯录（短信）」这一套；留空恢复默认「联系人」 */
    function saveContactName(input) {
      if (!input) return;
      const v = String(input.value || '').trim().slice(0, 16);
      const ok = !!(H.identity && H.identity.setName && H.identity.setName('sms', 'peer', v));
      if (!ok) {
        H.toast('本地存储满了，昵称这次没保存上');
        drawContacts();
        return;
      }
      c = contact();
      H.toast(v ? '通讯录昵称已改为「' + v + '」' : '通讯录昵称已恢复为「联系人」');
      drawContacts();
    }
    pane.addEventListener('change', function (e) {
      const target = e.target && e.target.closest ? e.target : null;
      if (!target) return;
      if (target.id === 'contact-me-name') { saveMyName(target); return; }
      if (target.id === 'contact-sms-name') { saveContactName(target); return; }
      if (target.id === 'contact-ava-file') {
        const f = target.files && target.files[0];
        target.value = '';
        const who = contactAvaWho;
        contactAvaWho = null;
        if (!f || !who) return;
        if (H.identity && H.identity.uploadFile) {
          H.identity.uploadFile('sms', who, f, function () {
            c = contact();
            if (lastTab === 'contacts') drawContacts();
          });
        }
        return;
      }
    });
    pane.addEventListener('keydown', function (e) {
      if (!e.target) return;
      if ((e.target.id === 'contact-me-name' || e.target.id === 'contact-sms-name') && e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-contact-ava]')) {
        e.preventDefault();
        e.target.click();
      }
    });

    draw();
  }

  /* ---------------- 通话浮层 ---------------- */
  const layer = $('#call');
  let call = null;
  let callMin = false, callPill = null;
  let callTimer = null, speechTimer = null, speakOff = null;
  let recordTimer = null, recordTick = null, startTimer = null;

  /* ---------------- 按住说话：真实录音 ----------------
     和聊天里的语音输入同一套思路：按住时用 MediaRecorder 录麦克风，
     松开存进 IndexedDB（mref），点气泡回放原声；点按发送仍走模拟声，
     没有麦克风 / 权限被拒绝时按住也自动退回模拟声。 */
  const MAX_TALK_MS = 8000;
  const callMic = { stream: null, denied: false, pending: null };

  function blobToDataURL(blob) {
    return new Promise(function (resolve) {
      if (!blob) return resolve('');
      const r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { resolve(''); };
      r.readAsDataURL(blob);
    });
  }
  function pickCallAudioMime() {
    if (typeof window.MediaRecorder === 'undefined' || !window.MediaRecorder.isTypeSupported) return '';
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    for (let i = 0; i < list.length; i++) {
      try { if (window.MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return '';
  }
  function ensureCallMic() {
    if (callMic.stream) return Promise.resolve(true);
    if (callMic.pending) return callMic.pending;
    if (callMic.denied) return Promise.resolve(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      callMic.denied = true;
      return Promise.resolve(false);
    }
    const pending = navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (callMic.pending !== pending) {
        try { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
        return false;
      }
      callMic.pending = null;
      if (!call || !call.recording) {
        try { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
        return false;
      }
      callMic.stream = stream;
      return true;
    }).catch(function () {
      if (callMic.pending === pending) {
        callMic.denied = true;
        callMic.pending = null;
      }
      return false;
    });
    callMic.pending = pending;
    return pending;
  }
  function releaseCallMic() {
    if (callMic.stream) {
      try { callMic.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    }
    callMic.stream = null;
    callMic.pending = null;
  }
  function storeCallAudio(dataUrl) {
    const st = window.Y && window.Y.store;
    if (!st || !st.media || !st.media.put) return Promise.resolve('');
    try {
      if (st.media.ready) return st.media.ready.then(function () {
        const name = 'call-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
        /* 强制进 IndexedDB：短录音也绝不能把 base64 写进 localStorage 的通话记录里；
           写不进去就放弃原声，退回模拟声，保证存档不爆配额。 */
        return st.media.put(name, dataUrl, true).then(function (ref) {
          return /^mref:/.test(ref || '') ? ref : '';
        });
      }).catch(function () { return ''; });
    } catch (e) {}
    return Promise.resolve('');
  }
  function callAudioSrc(ref) {
    if (!ref) return Promise.resolve('');
    if (!/^mref:/.test(ref)) return Promise.resolve(ref);
    const st = window.Y && window.Y.store;
    if (!st || !st.media) return Promise.resolve('');
    try {
      const direct = st.media.src(ref);
      if (direct) return Promise.resolve(direct);
      if (st.media.getRaw && st.media.nameFrom) {
        return st.media.getRaw(st.media.nameFrom(ref)).then(function (v) { return v || ''; }, function () { return ''; });
      }
    } catch (e) {}
    return Promise.resolve('');
  }

  function clockText(start) {
    const s = Math.max(0, Math.floor((Date.now() - start) / 1000));
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }

  function cbtn(act, label, inner) {
    return '<button class="cbtn" type="button" data-cact="' + act + '">' +
      '<span class="cbtn-ic">' + inner + '</span><span class="cbtn-lb">' + label + '</span></button>';
  }

  function callHtml(c) {
    const at = exprOf(call.taExpr);
    const me = exprOf(call.myExpr);
    const exprItems = EXPR.map(function (x) {
      return '<button class="expr-item' + (x.id === call.myExpr ? ' on' : '') + '" type="button" data-expr="' + x.id + '">' +
        '<b>' + x.emoji + '</b><span>' + x.label + '</span></button>';
    }).join('');
    return '<div class="call-screen" id="call-screen" data-mode="' + call.mode + '" data-speaking="false" data-msgs="false">' +
      '<button class="call-min" type="button" data-cact="min" aria-label="收起通话" title="收起通话">' + IC.cdown + '</button>' +
      '<div class="call-stage">' +
        '<div class="remote-wrap">' +
          '<div class="remote-ava">' +
            '<i class="speak-ring"></i><i class="speak-ring r2"></i>' +
            '<span class="remote-emoji" id="remote-face">' + at.emoji + '</span>' +
          '</div>' +
          '<div class="call-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
          '<div class="call-info">' +
            '<b class="call-name" id="call-name">' + esc(c.name) + '</b>' +
            '<span class="call-status" id="call-status">正在呼叫…</span>' +
            '<time class="call-time" id="call-time">00:00</time>' +
          '</div>' +
        '</div>' +
        '<div class="call-self" id="call-self" data-cam="on">' +
          '<span class="self-emoji" id="self-emoji">' + me.emoji + '</span>' +
          '<b>我</b>' +
        '</div>' +
      '</div>' +
      '<div class="call-live" id="call-live">' +
        '<div class="call-live-list" id="call-live-list" role="log" aria-live="polite" aria-label="通话消息"></div>' +
        '<button class="call-live-more" id="call-live-more" type="button" hidden>↓ 回到最新</button>' +
      '</div>' +
      '<div class="call-pad">' +
        '<div class="call-mini-row">' +
          cbtn('mute', '静音', IC.mic) +
          cbtn('media', call.mode === 'video' ? '摄像头' : '免提', call.mode === 'video' ? IC.video : IC.speaker) +
          cbtn('expr', '表情', IC.face) +
          cbtn('switch', call.mode === 'video' ? '语音' : '视频', IC.swap) +
        '</div>' +
        '<div class="call-talk-col">' +
          '<div class="talk-mode" role="group" aria-label="说话方式">' +
            '<button type="button" data-talkmode="hold">按住说话</button>' +
            '<button type="button" data-talkmode="tap">点按发送</button>' +
          '</div>' +
          '<button class="talk-btn" id="call-talk" type="button">按住说话</button>' +
        '</div>' +
        '<div class="call-hang-row"><button class="hang" type="button" data-cact="hang" aria-label="挂断">' + IC.hang + '</button></div>' +
      '</div>' +
      '<div class="call-expr" id="call-expr" hidden>' +
        '<h4>换成我的表情</h4>' +
        '<div class="expr-grid">' + exprItems + '</div>' +
      '</div>' +
    '</div>';
  }

  function setBtn(act, on, label) {
    const b = layer.querySelector('#call-screen [data-cact="' + act + '"]');
    if (!b) return;
    b.classList.toggle('on', !!on);
    const lb = b.querySelector('.cbtn-lb');
    if (lb) lb.textContent = label;
  }

  function sync() {
    if (!call) return;
    const scr = $('#call-screen');
    if (!scr) return;
    scr.dataset.mode = call.mode;

    const st = $('#call-status');
    if (st) st.textContent = call.connected ? '通话中' : '正在呼叫…';
    const tm = $('#call-time');
    if (tm) tm.textContent = call.connected ? clockText(call.start) : '00:00';

    const te = exprOf(call.taExpr);
    const face = $('#remote-face');
    if (face) face.textContent = te.emoji;

    const se = $('#self-emoji');
    if (se) se.textContent = exprOf(call.myExpr).emoji;
    const self = $('#call-self');
    if (self) self.dataset.cam = call.cam ? 'on' : 'off';

    setBtn('mute', call.muted, call.muted ? '已静音' : '静音');
    if (call.mode === 'video') {
      setBtn('media', !call.cam, call.cam ? '摄像头' : '已关闭');
    } else {
      setBtn('media', call.speaker, call.speaker ? '免提开' : '免提');
    }
    const mediaIc = layer.querySelector('#call-screen [data-cact="media"] .cbtn-ic');
    if (mediaIc) mediaIc.innerHTML = call.mode === 'video' ? IC.video : IC.speaker;

    const sw = layer.querySelector('#call-screen [data-cact="switch"] .cbtn-lb');
    if (sw) sw.textContent = call.mode === 'video' ? '语音' : '视频';

    if (callPill) {
      const pt = callPill.querySelector('[data-cpill-time]');
      if (pt) pt.textContent = call.connected ? clockText(call.start) : '00:00';
      const pe = callPill.querySelector('.cp-tx em');
      if (pe) pe.textContent = call.connected ? '通话中' : '正在呼叫…';
    }

    layer.querySelectorAll('#call-screen [data-talkmode]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.talkmode === (call.talkMode || 'hold'));
    });

    const talk = $('#call-talk');
    if (talk) {
      if (call.recording) {
        talk.textContent = (call.talkMode === 'tap' ? '点击 发送 ' : '松开 发送 ') + '0:' + pad(Math.floor((Date.now() - call.recAt) / 1000));
      } else {
        talk.textContent = call.talkMode === 'tap' ? '点击说话' : '按住说话';
      }
    }
  }

  function startCall(mode) {
    if (call) return;
    stopVoice();
    releaseCallMic();
    callMic.denied = false;   // 新一通电话重新给麦克风一次机会（用户可能刚在系统里放行）
    callMin = false;
    removeCallPill();
    const c = contact();
    call = {
      mode: mode === 'video' ? 'video' : 'voice',
      c: c,
      connected: false,
      start: 0,
      muted: false,
      speaker: false,
      cam: true,
      myExpr: 'calm',
      taExpr: randomExpr().id,
      recording: false,
      recAt: 0,
      rec: null,
      talkMode: 'hold',
      transcript: [],
      pool: callPool(),
      bag: [],
      line: ''
    };
    layer.innerHTML = callHtml(c);
    layer.hidden = false;
    document.body.classList.add('in-call');
    sync();
    if (window.YanioSystem && window.YanioSystem.ringStart) {
      try { window.YanioSystem.ringStart(call.mode === 'video'); } catch (e) {}
    }
    startTimer = setTimeout(connect, 1500);
  }

  function connect() {
    if (!call || call.connected) return;
    call.connected = true;
    call.start = Date.now();
    if (window.YanioSystem && window.YanioSystem.ringStop) {
      try { window.YanioSystem.ringStop(); } catch (e) {}
    }
    sync();
    clearInterval(callTimer);
    callTimer = setInterval(function () {
      if (!call || !call.connected) return;
      const tm = $('#call-time');
      if (tm) tm.textContent = clockText(call.start);
      if (callPill) sync();
    }, 500);
    scheduleAuto(1200);
  }

  /* ---------------- 收起成小条 / 展开回来 ----------------
     通话浮层盖住整个桌面时以前只能挂断才能回去；顶部补一个收起键，
     收起后桌面顶部留一枚通话小条：可以继续通话、回到通话或直接挂断。 */
  function removeCallPill() {
    if (callPill && callPill.parentNode) callPill.parentNode.removeChild(callPill);
    callPill = null;
  }
  function showCallPill() {
    if (!call || callPill) return;
    const home = document.getElementById('home') || document.body;
    const el = document.createElement('div');
    el.className = 'call-pill';
    el.innerHTML =
      '<button class="cp-main" type="button" data-cpill-open aria-label="回到通话">' +
        '<span class="cp-dot" aria-hidden="true"></span>' +
        '<span class="cp-tx"><b>' + esc(call.c.name) + '</b>' +
          '<em>' + (call.connected ? '通话中' : '正在呼叫…') + '</em></span>' +
        '<time data-cpill-time>' + (call.connected ? clockText(call.start) : '00:00') + '</time>' +
      '</button>' +
      '<button class="cp-hang" type="button" data-cpill-hang aria-label="挂断">' + IC.hang + '</button>';
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-cpill-hang]')) { endCall(); return; }
      if (e.target.closest('[data-cpill-open]')) restoreCall();
    });
    home.appendChild(el);
    callPill = el;
  }
  function minimizeCall() {
    if (!call) return;
    if (call.recording) stopTalk();
    else releaseCallMic();
    const sheet = layer.querySelector('#call-expr');
    if (sheet) sheet.hidden = true;
    callMin = true;
    layer.hidden = true;
    document.body.classList.remove('in-call');
    showCallPill();
  }
  function restoreCall() {
    if (!call) return;
    callMin = false;
    removeCallPill();
    layer.hidden = false;
    document.body.classList.add('in-call');
    sync();
  }

  function scheduleAuto(delay) {
    clearTimeout(speechTimer);
    speechTimer = setTimeout(autoSpeak, delay == null ? 9000 : delay);
  }

  function autoSpeak() {
    if (!call || !call.connected) return;
    say();
    scheduleAuto(9000 + Math.random() * 7000);
  }

  function nextLine() {
    if (!call) return '';
    if (!call.bag.length) {
      call.bag = call.pool.slice();
      for (let i = call.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = call.bag[i]; call.bag[i] = call.bag[j]; call.bag[j] = t;
      }
      if (call.bag.length > 1 && call.bag[call.bag.length - 1] === call.line) {
        call.bag.unshift(call.bag.pop());
      }
    }
    call.line = call.bag.pop() || call.pool[0] || '嗯。';
    return call.line;
  }

  /* ---------------- 通话中的消息：可上下滑动回看 ---------------- */
  function liveBox() { return $('#call-live-list'); }

  function liveAtBottom(box) {
    return box.scrollHeight - box.scrollTop - box.clientHeight < 26;
  }

  function syncLiveMore() {
    const btn = $('#call-live-more');
    const box = liveBox();
    if (!btn || !box) return;
    btn.hidden = !(box.children.length > 1 && !liveAtBottom(box));
  }

  function liveToBottom() {
    const box = liveBox();
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    syncLiveMore();
  }

  function pushLive(from, data) {
    const box = liveBox();
    if (!box) return;
    const stick = liveAtBottom(box);
    const row = document.createElement('div');
    row.className = 'cl-row ' + (from === 'me' ? 'me' : 'ta');
    const b = document.createElement(from === 'me' ? 'button' : 'div');
    if (from === 'me') {
      const secs = Math.max(1, Math.round(Number(data && data.dur) || 1));
      b.type = 'button';
      b.className = 'cl-bubble voice';
      b.dataset.voice = String(secs);
      if (data && data.audio) b.dataset.audio = data.audio;
      b.setAttribute('aria-label', '播放语音 0:' + pad(secs));
      b.innerHTML = '<span class="cl-vico">▶</span><b>语音</b><em>0:' + pad(secs) + '</em>';
    } else {
      b.className = 'cl-bubble';
      b.textContent = (data && data.text) || '';
    }
    row.appendChild(b);
    box.appendChild(row);
    while (box.children.length > 80) box.removeChild(box.firstChild);
    const scr = $('#call-screen');
    if (scr) scr.dataset.msgs = box.children.length ? 'true' : 'false';
    /* 看历史时不硬拽回底部，只提示有新消息 */
    if (stick) box.scrollTop = box.scrollHeight;
    syncLiveMore();
  }

  function say(line) {
    if (!call || !call.connected) return;
    line = line || nextLine();
    call.taExpr = exprForLine(line);
    call.transcript.push({ from: 'ta', text: line, at: Date.now() });
    if (call.transcript.length > 80) call.transcript.shift();
    sync();
    pushLive('ta', { text: line });

    const scr = $('#call-screen');
    if (scr) scr.dataset.speaking = 'true';

    clearTimeout(speakOff);
    const ms = Math.min(4200, 1400 + String(line).length * 70);
    speakOff = setTimeout(function () {
      const s = $('#call-screen');
      if (s) s.dataset.speaking = 'false';
    }, ms);
  }

  function startTalk(e) {
    if (!call || !call.connected) return;
    if (call.muted) { H.toast('已静音，先取消静音'); return; }
    if (call.recording) return;
    if (e && e.cancelable) e.preventDefault();
    call.recording = true;
    call.recAt = Date.now();
    const recState = { at: call.recAt, chunks: [], recorder: null, real: false };
    call.rec = recState;
    const talk = $('#call-talk');
    if (talk) talk.classList.add('rec');
    sync();
    clearTimeout(recordTimer);
    recordTimer = setTimeout(stopTalk, MAX_TALK_MS);
    clearInterval(recordTick);
    recordTick = setInterval(function () {
      if (!call || !call.recording) return;
      const sec = Math.floor((Date.now() - call.recAt) / 1000);
      const st = $('#call-status');
      if (st) st.textContent = (recState.real ? '正在录音… 0:' : '正在说话… 0:') + pad(Math.min(59, sec));
      const t = $('#call-talk');
      if (t) t.textContent = (call.talkMode === 'tap' ? '点击 发送 ' : '松开 发送 ') + '0:' + pad(Math.min(59, sec));
    }, 250);

    /* 点按发送保持模拟声；只有按住说话去开真实录音 */
    if (call.talkMode === 'tap') return;
    ensureCallMic().then(function (ok) {
      if (!call || call.rec !== recState || !call.recording) return;
      if (!ok || !callMic.stream || typeof window.MediaRecorder === 'undefined') return;
      try {
        const mime = pickCallAudioMime();
        const rec = mime
          ? new window.MediaRecorder(callMic.stream, { mimeType: mime })
          : new window.MediaRecorder(callMic.stream);
        rec.ondataavailable = function (ev) {
          if (ev.data && ev.data.size) recState.chunks.push(ev.data);
        };
        rec.start();
        recState.recorder = rec;
        recState.real = true;
      } catch (err) {
        recState.recorder = null;
        recState.real = false;
      }
    });
  }

  function stopTalk() {
    if (!call || !call.recording) return;
    const curCall = call;
    const recState = curCall.rec;
    const dur = (Date.now() - curCall.recAt) / 1000;
    curCall.recording = false;
    curCall.rec = null;
    clearTimeout(recordTimer);
    clearInterval(recordTick);
    recordTick = null;
    const talk = $('#call-talk');
    if (talk) talk.classList.remove('rec');
    sync();
    const rec = recState && recState.recorder && recState.recorder.state !== 'inactive'
      ? recState.recorder : null;
    if (dur < 0.3) {
      if (rec) { try { rec.onstop = null; rec.stop(); } catch (e) {} }
      releaseCallMic();
      H.toast(curCall.talkMode === 'tap' ? '点一下开始说话，再点发送' : '按住说话');
      return;
    }
    const sec = Math.max(1, Math.round(dur));
    function deliver(audioRef) {
      if (call !== curCall || !curCall.connected) return;
      /* 只把 mref 写进通话记录；旧记录 / 兜底 dataURL 不进 localStorage 状态 */
      if (audioRef && !/^mref:/.test(audioRef)) audioRef = '';
      const item = { from: 'me', dur: sec, at: Date.now() };
      if (audioRef) item.audio = audioRef;
      curCall.transcript.push(item);
      if (curCall.transcript.length > 80) curCall.transcript.shift();
      pushLive('me', { dur: sec, audio: audioRef });
      setTimeout(function () {
        if (call !== curCall || !curCall.connected) return;
        say();
        scheduleAuto(7000 + Math.random() * 5000);
      }, 600 + Math.random() * 900);
    }
    if (!rec) { releaseCallMic(); deliver(''); return; }
    const stopped = new Promise(function (resolve) {
      rec.onstop = function () {
        const blob = recState.chunks.length
          ? new Blob(recState.chunks, { type: rec.mimeType || recState.chunks[0].type || 'audio/webm' })
          : null;
        resolve(blob);
      };
      try { rec.stop(); } catch (e) { resolve(null); }
    });
    stopped.then(function (blob) {
      releaseCallMic();
      if (!blob) { deliver(''); return; }
      blobToDataURL(blob).then(function (dataUrl) {
        if (!dataUrl) { deliver(''); return; }
        storeCallAudio(dataUrl).then(deliver, function () { deliver(''); });
      });
    });
  }

  function abortTalk() {
    if (!call || !call.recording) return;
    const recState = call.rec;
    call.recording = false;
    call.rec = null;
    clearTimeout(recordTimer);
    clearInterval(recordTick);
    recordTick = null;
    if (recState && recState.recorder && recState.recorder.state !== 'inactive') {
      try { recState.recorder.onstop = null; recState.recorder.stop(); } catch (e) {}
    }
    releaseCallMic();
    const talk = $('#call-talk');
    if (talk) talk.classList.remove('rec');
  }

  function updateExprPick() {
    if (!call) return;
    layer.querySelectorAll('#call-expr [data-expr]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.expr === call.myExpr);
    });
  }

  /* ---------------- 语音气泡回放 ----------------
     真实录下来的按住说话带 audio（mref / dataURL），点一下播放原声；
     点按发送和旧记录没有音频，继续用同样长度的合成声回放。 */
  let voicePlay = null;
  function stopVoice() {
    if (!voicePlay) return;
    clearInterval(voicePlay.timer);
    if (voicePlay.real) {
      try { voicePlay.real.onended = null; voicePlay.real.onerror = null; voicePlay.real.pause(); } catch (e) {}
    }
    try { if (voicePlay.audio && voicePlay.audio.stop) voicePlay.audio.stop(); } catch (e) {}
    const el = voicePlay.el;
    if (el) {
      el.classList.remove('is-playing');
      el.style.removeProperty('--p');
      const ic = el.querySelector('.cl-vico');
      if (ic) ic.textContent = '▶';
    }
    voicePlay = null;
  }
  function playVoice(el) {
    if (!el) return;
    const secs = Math.max(0.6, Number(el.dataset.voice) || 1);
    if (voicePlay && voicePlay.el === el) { stopVoice(); return; }
    stopVoice();
    const ic = el.querySelector('.cl-vico');
    if (ic) ic.textContent = '❚❚';
    el.classList.add('is-playing');
    el.style.setProperty('--p', '0');
    const started = Date.now();
    const play = { el: el, timer: null, audio: null, real: null };
    voicePlay = play;
    play.timer = setInterval(function () {
      if (voicePlay !== play) return;
      let p;
      if (play.real && isFinite(play.real.duration) && play.real.duration > 0) {
        p = Math.min(1, (play.real.currentTime || 0) / play.real.duration);
      } else {
        p = Math.min(1, (Date.now() - started) / (secs * 1000));
      }
      el.style.setProperty('--p', String(p));
      if (p >= 1 && (!play.real || play.real.ended || play.real.paused)) stopVoice();
    }, 80);
    function useSynth() {
      if (voicePlay !== play || play.audio) return;
      play.audio = (window.Y && window.Y.util && window.Y.util.voiceNote)
        ? window.Y.util.voiceNote(secs) : null;
    }
    const ref = el.dataset.audio || '';
    if (!ref) { useSynth(); return; }
    callAudioSrc(ref).then(function (src) {
      if (voicePlay !== play) return;
      if (!src) { useSynth(); return; }
      try {
        const audio = new Audio(src);
        play.real = audio;
        audio.onended = function () { if (voicePlay === play) stopVoice(); };
        audio.onerror = function () {
          if (voicePlay !== play) return;
          try { audio.onended = null; audio.onerror = null; audio.pause(); } catch (e) {}
          play.real = null;
          useSynth();
        };
        const pr = audio.play();
        if (pr && pr.catch) pr.catch(function () {
          if (voicePlay !== play) return;
          try { audio.onended = null; audio.onerror = null; audio.pause(); } catch (e) {}
          play.real = null;
          useSynth();
        });
      } catch (e) {
        play.real = null;
        useSynth();
      }
    });
  }

  /* ---------------- 通话记录详情：打完电话能回看刚刚说了什么 ---------------- */
  function openCallLog(rec, fresh) {
    if (!rec || call) return;
    stopVoice();
    const c = contact();
    const modeText = rec.mode === 'video' ? '视频通话' : '语音通话';
    const typ = rec.type === 'in' ? '已接' : rec.type === 'miss' ? '未接来电' : '已拨';
    const list = Array.isArray(rec.transcript) ? rec.transcript : [];
    let rows = '';
    if (!list.length) {
      rows = '<p class="cl-empty">这次通话没有留下语音消息。</p>';
    } else {
      list.forEach(function (x) {
        const time = hms(x.at);
        if (x.from === 'me') {
          const secs = Math.max(1, Math.round(Number(x.dur) || 1));
          rows += '<div class="cl-row me">' +
              '<button type="button" class="cl-bubble voice" data-voice="' + secs + '"' +
                (x.audio ? ' data-audio="' + esc(x.audio) + '"' : '') +
                ' aria-label="播放语音 0:' + pad(secs) + '">' +
                '<span class="cl-vico">▶</span><b>语音</b><em>0:' + pad(secs) + '</em></button>' +
              '<time>' + esc(time) + '</time>' +
            '</div>';
        } else {
          rows += '<div class="cl-row ta">' +
              '<div class="cl-bubble">' + esc(x.text || '') + '</div>' +
              '<time>' + esc(time) + '</time>' +
            '</div>';
        }
      });
    }
    layer.innerHTML =
      '<div class="call-log">' +
        '<div class="call-log-head">' +
          '<button type="button" class="cl-close" data-log-close aria-label="关闭通话记录">×</button>' +
          '<b>' + (fresh ? '通话结束' : '通话记录') + '</b>' +
          '<span>' + esc(modeText) + ' · ' + esc(durText(rec.sec || 0)) + '</span>' +
        '</div>' +
        '<div class="call-log-card">' +
          '<div class="cl-person">' +
            '<span class="cl-ava">' + personIcon() + '</span>' +
            '<div class="cl-who"><b>' + esc(rec.name) + '</b>' +
              '<span>' + esc(typ) + ' · ' + esc(whenText(rec.at)) + '</span></div>' +
            '<button type="button" class="cl-redial" data-log-call="' + esc(rec.name) + '" data-mode="' + esc(rec.mode || 'voice') + '">' + IC.phone + '回拨</button>' +
          '</div>' +
          '<div class="cl-list">' + rows + '</div>' +
        '</div>' +
      '</div>';
    layer.hidden = false;
    document.body.classList.add('in-call');
    const close = layer.querySelector('[data-log-close]');
    if (close) close.focus();
  }

  function closeCallLog() {
    if (call) return;
    stopVoice();
    layer.innerHTML = '';
    layer.hidden = true;
    document.body.classList.remove('in-call');
  }

  function endCall() {
    if (!call) return;
    const connected = !!call.connected;
    const sec = call.start ? Math.max(0, Math.floor((Date.now() - call.start) / 1000)) : 0;
    const name = call.c.name;
    const mode = call.mode;
    const transcript = call.transcript.slice();
    const at = Date.now();
    clearInterval(callTimer); callTimer = null;
    clearTimeout(speechTimer); speechTimer = null;
    clearTimeout(speakOff); speakOff = null;
    clearTimeout(recordTimer); recordTimer = null;
    clearInterval(recordTick); recordTick = null;
    clearTimeout(startTimer); startTimer = null;
    abortTalk();
    releaseCallMic();
    stopVoice();
    if (window.YanioSystem && window.YanioSystem.ringStop) {
      try { window.YanioSystem.ringStop(); } catch (e) {}
    }
    call = null;
    callMin = false;
    removeCallPill();
    layer.innerHTML = '';
    layer.hidden = true;
    document.body.classList.remove('in-call');
    lastTab = 'recent';
    /* 还没接通就挂掉的（点错号码、按 Esc 退出）不算一通电话，
       不往最近通话里留「已拨 0:00」这种假记录 */
    const rec = { id: uid('k'), name: name, type: 'out', at: at, sec: sec, mode: mode, transcript: transcript };
    if (connected || transcript.length) {
      H.S.calls.unshift(rec);
      H.save();
      H.toast(sec ? '通话结束 · ' + durText(sec) : '通话结束');
    } else {
      H.toast('已取消通话');
      if (H.current === 'calls' && H.panelBody) buildCalls(H.panelBody);
      return;
    }
    if (H.current === 'calls' && H.panelBody) buildCalls(H.panelBody);
    /* 刚打完的这一通：直接把通话里的消息摊开给用户看 */
    if (transcript.length) {
      setTimeout(function () {
        if (!call && layer.hidden) openCallLog(rec, true);
      }, 320);
    }
  }

  layer.addEventListener('click', function (e) {
    const vb = e.target.closest('[data-voice]');
    if (vb) {
      playVoice(vb);
      return;
    }
    if (e.target.closest('#call-live-more')) {
      liveToBottom();
      return;
    }
    if (e.target.closest('[data-log-close]')) {
      closeCallLog();
      return;
    }
    const redial = e.target.closest('[data-log-call]');
    if (redial) {
      const mode = redial.dataset.mode || 'voice';
      closeCallLog();
      startCall(mode);
      return;
    }
    const tm = e.target.closest('[data-talkmode]');
    if (tm && call) {
      if (call.recording) stopTalk();
      call.talkMode = tm.dataset.talkmode === 'tap' ? 'tap' : 'hold';
      if (call.talkMode === 'tap') releaseCallMic();
      sync();
      return;
    }
    if (e.target.closest('#call-talk') && call && call.talkMode === 'tap') {
      if (call.recording) stopTalk();
      else startTalk();
      return;
    }

    const sheet = layer.querySelector('#call-expr');
    if (sheet && !sheet.hidden && !e.target.closest('#call-expr') && !e.target.closest('[data-cact="expr"]')) {
      sheet.hidden = true;
    }
    const b = e.target.closest('[data-cact]');
    if (b) {
      const act = b.dataset.cact;
      if (act === 'min') { minimizeCall(); return; }
      if (act === 'hang') { endCall(); return; }
      if (!call) return;
      if (act === 'mute') { call.muted = !call.muted; sync(); return; }
      if (act === 'media') {
        if (call.mode === 'video') call.cam = !call.cam;
        else call.speaker = !call.speaker;
        sync();
        return;
      }
      if (act === 'expr') {
        if (sheet) {
          sheet.hidden = !sheet.hidden;
          if (!sheet.hidden) updateExprPick();
        }
        return;
      }
      if (act === 'switch') {
        if (call.recording) stopTalk();
        call.mode = call.mode === 'video' ? 'voice' : 'video';
        call.cam = true;
        sync();
        return;
      }
    }
    const ex = e.target.closest('[data-expr]');
    if (ex && call) {
      call.myExpr = ex.dataset.expr;
      sync();
      if (sheet) sheet.hidden = true;
    }
  });

  /* scroll 不冒泡，捕获阶段在 layer 上监听通话消息列表的滚动 */
  layer.addEventListener('scroll', function (e) {
    if (e.target && e.target.id === 'call-live-list') syncLiveMore();
  }, true);

  layer.addEventListener('pointerdown', function (e) {
    if (!e.target.closest('#call-talk')) return;
    if (!call || call.talkMode !== 'hold') return;
    startTalk(e);
  });
  window.addEventListener('pointerup', function () {
    if (call && call.recording && call.talkMode === 'hold') stopTalk();
  });
  window.addEventListener('pointercancel', function () {
    if (call && call.recording && call.talkMode === 'hold') stopTalk();
  });

  H.endCall = endCall;
  H.closeCallLog = closeCallLog;
  H.register('calls', { title: '通话', build: buildCalls });
})();
