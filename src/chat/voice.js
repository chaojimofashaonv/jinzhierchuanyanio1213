/* ============================================================
   yanio · 聊天：MiniMax 消息常驻播放键（矢量）
   - 参考言字卡：TA 的文字消息气泡最右垂直居中常驻播放 / 停止键
   - 只在「MiniMax 已启用 + 填了 Key + 设置里常驻键开启」时出现
   - 点击朗读 / 再点停止；常驻键开着时长按菜单不再重复出「朗读」
   - 不写存储；只在气泡尾部补一枚键并给气泡加右侧留白，不改消息结构
   ============================================================ */
(function () {
  "use strict";
  if (window.YANIO_PREVIEW) return;
  var chat = document.getElementById('chat');
  if (!chat) return;

  var SYS_KEY = 'yanio.system.v1';
  var SYS_EV = 'yanio:system';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.4 6.7v10.6L17.4 12.5z"/></svg>';
  var ICON_STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.5 6.7h2.1v10.6H9.5zM13.4 6.7h2.1v10.6h-2.1z"/></svg>';

  function findSys() {
    try {
      if (window.YanioSystem && typeof window.YanioSystem.speak === 'function') return window.YanioSystem;
      var w = window;
      for (var i = 0; i < 5 && w.parent && w.parent !== w; i++) {
        w = w.parent;
        if (w.YanioSystem && typeof w.YanioSystem.speak === 'function') return w.YanioSystem;
      }
    } catch (e) {}
    return null;
  }
  function config() {
    try {
      var s = JSON.parse(localStorage.getItem(SYS_KEY) || 'null');
      var v = s && s.voice;
      if (!v || !v.on || !String(v.key || '').trim()) return null;
      if (v.btn === false) return null;
      return v;
    } catch (e) { return null; }
  }
  function canShow() {
    return !!config() && !!findSys();
  }
  function speakable(text) {
    var sys = findSys();
    if (sys && typeof sys.speakable === 'function') {
      try { return !!sys.speakable(text); } catch (e) {}
    }
    return /[A-Za-z0-9\u4e00-\u9fff]/.test(String(text || ''));
  }
  function textOf(article) {
    if (!article || article.classList.contains('typing') || article.classList.contains('right')) return '';
    if (article.dataset.own === 'true') return '';
    var bubble = article.querySelector('.body > .bubble');
    if (!bubble) return '';
    if (bubble.classList.contains('card') || bubble.classList.contains('voice') ||
        bubble.classList.contains('bubble-link-only') || bubble.classList.contains('emoji-only')) return '';
    if (article.querySelector('.msg-pic, .msg-sticker')) return '';
    var txt = bubble.querySelector('.txt');
    var text = txt ? String(txt.textContent || '').trim() : '';
    if (!text) {
      if (bubble.querySelector('.msg-quote')) return '';
      text = String(bubble.textContent || '').trim();
    }
    return text;
  }
  function removeAll() {
    chat.querySelectorAll('.msg-voice-btn').forEach(function (b) {
      b.classList.remove('playing', 'busy');
      b.innerHTML = ICON_PLAY;
      b.remove();
    });
    chat.querySelectorAll('.msg-voice-guard').forEach(function (g) { g.remove(); });
    chat.querySelectorAll('.bubble.has-voice').forEach(function (b) { b.classList.remove('has-voice'); });
  }
  function inject(article) {
    var bubble = article.querySelector('.body > .bubble');
    if (!bubble) return;
    var existing = bubble.querySelector('.msg-voice-btn');
    var text = textOf(article);
    if (!canShow() || !text || !speakable(text)) {
      if (existing) existing.remove();
      bubble.classList.remove('has-voice');
      var guard0 = bubble.querySelector('.msg-voice-guard');
      if (guard0) guard0.remove();
      return;
    }
    if (existing) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'msg-voice-btn';
    btn.setAttribute('aria-label', '朗读这条消息');
    btn.title = '点一下朗读 · 再点停止';
    btn.innerHTML = ICON_PLAY;
    bubble.classList.add('has-voice');
    bubble.appendChild(btn);
  }
  function scan() {
    if (!canShow()) { removeAll(); return; }
    chat.querySelectorAll('article.msg.left').forEach(inject);
  }
  var raf = 0;
  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; scan(); });
  }

  function resetBtn(btn) {
    if (!btn) return;
    btn.classList.remove('playing', 'busy');
    btn.innerHTML = ICON_PLAY;
    btn.setAttribute('aria-label', '朗读这条消息');
  }
  function clearPlaying(except) {
    chat.querySelectorAll('.msg-voice-btn.playing, .msg-voice-btn.busy').forEach(function (b) {
      if (b === except) return;
      resetBtn(b);
    });
  }
  function stopAll() {
    var sys = findSys();
    if (sys && typeof sys.stopSpeak === 'function') { try { sys.stopSpeak(); } catch (e) {} }
    clearPlaying();
  }

  /* 别让长按菜单 / 多选接管这枚键的按下与右键 */
  chat.addEventListener('pointerdown', function (e) {
    if (e.target && e.target.closest && e.target.closest('.msg-voice-btn')) e.stopPropagation();
  }, true);
  chat.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest && e.target.closest('.msg-voice-btn')) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  chat.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.msg-voice-btn') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (btn.classList.contains('busy')) return;
    var article = btn.closest('article.msg');
    var text = textOf(article);
    if (!text) return;
    var sys = findSys();
    if (!sys) return;
    if (btn.classList.contains('playing')) { stopAll(); return; }
    stopAll();
    btn.classList.add('busy');
    btn.setAttribute('aria-label', '正在合成语音');
    var onEnd = function () { resetBtn(btn); };
    sys.speak(text, { onEnd: onEnd }).then(function (r) {
      btn.classList.remove('busy');
      if (r && r.ok) {
        clearPlaying(btn);
        btn.classList.add('playing');
        btn.innerHTML = ICON_STOP;
        btn.setAttribute('aria-label', '停止朗读');
      } else if (!(r && r.cancelled)) {
        resetBtn(btn);
      }
    }, function () { resetBtn(btn); });
  }, true);

  window.addEventListener('storage', function (e) {
    if (!e || e.key === SYS_KEY) schedule();
  });
  window.addEventListener('message', function (e) {
    if (e && e.data && typeof e.data.type === 'string') {
      if (e.data.type === SYS_EV) schedule();
      else if (e.data.type === 'yanio:stop-voice') stopAll();
    }
  });
  /* 切回桌面 / 关掉手机 / 聊天视图被收起：正在播的一句停掉，别在后台接着响 */
  function stopIfHidden() {
    if (!chat.querySelector('.msg-voice-btn.playing, .msg-voice-btn.busy')) return;
    try {
      var fe = window.frameElement;
      if (!fe) return;
      if (!fe.isConnected) { stopAll(); return; }
      var vf = fe.closest ? fe.closest('.view-frame') : null;
      if (vf && vf.hidden) { stopAll(); return; }
      if (fe.closest && fe.closest('[hidden]')) stopAll();
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopAll(); });
  window.addEventListener('pagehide', stopAll);
  try {
    var fe = window.frameElement;
    if (fe) {
      var vf = fe.closest ? fe.closest('.view-frame') : null;
      if (vf && window.MutationObserver) {
        new MutationObserver(stopIfHidden).observe(vf, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
      }
      if (window.parent && window.parent !== window && window.parent.document && window.parent.document.body && window.MutationObserver) {
        new MutationObserver(stopIfHidden).observe(window.parent.document.body, { childList: true });
      }
      setInterval(stopIfHidden, 800);
    }
  } catch (e) {}
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(chat, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  setTimeout(schedule, 300);
})();
