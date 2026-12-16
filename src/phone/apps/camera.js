/* yanio · 梦角的手机应用：相机
   直接跑桌面那一份 src/home/camera.js（由 cam-host.js 注入宿主），
   功能与桌面相机完全一致；只有保存到梦角相册、发给你的出口被改道。 */
(function () {
  const Y = window.Y;

  Y.phoneApps.register('camera', {
    render() {
      return {
        bare: true,
        title: '相机',
        body: '<div class="cam-phone">' +
          '<header class="phone-paper-bar cam-phone-bar">' +
            '<button class="app-back" type="button" data-app-back aria-label="返回">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
            '<b class="phone-paper-title">相机</b>' +
          '</header>' +
          '<div class="cam-phone-mount" id="cam-phone-mount"></div>' +
        '</div>'
      };
    },

    bind(ctx, root) {
      const mount = root.querySelector('#cam-phone-mount');
      if (!mount) return;
      if (!window.YanioPhoneCam || !window.YanioPhoneCam.build(mount)) {
        root.innerHTML = '<div class="app-empty"><b>相机还没准备好</b></div>';
      }
    },

    stop() {}
  });
})();
