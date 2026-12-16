/* yanio · 桌面：轻提示 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc;
  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg, ms){
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), Number(ms) || 1700);
  }
  H.toast = toast;

  /* 确认弹层：走共享 util 的纸白卡（三视图同一套） */
  H.confirm = function (title, text, okLabel) {
    return window.Y.util.confirm(title, text, okLabel);
  };

  /* 输入弹层：替代浏览器原生 prompt，opts = { placeholder, maxLen, okLabel, value }
     返回 Promise<string|null>，取消给 null。 */
  H.ask = function (title, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const root = document.createElement('div');
      root.className = 'ask-mask';
      root.innerHTML =
        '<div class="ask-card" role="dialog" aria-modal="true">' +
        '<b>' + esc(title || '') + '</b>' +
        '<input class="ask-input" type="search" maxlength="' + (opts.maxLen || 20) + '" ' +
        'placeholder="' + esc(opts.placeholder || '') + '">' +
        '<div class="ask-btns"><button type="button" class="ask-no">取消</button>' +
        '<button type="button" class="ask-ok">' + esc(opts.okLabel || '确定') + '</button></div>' +
        '</div>';
      const input = root.querySelector('.ask-input');
      input.value = opts.value || '';
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        root.remove();
        resolve(v);
      };
      const ok = () => finish(input.value.trim());
      const onKey = (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(null);
      };
      const onEnter = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); ok(); }
      };
      root.addEventListener('click', (e) => {
        if (e.target.closest('.ask-ok')) ok();
        else if (e.target.closest('.ask-no') || e.target === root) finish(null);
      });
      input.addEventListener('keydown', onEnter);
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(root);
      input.focus();
      input.select();
    });
  };
})();
