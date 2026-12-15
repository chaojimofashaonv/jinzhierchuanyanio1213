/* yanio · 桌面：我的锁屏（设计 + 预览）
   壁纸 / 时钟字体与大小 / 锁屏名 / 一句话 / 通知与快捷键，
   设置写进 yanio.system.v1 的 lock 字段；预览盖在整页之上，上滑回到桌面。 */
(function () {
  const H = window.Home;
  const Y = window.Y;
  const esc = H.esc;

  const WALLS = [
    { id: 'paper', name: '纸白', css: 'radial-gradient(120% 72% at 32% -6%,#ffffff,transparent 62%),linear-gradient(180deg,#fbfaf6 0%,#eae7e0 100%)', dark: false },
    { id: 'blush', name: '雾粉', css: 'radial-gradient(120% 70% at 80% 0%,#f6e3e2,transparent 60%),linear-gradient(180deg,#fbf7f4 0%,#ece0dd 100%)', dark: false },
    { id: 'mist', name: '雾蓝', css: 'radial-gradient(120% 70% at 20% 0%,#e6eef2,transparent 62%),linear-gradient(180deg,#f4f8f9 0%,#dfe7ea 100%)', dark: false },
    { id: 'sand', name: '暖沙', css: 'radial-gradient(120% 70% at 75% 0%,#f3e7d6,transparent 62%),linear-gradient(180deg,#faf5ec 0%,#e7dccb 100%)', dark: false },
    { id: 'ink', name: '深墨', css: 'radial-gradient(110% 70% at 50% -10%,#3a3d40,transparent 60%),linear-gradient(180deg,#242628 0%,#0c0d0e 100%)', dark: true },
    { id: 'night', name: '夜航', css: 'radial-gradient(110% 70% at 25% 0%,#26374c,transparent 62%),linear-gradient(180deg,#1a2431 0%,#070b10 100%)', dark: true }
  ];
  const DEF = {
    wall: 'paper', custom: '', lightText: false,
    font: 'serif', size: 76, date: true,
    quote: '', name: '', notif: true, quick: true, pass: ''
  };

  function sys() {
    try { return (window.YanioSystem && window.YanioSystem.get()) || {}; }
    catch (e) { return {}; }
  }
  function L() {
    const l = sys().lock || {};
    const out = {};
    Object.keys(DEF).forEach(function (k) { out[k] = l[k] == null ? DEF[k] : l[k]; });
    return out;
  }
  function save(next) {
    if (window.YanioSystem && YanioSystem.update) YanioSystem.update('lock', next);
  }
  function toast(m) { if (H.toast) H.toast(m); }
  function wallOf(l) {
    if (l.wall === 'custom' && l.custom) {
      const M = Y.store && Y.store.media;
      const src = M ? M.src(l.custom) : '';
      if (src) return { css: 'url("' + String(src).replace(/"/g, '%22') + '")', dark: !!l.lightText, name: '我的图', ref: l.custom };
      /* 大图在 IndexedDB 里、内存还没读进来时先给占位，随后异步补上 */
      return { css: 'linear-gradient(160deg,#f4f3ef,#e6e2da)', dark: !!l.lightText, name: '我的图', ref: l.custom };
    }
    const w = WALLS.filter(function (x) { return x.id === l.wall; })[0] || WALLS[0];
    return { css: w.css, dark: w.dark, name: w.name, ref: '' };
  }
  /* 自定义壁纸可能只在 IndexedDB：同步拿不到时用 getRaw 异步补，别一直停在一张假壁纸 */
  function applyWallBg(node, wall) {
    if (!node || !wall) return;
    if (!wall.ref) { node.style.backgroundImage = wall.css; return; }
    const M = Y.store && Y.store.media;
    if (M && M.isRef && M.isRef(wall.ref)) {
      const direct = M.src(wall.ref);
      if (direct) { node.style.backgroundImage = 'url("' + String(direct).replace(/"/g, '%22') + '")'; return; }
      if (M.getRaw) {
        const name = M.nameFrom ? M.nameFrom(wall.ref) : String(wall.ref).replace(/^mref:/, '');
        M.getRaw(name).then(function (raw) {
          if (raw && node.isConnected) node.style.backgroundImage = 'url("' + String(raw).replace(/"/g, '%22') + '")';
        }, function () {});
      }
    }
    node.style.backgroundImage = wall.css;
  }
  function myName(l) {
    if (l.name) return l.name;
    try {
      const d = Y.store.chat();
      if (d && d.profile && d.profile.me) return d.profile.me + '的手机';
    } catch (e) {}
    return '我的手机';
  }
  function clockText() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function dateText() {
    const d = new Date();
    const wd = '日一二三四五六'[d.getDay()];
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + wd;
  }

  /* ---------------- 预览锁屏 ---------------- */
  let preview = null, previewTimer = null;
  let previewPass = '', passMode = 'lock', passBuf = '';
  const BETA_CODE = (window.YanioBeta && window.YanioBeta.code) || '56764398';
  function msgText(m) {
    if (!m) return '';
    if (m.kind === 'image' || m.kind === 'pic') return '[图片]';
    if (m.kind === 'voice' || m.kind === 'audio') return '[语音]';
    if (m.kind === 'sticker' || m.kind === 'emoji') return m.text || '[表情]';
    if (m.kind === 'card') return m.text || '[网页]';
    return String(m.text || '').slice(0, 60) || '发来一条消息';
  }
  function peerName() {
    try {
      const d = Y.store.chat();
      if (d && d.profile && d.profile.name) return d.profile.name;
    } catch (e) {}
    return '联系人';
  }
  function notifHtml(l) {
    if (!l.notif) return '';
    let list = [];
    try {
      const d = Y.store.chat();
      list = ((d && d.messages) || []).filter(function (m) {
        return m && m.from === 'ta';
      }).slice(-3).reverse();
    } catch (e) {}
    if (!list.length) return '<div class="my-lock-empty">没有新消息</div>';
    return list.map(function (m) {
      const t = new Date(+m.at || Date.now());
      return '<div class="my-lock-notif"><span class="my-lock-nico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 5.5h15v10h-8l-4 3v-3h-3z"/></svg></span>' +
        '<span class="my-lock-ntx"><b>' + esc(peerName()) + '</b><span>' + esc(msgText(m)) + '</span></span>' +
        '<time>' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + '</time></div>';
    }).join('');
  }
  function openPreview() {
    closePreview();
    const l = L();
    const wall = wallOf(l);
    const gated = /^\d{4}$/.test(String(l.pass || '').trim());
    previewPass = gated ? String(l.pass).trim() : '';
    const el = document.createElement('div');
    el.className = 'my-lock' + (wall.dark ? ' dark' : '') + (l.font === 'sans' ? ' font-sans' : '');
    el.style.setProperty('--ml-size', (Number(l.size) || 76) + 'px');
    el.innerHTML =
      '<div class="my-lock-wall" style="background-image:' + esc(wall.css) + '"></div>' +
      '<div class="my-lock-top">' +
        (l.date ? '<span class="my-lock-date">' + dateText() + '</span>' : '') +
        '<span class="my-lock-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5.4" y="10.2" width="13.2" height="9.4" rx="2"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10"/></svg>' + (gated ? '已上锁' : '锁') + '</span>' +
        (gated ? '' : '<button class="my-lock-x" type="button" aria-label="退出预览">×</button>') +
      '</div>' +
      '<div class="my-lock-hero">' +
        '<div class="my-lock-clock">' + clockText() + '</div>' +
        '<div class="my-lock-name">' + esc(myName(l)) + '</div>' +
        (l.quote ? '<p class="my-lock-quote">' + esc(l.quote) + '</p>' : '') +
      '</div>' +
      '<div class="my-lock-notifs">' + notifHtml(l) + '</div>' +
      '<div class="my-lock-bottom">' +
        '<div class="my-lock-acts">' +
          (l.quick ? '<button class="my-lock-round" type="button" data-ml-app="camera" aria-label="相机"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 8.4h3l1.4-2h6.8l1.4 2h3a1.4 1.4 0 0 1 1.4 1.4v7.4a1.4 1.4 0 0 1-1.4 1.4H3.6a1.4 1.4 0 0 1-1.4-1.4V9.8a1.4 1.4 0 0 1 1.4-1.4z"/><circle cx="12" cy="13.4" r="3.2"/></svg></button>' : '') +
          '<button class="my-lock-unlock" type="button" data-ml-unlock><i></i><span>上滑解锁</span></button>' +
          (l.quick ? '<button class="my-lock-round" type="button" data-ml-app="album" aria-label="相册"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.4"/><path d="M5 17l5-5 3 3 2-2 4 4"/></svg></button>' : '') +
        '</div>' +
        '<div class="my-lock-peek">' + (gated ? '上滑或点按钮，输入密码解锁' : '轻轻上滑，回到桌面') + '</div>' +
      '</div>' +
      '<div class="my-lock-pass" hidden data-mlp>' +
        '<div class="mlp-card">' +
          '<b class="mlp-title" data-mlp-title>输入锁屏密码</b>' +
          '<div class="mlp-dots" data-mlp-dots></div>' +
          '<div class="mlp-pad" data-mlp-pad></div>' +
          '<button class="mlp-forgot" type="button" data-mlp-forgot>忘记密码？</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(el);
    preview = el;
    applyWallBg(el.querySelector('.my-lock-wall'), wall);

    const clock = el.querySelector('.my-lock-clock');
    previewTimer = setInterval(function () {
      if (!preview) return;
      clock.textContent = clockText();
      const dt = preview.querySelector('.my-lock-date');
      if (dt) dt.textContent = dateText();
    }, 10000);

    let y0 = null;
    el.addEventListener('pointerdown', function (e) { y0 = e.clientY; });
    el.addEventListener('pointerup', function (e) {
      if (y0 != null && y0 - e.clientY > 56) { gated ? openPass() : closePreview(); }
      y0 = null;
    });
    el.addEventListener('pointercancel', function () { y0 = null; });
    el.addEventListener('click', function (e) {
      const key = e.target.closest('[data-mlp-key]');
      if (key) { passKey(key.dataset.mlpKey); return; }
      if (e.target.closest('[data-mlp-del]')) { passDel(); return; }
      if (e.target.closest('[data-mlp-forgot]')) {
        passMode = passMode === 'beta' ? 'lock' : 'beta';
        passBuf = '';
        paintPass();
        return;
      }
      if (e.target.closest('[data-ml-unlock]') || e.target.closest('.my-lock-x')) {
        gated ? openPass() : closePreview();
        return;
      }
      const app = e.target.closest('[data-ml-app]');
      if (app) {
        const id = app.dataset.mlApp;
        closePreview();
        setTimeout(function () { H.openApp(id); }, 120);
      }
    });
    document.addEventListener('keydown', onKey);
    setTimeout(function () {
      const b = el.querySelector('[data-ml-unlock]');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }, 30);
  }

  /* ---------------- 密码门 ---------------- */
  function passLen() { return passMode === 'beta' ? BETA_CODE.length : previewPass.length; }
  function passPadHtml() {
    const del = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 5.5H9.5L3 12l6.5 6.5H20a1.5 1.5 0 0 0 1.5-1.5V7A1.5 1.5 0 0 0 20 5.5z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';
    let h = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) {
      h += '<button class="mlp-key" type="button" data-mlp-key="' + n + '">' + n + '</button>';
    });
    h += '<button class="mlp-key ghost" type="button" tabindex="-1"></button>';
    h += '<button class="mlp-key" type="button" data-mlp-key="0">0</button>';
    h += '<button class="mlp-key" type="button" data-mlp-del aria-label="删除">' + del + '</button>';
    return h;
  }
  function openPass() {
    if (!preview || !previewPass) return;
    passMode = 'lock';
    passBuf = '';
    const ov = preview.querySelector('[data-mlp]');
    if (!ov) return;
    ov.querySelector('[data-mlp-pad]').innerHTML = passPadHtml();
    paintPass();
    ov.hidden = false;
  }
  function paintPass() {
    if (!preview) return;
    const ov = preview.querySelector('[data-mlp]');
    if (!ov) return;
    ov.querySelector('[data-mlp-title]').textContent = passMode === 'beta' ? '输入内测口令' : '输入锁屏密码';
    ov.querySelector('[data-mlp-forgot]').textContent = passMode === 'beta' ? '改用锁屏密码' : '忘记密码？';
    const dots = ov.querySelector('[data-mlp-dots]');
    let h = '';
    for (let i = 0; i < passLen(); i++) {
      h += '<i' + (i < passBuf.length ? ' class="full"' : '') + '></i>';
    }
    dots.innerHTML = h;
  }
  function passKey(d) {
    if (!preview || passBuf.length >= passLen()) return;
    passBuf += String(d);
    paintPass();
    if (passBuf.length === passLen()) setTimeout(checkPass, 180);
  }
  function passDel() {
    if (!preview) return;
    passBuf = passBuf.slice(0, -1);
    paintPass();
  }
  function checkPass() {
    const ok = passBuf === (passMode === 'beta' ? BETA_CODE : previewPass);
    if (ok) {
      const forced = passMode === 'beta';
      closePreview();
      toast(forced ? '内测口令已强制解锁' : '已解锁');
      return;
    }
    if (!preview) return;
    const dots = preview.querySelector('[data-mlp-dots]');
    if (dots) dots.classList.add('err');
    setTimeout(function () {
      passBuf = '';
      paintPass();
    }, 420);
  }
  function onKey(e) {
    if (!preview) return;
    const ov = preview.querySelector('[data-mlp]');
    if (ov && !ov.hidden) {
      if (/^[0-9]$/.test(e.key)) { passKey(e.key); return; }
      if (e.key === 'Backspace') { e.preventDefault(); passDel(); return; }
      if (e.key === 'Escape') { ov.hidden = true; passBuf = ''; }
      return;
    }
    if (previewPass) return;
    if (e.key === 'Escape') closePreview();
  }
  function closePreview() {
    document.removeEventListener('keydown', onKey);
    if (previewTimer) { clearInterval(previewTimer); previewTimer = null; }
    if (preview) { preview.remove(); preview = null; }
    previewPass = '';
    passMode = 'lock';
    passBuf = '';
  }

  /* ---------------- 设计页 ---------------- */
  function wallSwatches(l) {
    const cur = wallOf(l);
    const list = WALLS.map(function (w) {
      return '<button class="my-wall' + (w.dark ? ' dark' : '') + (l.wall === w.id ? ' on' : '') + '" type="button" data-lk-wall="' + w.id + '" style="background-image:' + w.css + '" aria-label="' + w.name + '"><span>' + w.name + '</span></button>';
    });
    if (l.custom) {
      list.push('<button class="my-wall dark' + (l.wall === 'custom' ? ' on' : '') + '" type="button" data-lk-wall="custom" style="background-image:' + esc(cur.css) + '" aria-label="我的图"><span>我的图</span></button>');
    }
    return '<div class="my-wall-grid">' + list.join('') + '</div>';
  }

  function buildLock(el) {
    const sc = el.scrollTop || 0;
    const l = L();
    const wall = wallOf(l);
    el.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'yg-page pg-lock';
    el.appendChild(root);

    root.innerHTML = '<div class="rp-sec yg-sec">' +
      H.hero('MY LOCK', '我的锁屏', '给自己的锁屏：选壁纸、调时钟、写一句话。点「预览锁屏」看效果，上滑回到桌面。') +

      '<div class="rp-group"><h4 class="rp-gt"><span>01</span>壁纸</h4>' +
        '<div class="rp-card">' +
          wallSwatches(l) +
          '<div class="id-acts" style="margin-top:10px">' +
            '<button class="id-btn" type="button" data-lk-act="upload">上传壁纸</button>' +
            '<button class="id-btn ghost" type="button" data-lk-act="reset-wall">恢复默认</button>' +
          '</div>' +
          '<p class="rp-hint">当前：' + esc(wall.name) + '。上传的图会压到 1400px、存在本机。</p>' +
          '<input type="file" accept="image/*" data-lk-file class="x-file-off" tabindex="-1" aria-hidden="true">' +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>02</span>时钟</h4>' +
        '<div class="rp-card">' +
          '<div class="rp-seg" data-lk-seg="font">' +
            '<button type="button" data-v="serif"' + (l.font === 'serif' ? ' class="on"' : '') + '>衬线</button>' +
            '<button type="button" data-v="sans"' + (l.font === 'sans' ? ' class="on"' : '') + '>无衬线</button>' +
          '</div>' +
          '<div class="rp-seg" data-lk-seg="size" style="margin-top:8px">' +
            '<button type="button" data-v="64"' + (String(l.size) === '64' ? ' class="on"' : '') + '>小</button>' +
            '<button type="button" data-v="76"' + (String(l.size) === '76' ? ' class="on"' : '') + '>中</button>' +
            '<button type="button" data-v="90"' + (String(l.size) === '90' ? ' class="on"' : '') + '>大</button>' +
          '</div>' +
          '<div class="rp-line"><span class="rp-k">显示日期<small>时钟上方那行</small></span>' +
            '<button class="rp-switch' + (l.date ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (l.date ? 'true' : 'false') + '" data-lk-switch="date"><i></i></button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>03</span>文案</h4>' +
        '<div class="rp-card">' +
          '<label class="id-field"><span>锁屏名<small>显示在时钟下面，留空就用「我的手机」</small></span>' +
            '<input class="id-input" type="search" maxlength="16" data-lk-text="name" value="' + esc(l.name) + '" placeholder="我的手机"></label>' +
          '<label class="id-field" style="margin-top:10px"><span>一句话<small>最多 40 字，留空就不显示</small></span>' +
            '<input class="id-input" type="search" maxlength="40" data-lk-text="quote" value="' + esc(l.quote) + '" placeholder="慢一点，也没关系。"></label>' +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>04</span>显示</h4>' +
        '<div class="rp-card">' +
          '<div class="rp-line"><span class="rp-k">消息通知<small>锁屏上显示 TA 最近三条</small></span>' +
            '<button class="rp-switch' + (l.notif ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (l.notif ? 'true' : 'false') + '" data-lk-switch="notif"><i></i></button></div>' +
          '<div class="rp-line"><span class="rp-k">底部快捷键<small>相机与相册两枚圆钮</small></span>' +
            '<button class="rp-switch' + (l.quick ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (l.quick ? 'true' : 'false') + '" data-lk-switch="quick"><i></i></button></div>' +
          '<div class="rp-line"><span class="rp-k">深色壁纸用浅色字<small>只对你上传的图生效</small></span>' +
            '<button class="rp-switch' + (l.lightText ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (l.lightText ? 'true' : 'false') + '" data-lk-switch="lightText"><i></i></button></div>' +
        '</div>' +
      '</div>' +

      '<div class="rp-group"><h4 class="rp-gt"><span>05</span>密码</h4>' +
        '<div class="rp-card">' +
          '<div class="rp-line" style="margin-top:2px"><span class="rp-k">锁屏密码<small>' + (l.pass ? '已设置 · 上滑解锁要先输密码' : '4 位数字；忘记时可用内测口令强制解锁') + '</small></span>' +
            '<div class="id-acts" style="margin:0">' +
              '<button class="id-btn" type="button" data-lk-act="pass-edit">' + (l.pass ? '修改密码' : '设置密码') + '</button>' +
              (l.pass ? '<button class="id-btn ghost" type="button" data-lk-act="pass-clear">清除</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="lk-pass-edit" hidden>' +
            '<label class="id-field" style="margin-top:12px"><span>4 位数字<small>忘记时可用内测口令强制解锁</small></span>' +
              '<input class="id-input" type="search" data-mask inputmode="numeric" maxlength="4" data-lk-newpass placeholder="····"></label>' +
            '<label class="id-field" style="margin-top:10px"><span>再输一次确认</span>' +
              '<input class="id-input" type="search" data-mask inputmode="numeric" maxlength="4" data-lk-newpass2 placeholder="····"></label>' +
            '<div class="id-acts" style="margin-top:10px">' +
              '<button class="id-btn" type="button" data-lk-act="pass-save">保存密码</button>' +
              '<button class="id-btn ghost" type="button" data-lk-act="pass-cancel">取消</button>' +
            '</div>' +
          '</div>' +
          '<p class="rp-hint">设密码后，预览 / 立刻锁屏时上滑要先输密码，右上角 × 也会藏起来；忘记密码就点「忘记密码」输内测口令强制打开。</p>' +
        '</div>' +
      '</div>' +

      '<div class="rp-card"' + '' + '>' +
        '<div class="id-acts" style="margin:0"><button class="id-btn" type="button" data-lk-act="preview">预览锁屏</button>' +
        '<button class="id-btn ghost" type="button" data-lk-act="now">立刻锁屏</button></div>' +
        '<p class="rp-hint">「立刻锁屏」会直接盖上预览；上滑、点「上滑解锁」或按 Esc 回到桌面。</p>' +
      '</div>' +
    '</div>';

    const customWallBtn = root.querySelector('[data-lk-wall="custom"]');
    if (customWallBtn && wall.ref) applyWallBg(customWallBtn, wall);

    const file = root.querySelector('[data-lk-file]');
    file.addEventListener('change', function () {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      readWall(f, el);
    });

    let saveTimer = null;
    const pending = {};
    root.addEventListener('input', function (e) {
      const input = e.target.closest('[data-lk-text]');
      if (!input) return;
      pending[input.dataset.lkText] = input.value;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        const next = L();
        Object.keys(pending).forEach(function (k) { next[k] = pending[k]; delete pending[k]; });
        save(next);
      }, 180);
    });

    root.addEventListener('click', function (e) {
      const wallBtn = e.target.closest('[data-lk-wall]');
      if (wallBtn) {
        const next = L();
        next.wall = wallBtn.dataset.lkWall;
        save(next);
        buildLock(el);
        return;
      }
      const seg = e.target.closest('[data-lk-seg] button');
      if (seg) {
        const key = seg.parentElement.dataset.lkSeg;
        const next = L();
        next[key] = key === 'size' ? Number(seg.dataset.v) : seg.dataset.v;
        save(next);
        seg.parentElement.querySelectorAll('button').forEach(function (b) {
          b.classList.toggle('on', b === seg);
        });
        return;
      }
      const sw = e.target.closest('[data-lk-switch]');
      if (sw) {
        const key = sw.dataset.lkSwitch;
        const next = L();
        next[key] = !next[key];
        save(next);
        sw.classList.toggle('on', next[key]);
        sw.setAttribute('aria-checked', next[key] ? 'true' : 'false');
        return;
      }
      const act = e.target.closest('[data-lk-act]');
      if (!act) return;
      if (act.dataset.lkAct === 'preview' || act.dataset.lkAct === 'now') openPreview();
      if (act.dataset.lkAct === 'upload') file.click();
      if (act.dataset.lkAct === 'reset-wall') {
        const next = L();
        next.wall = 'paper';
        save(next);
        buildLock(el);
        toast('壁纸已恢复纸白');
      }
      if (act.dataset.lkAct === 'pass-edit') {
        const card = act.closest('.rp-card');
        const ed = card.querySelector('.lk-pass-edit');
        if (ed) {
          ed.hidden = !ed.hidden;
          if (!ed.hidden) { const i = ed.querySelector('[data-lk-newpass]'); if (i) i.focus(); }
        }
      }
      if (act.dataset.lkAct === 'pass-cancel') {
        const ed = act.closest('.rp-card').querySelector('.lk-pass-edit');
        if (ed) { ed.hidden = true; ed.querySelectorAll('input').forEach(function (i) { i.value = ''; }); }
      }
      if (act.dataset.lkAct === 'pass-clear') {
        const next = L();
        next.pass = '';
        save(next);
        buildLock(el);
        toast('密码已清除，上滑直接解锁');
      }
      if (act.dataset.lkAct === 'pass-save') {
        const card = act.closest('.rp-card');
        const a = (card.querySelector('[data-lk-newpass]') || {}).value || '';
        const b = (card.querySelector('[data-lk-newpass2]') || {}).value || '';
        if (!/^\d{4}$/.test(a.trim())) { toast('请输入 4 位数字'); return; }
        if (a.trim() !== b.trim()) { toast('两次输入不一样，再试一次'); return; }
        const next = L();
        next.pass = a.trim();
        save(next);
        buildLock(el);
        toast('锁屏密码已设置');
      }
    });

    el.scrollTop = sc;
  }

  function readWall(file, el) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|gif|webp|bmp|heic|heif|avif|svg)$/i.test(file.name || '')) { toast('选一张图片'); return; }
    if (file.size > 25e6) { toast('图片太大了，请选 25MB 以内的'); return; }
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        try { cv.getContext('2d').drawImage(img, 0, 0, w, h); } catch (e) {}
        let data = '';
        try { data = cv.toDataURL('image/jpeg', 0.85); } catch (e) {}
        if (!data) data = String(reader.result || '');
        const M = Y.store && Y.store.media;
        if (!M) { toast('本机存储不可用'); return; }
        M.put('lock-wall-' + Date.now(), data).then(function (ref) {
          const next = L();
          next.custom = ref;
          next.wall = 'custom';
          save(next);
          buildLock(el);
          toast('壁纸已换上');
        }, function () { toast('这张图存不下，换一张小一点的'); });
      };
      img.onerror = function () { toast('这张图读不出来，换一张'); };
      img.src = String(reader.result || '');
    };
    reader.onerror = function () { toast('这个文件读不出来'); };
    reader.readAsDataURL(file);
  }

  H.register('lockscreen', { title: '我的锁屏', build: buildLock });

  window.YanioLock = {
    open: openPreview,
    close: closePreview,
    isOpen: function () { return !!preview; }
  };
})();
