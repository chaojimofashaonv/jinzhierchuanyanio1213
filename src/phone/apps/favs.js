/* yanio · 梦角的手机应用：收藏（直接复用桌面原生收藏页，联系人视角） */
(function () {
  const Y = window.Y;
  const U = Y.util;

  function chev() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  Y.phoneApps.register('favs', {
    render() {
      return {
        bare: true,
        title: '收藏',
        body: '<div class="phone-paper-app">' +
          '<header class="phone-paper-bar">' +
            '<button class="app-back" type="button" data-app-back aria-label="返回">' + chev() + '</button>' +
            '<b class="phone-paper-title">收藏</b>' +
          '</header>' +
          '<div class="phone-native phone-native-paper" id="phone-favs-root"></div>' +
        '</div>'
      };
    },
    bind(ctx, root) {
      const el = root.querySelector('#phone-favs-root');
      const H = window.YanioPhoneHome || window.Home;
      if (!el || !H || typeof H.openPanel !== 'function') {
        if (root) root.innerHTML = '<div class="app-empty"><b>收藏还没准备好</b></div>';
        return;
      }
      H.openPanel('favorites', el);
    },
    stop() {
      try { if (window.YanioPhoneHome && window.YanioPhoneHome.unmount) window.YanioPhoneHome.unmount(); } catch (e) {}
    }
  });
})();
