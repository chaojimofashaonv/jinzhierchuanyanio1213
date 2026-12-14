/* yanio · 桌面：返回键 */
(function () {
  const H = window.Home;
  const $ = H.$;
  /* ---------------- 返回键 ---------------- */
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape'){
      if(!$('#call').hidden) H.endCall();
      else if(!H.panel.hidden) H.closePanel();
    }
  });
})();
