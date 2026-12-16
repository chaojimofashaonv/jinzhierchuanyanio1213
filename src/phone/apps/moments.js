/* yanio · 梦角的手机应用：动态（直接复用桌面原生动态页，联系人视角）
   桌面 src/home/moments.js 由 src/phone/home-host.js 注入宿主后在这里原样运行：
   不再另写一套时间线；联系人自己发过的隐藏 / 删除动态在 TA 手机里仍看得到。 */
(function () {
  const Y = window.Y;

  Y.phoneApps.register('moments', {
    render() {
      return {
        bare: true,
        title: '动态',
        body: '<div class="phone-native phone-native-moments panel-x x-light" id="phone-moments-root"></div>'
      };
    },

    bind(ctx, root) {
      const el = root.querySelector('#phone-moments-root');
      const H = window.YanioPhoneHome || window.Home;
      if (!el || !H || typeof H.openPanel !== 'function') {
        if (root) root.innerHTML = '<div class="app-empty"><b>动态还没准备好</b></div>';
        return;
      }
      H.openPanel('moments', el);
    },

    stop() {
      try { if (window.YanioPhoneHome && window.YanioPhoneHome.unmount) window.YanioPhoneHome.unmount(); } catch (e) {}
    }
  });
})();
