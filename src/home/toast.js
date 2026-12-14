/* yanio · 桌面：轻提示 */
(function () {
  const H = window.Home;
  const $ = H.$;
  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg){
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1700);
  }
  H.toast = toast;
})();
