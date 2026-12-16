/* yanio · 桌面：返回键 */
(function () {
  const H = window.Home;
  const $ = H.$;
  /* ---------------- 返回键 ---------------- */
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape'){
      if(!$('#call').hidden){
        /* 通话记录详情只是看的：Esc 先关它，别去碰通话本身 */
        if($('#call').querySelector('.call-log') && H.closeCallLog) H.closeCallLog();
        /* 正在通话时 Esc 不算挂断：必须点红色挂断键 */
        else if($('#call').querySelector('#call-screen')){
          if(H.toast) H.toast('通话中，请点击挂断按钮结束通话');
        }
        else if(H.endCall) H.endCall();
      }
      else if(!H.panel.hidden) H.closePanel();
    }
  });
})();
