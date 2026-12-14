/* yanio · 梦角的手机应用：聊天（原生聊天页的对面视角）
   直接嵌入 views/chat 的 ?pov=ta，和梦女桌面上的聊天是同一套 UI 与数据。 */
(function () {
  const Y = window.Y;
  let bound = false;

  Y.phoneApps.register('chat', {
    render() {
      return {
        bare: true,
        title: '聊天',
        body: '<iframe class="pov-chat-frame" src="../../views/chat/index.html?pov=ta&v=20261214l" title="梦角的聊天"></iframe>'
      };
    },

    bind(ctx, root) {
      if (!bound) {
        bound = true;
        window.addEventListener('message', function (e) {
          if (e && e.data === 'yanio:phone-home') {
            try { Y.phoneUI.goHome(); } catch (err) {}
          }
          if (e && e.data && e.data.type === 'yanio:phone-caught') {
            try { Y.phoneData.catchUsingPhone(e.data.text); } catch (err) {}
          }
        });
      }
      const frame = root.querySelector('.pov-chat-frame');
      if (frame) {
        frame.addEventListener('load', function () {
          try { frame.contentWindow.postMessage('yanio:shown', '*'); } catch (e) {}
        });
      }
    }
  });
})();
