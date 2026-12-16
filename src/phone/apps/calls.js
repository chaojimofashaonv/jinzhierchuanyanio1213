/* yanio · 梦角的手机应用：通话（直接复用桌面原生通话页，联系人视角） */
(function () {
  const Y = window.Y;

  function chev() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  Y.phoneApps.register('calls', {
    render() {
      return {
        bare: true,
        title: '通话',
        body: '<div class="phone-native-calls-wrap">' +
          '<header class="phone-calls-bar">' +
            '<button class="app-back" type="button" data-app-back aria-label="返回">' + chev() + '</button>' +
          '</header>' +
          '<div class="phone-native phone-native-calls" id="phone-calls-root"></div>' +
        '</div>'
      };
    },
    bind(ctx, root) {
      const el = root.querySelector('#phone-calls-root');
      const H = window.YanioPhoneHome || window.Home;
      if (!el || !H || typeof H.openPanel !== 'function') {
        if (root) root.innerHTML = '<div class="app-empty"><b>通话还没准备好</b></div>';
        return;
      }
      H.openPanel('calls', el);
    },
    stop() {
      try { if (window.YanioPhoneHome && window.YanioPhoneHome.unmount) window.YanioPhoneHome.unmount(); } catch (e) {}
    }
  });
})();
