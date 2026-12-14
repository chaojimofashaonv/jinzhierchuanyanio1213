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
        '<div class="psms-who"><span class="psms-ava">' + U.personIcon() + '</span>' +
        '<b>' + esc(who) + '</b><i aria-hidden="true">›</i></div>' +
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
        const mine = m.from === 'them';                 // TA 发出的在右边
        const first = !prev || prev.from !== m.from || gap;
        const tail = !next || next.from !== m.from ||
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
      }

      if (msgs.length && msgs[msgs.length - 1].from === 'them') {
        log += '<div class="psms-receipt">已送达</div>';
      }
      log += draftCard(drafts);
      if (!msgs.length && !drafts.length) log = empty('还没有短信', '和梦女的短信会出现在这里');

      return { bare: true, title: '短信', body: top + '<div class="psms-log" id="psms-log">' + log + '</div>' };
    },

    bind(ctx, root, rerender) {
      const log = root.querySelector('#psms-log');
      if (!log) return;
      const bottom = () => { if (log.isConnected) log.scrollTop = log.scrollHeight; };
      if (restore) {
        /* 刚补完更早的短信：把新增高度补进 scrollTop，视野不跳 */
        log.scrollTop = restore.top + (log.scrollHeight - restore.h);
        restore = null;
      } else {
        requestAnimationFrame(bottom);
        setTimeout(bottom, 140);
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
    },

    stop() { shown = PAGE; restore = null; }
  });
})();
