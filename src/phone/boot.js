/* yanio · TA 的手机：启动（打开手机层 + 返回桌面） */
(function () {
  const Y = window.Y;

  function embedded() {
    try { return !!(window.parent && window.parent !== window); } catch (e) { return false; }
  }
  function home() {
    if (embedded()) {
      try { window.parent.postMessage('yanio:home', '*'); return; } catch (e) {}
    }
    location.href = '../../index.html';
  }

  /* 返回桌面：手机屏里的 ×、遮罩、桌面上的底部横条、Escape；应用内只回桌面 */
  document.addEventListener('click', function (e) {
    if (!embedded()) return;
    if (e.target.closest('[data-close-phone]') || e.target.closest('#phone-close')) {
      e.preventDefault(); e.stopPropagation(); home(); return;
    }
    const bar = e.target.closest('#phone-home-bar');
    if (bar && Y.phoneUI) {
      const st = Y.phoneUI.state;
      if (st.unlocked && !st.app) {
        e.stopPropagation();
        home();
      }
    }
  }, true);

  document.addEventListener('keydown', function (e) {
    if (!embedded()) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      home();
    }
  }, true);

  async function boot() {
    try { await Y.store.media.boot(); } catch (e) {}
    /* 等聊天记录的 IndexedDB 兜底读回，手机里的聊天 / 收藏 / 健康才不会读旧存档 */
    try { if (Y.chatStore && Y.chatStore.ready) await Y.chatStore.ready; } catch (e) {}

    try { Y.phoneUI.open(); } catch (e) { console.error('[yanio] 手机打开失败', e); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
