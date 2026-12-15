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
      mode: c.mode || 'voice',
      transcript: Array.isArray(c.transcript) ? c.transcript.slice() : []
    }));
    H.homeCalls().forEach((c) => {
      if (!list.some((x) => x.id === c.id)) list.push(c);
    });
    return list.sort((a, b) => b.at - a.at);
  }

  /* 旧记录没存通话内容时，按字卡库补一份可回看的对话（只看不写回存储） */
  function callPool(d) {
    const M = Y.materials;
    const out = [];
    ['import.主字卡', 'reply.通用', 'reply.闲聊', 'reply.晚安', 'reply.早安', 'reply.吃饭'].forEach((p) => {
      try {
        M.pool(d.id, p).forEach((x) => {
          const t = String((x && (x.text || x.title)) || '').replace(/\s+/g, ' ').trim();
          if (t && out.indexOf(t) < 0) out.push(t);
        });
      } catch (e) {}
    });
    return out.length ? out : ['嗯，我在。', '然后呢？', '你说。', '我听着。', '今天怎么样？'];
  }
  function generatedCount(c) {
    if (!c || !c.sec) return 0;
    return U.clamp(Math.round(c.sec / 36), 2, 8) * 2;
  }
  function recordCount(c) {
    const n = Array.isArray(c && c.transcript) ? c.transcript.length : 0;
    return n || generatedCount(c);
  }
  function transcriptOf(c, d, pool) {
    const stored = Array.isArray(c && c.transcript) ? c.transcript : [];
    if (stored.length) return stored;
    if (!c || !c.sec) return [];
    pool = pool || callPool(d);
    const rnd = U.rand(U.hash(String(c.id || '') + '|' + (c.at || 0)));
    const n = U.clamp(Math.round(c.sec / 36), 2, 8);
    const out = [];
    let last = '';
    for (let i = 0; i < n; i++) {
      let line = pool[Math.floor(rnd() * pool.length)] || '嗯。';
      for (let k = 0; k < 3 && line === last && pool.length > 1; k++) {
        line = pool[Math.floor(rnd() * pool.length)] || line;
      }
      last = line;
      out.push({ from: 'ta', text: line });
      out.push({ from: 'me', dur: 2 + Math.floor(rnd() * 5) });
    }
    /* 补上时间轴：按通话长度把消息摊开，精确到秒 */
    const span = Math.max(1, c.sec) * 1000;
    const start = Math.max(0, (c.at || Date.now()) - span);
    out.forEach(function (m, i) {
      m.at = start + Math.round(span * (i + 1) / (out.length + 1));
    });
    return out;
  }

  /* 通话记录里的语音回放：按住说话存了真实录音就放原声，
     点按发送与旧记录没有音频，继续用 U.voiceNote 的模拟声与进度 */
  let phoneVoice = null;
  function stopPhoneVoice() {
    if (!phoneVoice) return;
    clearInterval(phoneVoice.timer);
    if (phoneVoice.real) {
      try { phoneVoice.real.onended = null; phoneVoice.real.onerror = null; phoneVoice.real.pause(); } catch (e) {}
    }
    try { if (phoneVoice.audio && phoneVoice.audio.stop) phoneVoice.audio.stop(); } catch (e) {}
    const el = phoneVoice.el;
    if (el) {
      el.classList.remove('is-playing');
      el.style.removeProperty('--p');
      const ic = el.querySelector('i');
      if (ic) ic.textContent = '▶';
    }
    phoneVoice = null;
  }
  function phoneAudioSrc(ref) {
    if (!ref) return Promise.resolve('');
    if (!/^mref:/.test(ref)) return Promise.resolve(ref);
    const st = Y.store;
    if (!st || !st.media) return Promise.resolve('');
    try {
      const direct = st.media.src(ref);
      if (direct) return Promise.resolve(direct);
      if (st.media.getRaw && st.media.nameFrom) {
        return st.media.getRaw(st.media.nameFrom(ref)).then((v) => v || '', () => '');
      }
    } catch (e) {}
    return Promise.resolve('');
  }
  function playPhoneVoice(el) {
    if (!el) return;
    const secs = Math.max(0.6, Number(el.dataset.pvoice) || 1);
    if (phoneVoice && phoneVoice.el === el) { stopPhoneVoice(); return; }
    stopPhoneVoice();
    const ic = el.querySelector('i');
    if (ic) ic.textContent = '❚❚';
    el.classList.add('is-playing');
    el.style.setProperty('--p', '0');
    const started = Date.now();
    const play = { el: el, timer: null, audio: null, real: null };
    phoneVoice = play;
    play.timer = setInterval(() => {
      if (phoneVoice !== play) return;
      let p;
      if (play.real && isFinite(play.real.duration) && play.real.duration > 0) {
        p = Math.min(1, (play.real.currentTime || 0) / play.real.duration);
      } else {
        p = Math.min(1, (Date.now() - started) / (secs * 1000));
      }
      el.style.setProperty('--p', String(p));
      if (p >= 1 && (!play.real || play.real.ended || play.real.paused)) stopPhoneVoice();
    }, 80);
    function useSynth() {
      if (phoneVoice !== play || play.audio) return;
      play.audio = U.voiceNote ? U.voiceNote(secs) : null;
    }
    const ref = el.dataset.paudio || '';
    if (!ref) { useSynth(); return; }
    phoneAudioSrc(ref).then((src) => {
      if (phoneVoice !== play) return;
      if (!src) { useSynth(); return; }
      try {
        const audio = new Audio(src);
        play.real = audio;
        audio.onended = () => { if (phoneVoice === play) stopPhoneVoice(); };
        audio.onerror = () => {
          if (phoneVoice !== play) return;
          try { audio.onended = null; audio.onerror = null; audio.pause(); } catch (e) {}
          play.real = null;
          useSynth();
        };
        const pr = audio.play();
        if (pr && pr.catch) pr.catch(() => {
          if (phoneVoice !== play) return;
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
        const n = recordCount(x);
        return '<button type="button" class="pcalls-cell" data-plog="' + esc(x.id) + '">' +
          '<span class="pcalls-main"><b>' + esc(x.name) + '</b>' +
          '<small class="' + (missed ? 'miss' : '') + '"><i class="pcalls-ic">' + icon + '</i>' + esc(typ) +
          (x.sec ? ' · ' + esc(durText(x.sec)) : '') + (x.mode === 'video' ? ' · 视频' : '') +
          (n ? ' · ' + n + ' 条消息' : '') + '</small></span>' +
          '<span class="pcalls-time">' + esc(U.dateLabel(x.at)) + '</span>' +
          '<span class="pcalls-chev" aria-hidden="true">›</span></button>';
      }).join('') + '</div>';
      html += '<p class="pcalls-foot">轻点一条记录，回看这通电话里说过的全部内容。</p>';
    }
    html += draftCard(drafts);
    return html;
  }

  /* 通话记录详情：一条一条摊开 TA 说的文字和我发过的语音 */
  function logView(rec, d) {
    const pool = callPool(d);
    const list = transcriptOf(rec, d, pool);
    const missed = rec.type === 'missed' || !rec.sec;
    const typ = rec.type === 'out' ? '已拨' : missed ? '未接来电' : '已接';
    const meta = esc(typ) + (rec.sec ? ' · ' + esc(durText(rec.sec)) : '') +
      (rec.mode === 'video' ? ' · 视频' : '') + ' · ' + esc(U.dateLabel(rec.at, true)) + ' ' + esc(U.hm(rec.at));
    let rows = '';
    if (!list.length) {
      rows = '<p class="pcalls-log-empty">' +
        (missed ? '这通电话没有接通，没有留下通话内容。' : '这通电话没有留下消息记录。') + '</p>';
    } else {
      rows = list.map((m) => {
        if (m.from === 'me') {
          const secs = Math.max(1, Math.round(Number(m.dur) || 1));
          const dur = '0:' + String(secs).padStart(2, '0');
          return '<div class="pcalls-log-row me">' +
            '<button type="button" class="pcalls-log-bub voice" data-pvoice="' + secs + '"' +
              (m.audio ? ' data-paudio="' + esc(m.audio) + '"' : '') +
              ' aria-label="播放语音 ' + dur + '">' +
              '<i>▶</i><b>语音</b><em>' + dur + '</em></button>' +
            (m.at ? '<time>' + esc(U.hms(m.at)) + '</time>' : '') +
            '</div>';
        }
        return '<div class="pcalls-log-row ta">' +
          '<div class="pcalls-log-bub">' + esc(m.text || '') + '</div>' +
          (m.at ? '<time>' + esc(U.hms(m.at)) + '</time>' : '') +
          '</div>';
      }).join('');
    }
    return '<div class="pcalls-scroll pcalls-log">' +
      '<div class="pcalls-log-head">' +
        '<span class="pcalls-log-ava">' + U.personIcon() + '</span>' +
        '<div class="pcalls-log-who"><b>' + esc(rec.name) + '</b><span>' + meta + '</span></div>' +
      '</div>' +
      '<div class="pcalls-log-list">' + rows + '</div>' +
      (list.length ? '<p class="pcalls-foot">左边是 TA 说的，右边是你的语音；这通电话的内容都留在这里。</p>' : '') +
      '</div>';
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
      const rec = ctx.view === 'log' && ctx.logId ? calls.find((x) => x.id === ctx.logId) : null;
      const pane = rec ? logView(rec, d)
        : tab === 'contacts' ? contacts(c)
        : tab === 'dial' ? dial(ctx)
        : '<div class="pcalls-scroll">' + recent(c, calls, drafts) + '</div>';
      const body = '<div class="pcalls-app">' +
        '<header class="pcalls-top"><button class="pcalls-back" type="button" data-app-back aria-label="返回">‹</button></header>' +
        '<div class="pcalls-pane">' + pane + '</div>' +
        '<nav class="pcalls-tabbar">' +
        '<button type="button" class="pcalls-tab' + (tab === 'recent' ? ' on' : '') + '" data-pctab="recent">' + IC.clock + '<span>最近通话</span></button>' +
        '<button type="button" class="pcalls-tab' + (tab === 'contacts' ? ' on' : '') + '" data-pctab="contacts">' + IC.person + '<span>通讯录</span></button>' +
        '<button type="button" class="pcalls-tab' + (tab === 'dial' ? ' on' : '') + '" data-pctab="dial">' + IC.keypad + '<span>拨号键盘</span></button>' +
        '</nav></div>';
      return { bare: true, title: '通话', body };
    },

    bind(ctx, root, rerender) {
      stopPhoneVoice();
      root.querySelectorAll('[data-pctab]').forEach((b) => b.addEventListener('click', () => {
        ctx.tab = b.dataset.pctab;
        ctx.view = '';
        ctx.logId = '';
        rerender();
      }));
      root.querySelectorAll('[data-plog]').forEach((b) => b.addEventListener('click', () => {
        ctx.tab = 'recent';
        ctx.view = 'log';
        ctx.logId = b.dataset.plog;
        rerender();
      }));
      root.querySelectorAll('[data-pvoice]').forEach((b) => b.addEventListener('click', () => {
        playPhoneVoice(b);
      }));
      root.querySelectorAll('[data-pcall]').forEach((b) => b.addEventListener('click', () => {
        U.toast('只能看，不能替梦角操作');
      }));
      root.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.key;
        ctx.dial = (ctx.dial || '') + k;
        try { U.dialTone(k); } catch (e) {}
        rerender();
      }));
    },

    stop() {
      stopPhoneVoice();
    }
  });
})();
