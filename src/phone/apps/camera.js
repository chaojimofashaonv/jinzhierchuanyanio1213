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
          '<header class="cam-phone-top">' +
            '<button class="cam-phone-back" type="button" data-app-back aria-label="返回">‹</button>' +
            '<b>相机</b>' +
            '<span class="cam-phone-top-space" aria-hidden="true"></span>' +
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
