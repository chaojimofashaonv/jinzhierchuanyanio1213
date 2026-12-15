/* yanio · 桌面：存储与数据
   从桌面「数据」搬进控制中心：查看存储占用、完整备份导入导出、清空。
   只写本机文件 / localStorage / IndexedDB，所有内容不会上传。 */
(function () {
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc;
  const S = window.Y.store;

  /* ---------------- 存储 ---------------- */
  const LABELS = {
    'yanio.glass.home.v1': '桌面（字卡 / 动态 / 相册 / 短信 / 通话）',
    'yanio.chat.v1': '聊天记录与收藏',
    'yanio.chat.style.v1': '聊天外观',
    'yanio.chat.cleared.v1': '聊天清空标记',
    'yanio.chat.names.v2': '昵称迁移标记',
    'yanio.camera.v1': '相机合照贴纸',
    'yanio.decor.v1': '桌面装修',
    'yanio.prefs.v1': '偏好',
    'yanio.system.v1': '控制中心设置'
  };

  function labelOf(k) {
    if (LABELS[k]) return LABELS[k];
    if (k.indexOf('yanio.phone.v1.') === 0) return 'TA 的手机';
    if (k.indexOf('yanio.materials.v1.') === 0) return '素材库';
    if (k.indexOf('yanio.media.') === 0) return '图片兜底（localStorage）';
    if (k.indexOf('yanio.status.') === 0) return '字卡状态';
    return k.replace(/^yanio\./, '');
  }

  function fmt(n) {
    if (n == null) return '读不到';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  function localStats() {
    const rows = [];
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('yanio.') !== 0) continue;
        const v = localStorage.getItem(k) || '';
        const bytes = (k.length + v.length) * 2;
        total += bytes;
        rows.push({ k: k, bytes: bytes });
      }
    } catch (e) {}
    rows.sort(function (a, b) { return b.bytes - a.bytes; });
    return { total: total, rows: rows };
  }

  function chatInfo() {
    let d = null;
    try { d = S.chat(); } catch (e) {}
    return {
      id: d && d.profile && d.profile.id ? d.profile.id : 'ta',
      n: d && Array.isArray(d.messages) ? d.messages.length : 0
    };
  }

  function materialCount(id) {
    try {
      const c = window.Y.materials.counts(id);
      return (c.text || 0) + (c.images || 0);
    } catch (e) { return 0; }
  }

  function buildStorage(el) {
    const chat = chatInfo();
    const stat = function (n, label) {
      return '<div class="rp-tile stat"><b>' + n + '</b><span>' + label + '</span></div>';
    };
    el.innerHTML =
      '<div class="rp-sec rp-page pg-storage">' +
        H.hero('STORAGE', '存在本机的所有东西',
          '存了多少、占多少、备份与清空都在这里。导出只写到本机文件，所有内容不会上传。') +

        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>01</span>概览</h4>' +
          '<div class="rp-card"><div class="rp-grid stat-grid">' +
            stat(H.S.cards.length, '字卡') + stat(H.S.favs.length, '收藏') +
            stat(H.S.moments.length, '动态') + stat(H.S.photos.length, '照片') +
            stat(H.S.sms.length, '短信 / 私信会话') + stat(H.S.calls.length, '通话记录') +
            stat(chat.n, '聊天消息') + stat(materialCount(chat.id), '素材') +
          '</div></div>' +
        '</div>' +

        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>02</span>存储占用</h4>' +
          '<div class="rp-card store-card">' +
            '<div class="rp-line"><span class="rp-k">浏览器数据（文字）</span><b id="d-ls">…</b></div>' +
            '<div class="rp-line"><span class="rp-k">字卡库（IndexedDB）</span><b id="d-matidb">…</b></div>' +
            '<div class="rp-line"><span class="rp-k">导入的图片（IndexedDB）</span><b id="d-idb">…</b></div>' +
            '<div class="rp-line"><span class="rp-k">整站已用 / 配额</span><b id="d-quota">…</b></div>' +
            '<div class="rp-line"><span class="rp-k">持久存储</span><b id="d-persist">…</b></div>' +
            '<div class="store-list" id="d-list"></div>' +
            '<div class="store-foot"><button class="id-btn" id="d-refresh" type="button">刷新</button></div>' +
          '</div>' +
        '</div>' +

        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>03</span>备份与导入</h4>' +
          '<div class="rp-card"><div class="rp-fields data-actions">' +
            '<button class="id-btn" id="d-backup" type="button">导出完整备份</button>' +
            '<button class="id-btn" id="d-import" type="button">导入备份</button>' +
          '</div>' +
          '<p class="rp-hint">备份包含桌面、聊天、外观、控制中心设置、TA 的手机、素材与导入的图片；导入会覆盖本机现有数据。</p></div>' +
        '</div>' +

        '<input type="file" id="d-file" accept="application/json,.json" class="x-file-off" tabindex="-1" aria-hidden="true">' +

        '<div class="rp-group">' +
          '<h4 class="rp-gt"><span>04</span>清空</h4>' +
          '<div class="rp-card"><div class="rp-fields data-danger">' +
            '<button class="id-btn" id="d-reset" type="button">清空主页数据</button>' +
            '<button class="id-btn danger" id="d-wipe" type="button">清空所有数据</button>' +
          '</div>' +
          '<p class="rp-hint">「清空主页数据」只恢复字卡 / 动态 / 相册 / 短信 / 通话与装修，聊天和 TA 的手机不受影响。</p></div>' +
        '</div>' +
      '</div>';

    /* ---------- 存储读数 ---------- */
    async function paintStorage() {
      const lsEl = $('#d-ls', el);
      const list = $('#d-list', el);
      const idb = $('#d-idb', el);
      const matidb = $('#d-matidb', el);
      const quota = $('#d-quota', el);
      const persist = $('#d-persist', el);
      /* 面板可能在 await 期间被换掉：元素先取齐，取不到就说明这一页已经关了 */
      if (!lsEl || !list || !idb || !quota || !persist) return;

      const ls = localStats();
      lsEl.textContent = fmt(ls.total) + ' · ' + ls.rows.length + ' 项';
      list.innerHTML = ls.rows.length
        ? ls.rows.map(function (r) {
            return '<div class="store-item"><span>' + esc(labelOf(r.k)) + '</span><i>' + fmt(r.bytes) + '</i></div>';
          }).join('')
        : '<div class="store-item"><span>还没有数据</span><i>0 B</i></div>';

      if (matidb) {
        try {
          const r2 = await S.materialsStats();
          matidb.textContent = !r2.ok ? '读不到' : (r2.count ? fmt(r2.bytes) + ' · ' + r2.count + ' 项' : '还没有字卡库');
        } catch (e) { matidb.textContent = '读不到'; }
      }

      try {
        const r = await S.media.stats();
        idb.textContent = !r.ok ? '读不到' : (r.count ? fmt(r.bytes) + ' · ' + r.count + ' 项' : '还没有图片');
      } catch (e) { idb.textContent = '读不到'; }

      if (navigator.storage && navigator.storage.estimate) {
        try {
          const q = await navigator.storage.estimate();
          quota.textContent = fmt(q.usage) + ' / ' + (q.quota != null ? fmt(q.quota) : '不限');
        } catch (e) { quota.textContent = '读不到'; }
      } else {
        quota.textContent = '这台浏览器不提供';
      }

      if (navigator.storage && navigator.storage.persisted) {
        try {
          persist.textContent = (await navigator.storage.persisted()) ? '已授予' : '未授予';
        } catch (e) { persist.textContent = '未授予'; }
      } else {
        persist.textContent = '这台浏览器不提供';
      }
    }

    $('#d-refresh', el).addEventListener('click', function () {
      paintStorage();
      H.toast('已刷新');
    });

    /* ---------- 导出 ---------- */
    $('#d-backup', el).addEventListener('click', async function () {
      const btn = $('#d-backup', el);
      const old = btn.textContent;
      btn.disabled = true;
      btn.textContent = '正在打包…';
      try {
        const payload = await S.exportAll();
        window.Y.util.download('yanio-backup-' + window.Y.util.todayKey() + '.json', JSON.stringify(payload, null, 2));
        H.toast('备份已导出');
      } catch (e) {
        H.toast('导出失败，再试一次');
      } finally {
        btn.disabled = false;
        btn.textContent = old;
      }
    });

    /* ---------- 导入 ---------- */
    $('#d-import', el).addEventListener('click', function () { $('#d-file', el).click(); });
    $('#d-file', el).addEventListener('change', async function (e) {
      const f = (e.target.files || [])[0];
      e.target.value = '';
      if (!f) return;
      let payload;
      try {
        payload = JSON.parse(await window.Y.util.readTextFile(f));
      } catch (err) {
        H.toast('这个文件读不出来');
        return;
      }
      if (!payload || payload.app !== 'yanio') {
        H.toast('不是 yanio 的备份文件');
        return;
      }
      if (!(await H.confirm('导入备份', '导入会覆盖这台设备上的桌面、聊天、控制中心设置、TA 的手机、素材与图片。\n\n建议先导出一份当前数据。继续导入？', '导入'))) return;
      const btn = $('#d-import', el);
      const old = btn.textContent;
      btn.disabled = true;
      btn.textContent = '正在导入…';
      try {
        await S.importAll(payload);
        H.toast('已导入，正在刷新…');
        setTimeout(function () { location.reload(); }, 600);
      } catch (err) {
        H.toast(err && err.message ? err.message : '导入失败');
        btn.disabled = false;
        btn.textContent = old;
      }
    });

    /* ---------- 清空主页数据 ---------- */
    $('#d-reset', el).addEventListener('click', function () {
      H.confirm('清空主页数据', '字卡、动态、照片、短信、通话、桌面小组件与装修都会回到初始。\n\n聊天与 TA 的手机不受影响。', '清空').then(function (ok) {
        if (!ok) return;
        H.S = JSON.parse(JSON.stringify(H.SEED));
        if (H.social && H.social.reset) H.social.reset();
        if (window.Y && window.Y.momentsConfig) window.Y.momentsConfig.reset();
        H.save(); H.tick();
        if (H.decor && H.decor.reset) H.decor.reset(true);
        if (H.widgets) H.widgets.refresh();
        buildStorage(el);
        H.toast('已恢复初始');
      });
    });

    /* ---------- 清空所有数据 ---------- */
    $('#d-wipe', el).addEventListener('click', async function () {
      if (!(await H.confirm('清空所有数据', '聊天记录、TA 的手机、素材、桌面数据和导入的图片都会删掉，刷新后回到初始状态。\n\n这个操作不能撤销，建议先导出完整备份。', '全部清空'))) return;
      const btn = $('#d-wipe', el);
      btn.disabled = true;
      btn.textContent = '正在清空…';
      try {
        await S.wipeAll();
        location.reload();
      } catch (e) {
        H.toast('清空失败，再试一次');
        btn.disabled = false;
        btn.textContent = '清空所有数据';
      }
    });

    paintStorage();
  }

  H.register('storage', { title: '存储与数据', build: buildStorage });
})();
