/* yanio · 梦角的手机应用：短信（原生 iMessage 的对面视角） */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const PD = Y.phoneData;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty;

  function mediaImg(ref) {
    const src = H.mediaSrc(ref);
    return src ? '<img src="' + esc(src) + '" alt="" draggable="false">' : '';
  }
  /* 小标写真实按键人（和聊天同口径）：
     from:them（梦角手机上本机发的）→ 标我的昵称；
     from:me（梦角偷用我手机发的）→ 标梦角昵称，没设昵称就写「联系人」 */
  function viaMeName() {
    const p = H.chatProfile() || {};
    let me = String(p.me || '').trim();
    if (!me || me === '序' || me === '我') me = '用户';
    return me;
  }
  function viaTaName() {
    let n = String((H.chatProfile() || {}).name || '').trim();
    return n || '联系人';
  }

  function linkPart(text) {
    const L = window.Y && window.Y.links;
    if (!L) return { body: '<div class="psms-bub">' + esc(text || '') + '</div>', card: '', only: false };
    const url = L.first(text || '');
    const rest = url ? L.split(text || '').rest : String(text || '');
    const only = !!url && !rest;
    return {
      body: only ? '' : '<div class="psms-bub">' + esc(text || '') + '</div>',
      card: url ? '<div class="pbub lcard-bub">' + L.html(url) + '</div>' : '',
      only: only
    };
  }

  function draftCard(drafts) {
    if (!drafts.length) return '';
    return '<div class="psms-drafts">' +
      '<div class="psms-drafts-head"><b>未发出的短信</b><em>' + drafts.length + ' 条</em></div>' +
      drafts.slice(0, 8).map((w) =>
        '<div class="psms-draft">' +
          '<div class="psms-draft-meta"><span>' + esc(w.cat || '草稿') + '</span><time>' + esc(U.dateLabel(w.at)) + '</time></div>' +
          '<p>' + esc(w.text || '') + '</p>' +
        '</div>').join('') +
      '</div>';
  }

  /* 内置贴纸（和桌面短信同一套手绘） */
  const STICKERS = [
    { src: 'assets/stickers/bear.svg', alt: '小熊' },
    { src: 'assets/stickers/paw.svg', alt: '爪印' },
    { src: 'assets/stickers/cat.svg', alt: '小猫' },
    { src: 'assets/stickers/cats.svg', alt: '三只猫' },
    { src: 'assets/stickers/heart.svg', alt: '爱心' },
    { src: 'assets/stickers/heartbubble.svg', alt: '爱心气泡' },
    { src: 'assets/stickers/cry.svg', alt: '哭' },
    { src: 'assets/stickers/spark.svg', alt: '闪光' }
  ];

  /* 用梦角手机发短信：存进桌面短信/动态私信共用的那条线，
     数据算联系人账号（from:them + viaPhone）。
     梦角手机里这条就是本机账号发的 → 右边，小标标真实按键人（我）。 */
  function appendMsg(msg) {
    const d = H.home();
    const p = H.chatProfile();
    const id = 'sms-' + (p.id || 'ta');
    let t = d.sms.find((x) => x && x.id === id) ||
      d.sms.find((x) => x && !(x.ch === 'dm' || String(x.id || '').indexOf('dm-') === 0) && String(x.name || '').trim() === H.taName());
    if (!t) {
      t = { id: id, ch: 'sms', name: H.taName(), msgs: [] };
      d.sms.unshift(t);
    }
    if (!Array.isArray(t.msgs)) t.msgs = [];
    t.msgs.push(Object.assign({ from: 'them', at: Date.now(), viaPhone: 1 }, msg));
    H.saveHome(d);
    return t;
  }
  function appendSms(text) {
    return appendMsg({ kind: 'text', text: text });
  }
  /* 分页：一次只铺最近 40 条，滚到顶再往前补 */
  const PAGE = 40;
  let shown = PAGE, restore = null, openedAt = 0;

  Y.phoneApps.register('sms', {
    render(ctx, d) {
      openedAt = Date.now();
      const t = H.smsThread();
      const drafts = PD.drafts('sms');
      const msgs = t && Array.isArray(t.msgs) ? t.msgs.slice().sort((a, b) => (a.at || 0) - (b.at || 0)) : [];
      const who = H.meName();
      const total = msgs.length;
      if (shown > total) shown = total;
      const start = Math.max(0, total - shown);

      const top = '<header class="psms-top">' +
        '<button class="psms-back" type="button" data-app-back aria-label="返回">‹</button>' +
        '<div class="psms-who"><span class="psms-ava">' + U.personIcon() + '</span><b>' + esc(who) + '</b><i aria-hidden="true">›</i></div>' +
        '<span class="psms-top-space" aria-hidden="true"></span></header>';

      let log = start > 0 ? '<button class="psms-more" type="button" data-psms-more>上滑加载更早短信</button>' : '';
      let lastDay = '';
      for (let i = start; i < total; i++) {
        const m = msgs[i];
        const prev = msgs[i - 1];
        const next = msgs[i + 1];
        const day = U.dayKey(m.at);
        const gap = !prev || (m.at - prev.at > 5 * 60000);
        if (day !== lastDay || gap) {
          log += '<div class="psms-time">' + esc(U.dayHead(m.at) + ' ' + U.hm(m.at)) + '</div>';
          lastDay = day;
        }
        /* 在梦角手机上，from:them 就是本机账号发的 → 右边；
           from:me（梦角偷用我手机发的）在手机里才是对面 → 左边 */
        const mine = m.from === 'them';
        const sideOf = (x) => x && x.from === 'them' ? 'right' : 'left';
        const side = mine ? 'right' : 'left';
        const first = !prev || sideOf(prev) !== side || gap;
        const tail = !next || sideOf(next) !== side ||
          (next.at - m.at > 5 * 60000) || U.dayKey(next.at) !== day;

        let body = '';
        let raw = false;
        if (m.kind === 'sticker') {
          const ref = m.src || m.img || '';
          raw = true;
          body = ref
            ? '<div class="psms-sticker">' + mediaImg(ref) + '</div>'
            : '<div class="psms-bub">' + esc(m.alt || m.text || '贴纸') + '</div>';
        } else if (m.kind === 'image' || m.kind === 'gif') {
          const ref = m.img || m.src || '';
          raw = true;
          body = '<div class="psms-bubble psms-media' + (tail ? ' tail' : '') + '">' +
            (ref ? mediaImg(ref) : '<span class="psms-ph">图片</span>') + '</div>';
        } else if (m.kind === 'voice') {
          raw = true;
          body = '<div class="psms-bubble psms-voice ' + (mine ? 'me' : 'them') + (tail ? ' tail' : '') + '">' +
            '<span>▶</span><em>0:' + String(Math.max(0, Number(m.dur) || 4)).padStart(2, '0') + '</em></div>';
        } else {
          const p = linkPart(m.text);
          const textBub = p.body
            ? '<div class="psms-bubble ' + (mine ? 'me' : 'them') + (tail ? ' tail' : '') + '">' + p.body + '</div>'
            : '';
          if (p.card) {
            raw = true;
            body = '<div class="psms-stack">' + textBub + p.card + '</div>';
          } else {
            body = textBub;
          }
        }

        log += '<div class="psms-row ' + (mine ? 'me' : 'them') + (first ? ' first' : '') + (raw ? ' bare' : '') + '">' + body + '</div>';
        if (m.viaPhone) {
          const viaTa = m.from === 'me'; /* 梦角偷用我手机发的：按键人是梦角，小标跟着左边走 */
          log += '<div class="psms-via ' + (viaTa ? 'left' : 'right') + '">由 <b>' +
            esc(viaTa ? viaTaName() : viaMeName()) + '</b> 发送</div>';
        }
      }

      if (msgs.length && msgs[msgs.length - 1].from === 'them' && !msgs[msgs.length - 1].viaPhone) {
        log += '<div class="psms-receipt">已送达</div>';
      }
      log += draftCard(drafts);
      if (!msgs.length && !drafts.length) log = empty('还没有短信', '和梦女的短信会出现在这里');

      const compose = '<form class="psms-compose" id="psms-form" autocomplete="off">' +
        '<button class="psms-plus" type="button" aria-label="更多">＋</button>' +
        '<input class="psms-input" id="psms-text" type="search" maxlength="200" placeholder="iMessage" enterkeyhint="send">' +
        '<button class="psms-send" type="submit" aria-label="发送" disabled>' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V6.4M6.5 11.8 12 6.3l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</form>';
      const sheet = '<div class="psms-sheet" id="psms-sheet" hidden>' +
        '<div class="psms-sheet-head"><b>贴纸</b>' +
        '<button class="psms-sheet-img" type="button" data-psms-img>图片 / GIF</button>' +
        '<button class="psms-sheet-x" type="button" data-psms-sheet-x aria-label="收起">×</button></div>' +
        '<div class="psms-stickers">' + STICKERS.map((st, i) =>
          '<button class="psms-sticker" type="button" data-sticker="' + i + '" aria-label="' + esc(st.alt) + '">' +
          '<img src="' + esc(H.mediaSrc(st.src)) + '" alt=""></button>').join('') + '</div>' +
        '</div>' +
        '<input type="file" id="psms-file" accept="image/*" tabindex="-1" aria-hidden="true" style="position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0">';
      return { bare: true, title: '短信', body: top + '<div class="psms-log" id="psms-log">' + log + '</div>' + sheet + compose };
    },

    bind(ctx, root, rerender) {
      const log = root.querySelector('#psms-log');
      if (!log) return;
      let stick = true, stickTop = 0;
      const bottom = () => {
        if (!log.isConnected) return;
        log.scrollTop = log.scrollHeight;
        stickTop = log.scrollTop;
      };
      if (restore) {
        /* 刚补完更早的短信：把新增高度补进 scrollTop，视野不跳 */
        log.scrollTop = restore.top + (log.scrollHeight - restore.h);
        restore = null;
        stick = false; /* 用户在往上翻，图片加载别把他拽回底部 */
      } else {
        requestAnimationFrame(bottom);
        setTimeout(bottom, 140);
        /* 图片 / GIF 异步撑高后补一次滚：用户没上翻才补 */
        Array.prototype.forEach.call(log.querySelectorAll('img'), function (im) {
          if (im.complete || im.dataset.psmsStick) return;
          im.dataset.psmsStick = '1';
          im.addEventListener('load', function () {
            if (!log.isConnected || !stick) return;
            if (Math.abs(log.scrollTop - stickTop) > 8) return;
            bottom();
          });
        });
      }
      function loadOlder() {
        const t = H.smsThread();
        const total = t && Array.isArray(t.msgs) ? t.msgs.length : 0;
        if (shown >= total || !log.isConnected) return;
        restore = { top: log.scrollTop, h: log.scrollHeight };
        shown = Math.min(total, shown + PAGE);
        rerender();
      }
      let moreTimer = 0;
      log.addEventListener('scroll', function () {
        if (stick && log.scrollHeight - log.scrollTop - log.clientHeight > 160) stick = false;
        if (moreTimer || Date.now() - openedAt < 500) return;
        if (log.scrollTop > 150) return;
        moreTimer = setTimeout(function () {
          moreTimer = 0;
          if (log.isConnected && log.scrollTop < 180) loadOlder();
        }, 40);
      }, { passive: true });
      log.addEventListener('click', function (e) {
        if (e.target.closest('[data-psms-more]')) loadOlder();
      });

      const form = root.querySelector('#psms-form');
      const input = root.querySelector('#psms-text');
      const send = root.querySelector('.psms-send');
      if (form && input && send) {
        const sync = function () { send.disabled = !input.value.trim(); };
        input.addEventListener('input', sync);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const v = input.value.trim();
          if (!v) return;
          appendSms(v);
          input.value = '';
          sync();
          rerender();
        });
        const plus = root.querySelector('.psms-plus');
        const sheet = root.querySelector('#psms-sheet');
        const file = root.querySelector('#psms-file');
        const closeSheet = function () { if (sheet) sheet.hidden = true; };
        if (plus && sheet) plus.addEventListener('click', function () {
          sheet.hidden = !sheet.hidden;
          if (!sheet.hidden) input.blur();
        });
        if (sheet) {
          const x = sheet.querySelector('[data-psms-sheet-x]');
          if (x) x.addEventListener('click', closeSheet);
          sheet.querySelectorAll('[data-sticker]').forEach(function (b) {
            b.addEventListener('click', function () {
              const st = STICKERS[Number(b.dataset.sticker)];
              if (!st) return;
              appendMsg({ kind: 'image', img: st.src, text: st.alt, alt: st.alt });
              closeSheet();
              rerender();
            });
          });
          const imgBtn = sheet.querySelector('[data-psms-img]');
          if (imgBtn && file) imgBtn.addEventListener('click', function () { file.click(); });
        }
        if (file) file.addEventListener('change', function (e) {
          const f = e.target.files && e.target.files[0];
          e.target.value = '';
          if (!f) return;
          if (!/^image\//.test(f.type || '') && !/\.(jpe?g|png|gif|webp|bmp|heic|heif|avif|svg)$/i.test(f.name || '')) { U.toast('选图片才能发送'); return; }
          if (f.size > 25e6) { U.toast('图片太大了，请选 25MB 以内的'); return; }
          const reader = new FileReader();
          reader.onload = async function () {
            let ref = String(reader.result || '');
            try {
              ref = await Y.store.media.put('sms-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ref);
            } catch (err) {}
            appendMsg({ kind: 'image', img: ref, text: '图片', alt: '图片' });
            closeSheet();
            rerender();
          };
          reader.readAsDataURL(f);
        });
      }
    },

    stop() { shown = PAGE; restore = null; }
  });
})();
