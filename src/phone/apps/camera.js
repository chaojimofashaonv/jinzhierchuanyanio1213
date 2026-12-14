/* yanio · 梦角的手机应用：相机
   和桌面相机一样用同一个摄像头；iframe 没权限时用桌面相机补拍，再不行用模拟取景。
   拍到的照片只存进梦角手机的相册；可以分享给梦女，照片会进到梦女的聊天里。 */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const PD = Y.phoneData;
  const H = Y.phoneAppsShared;
  const esc = H.esc;

  let stream = null;
  let facing = 'environment';
  let live = false;
  let mode = 'live';        // live | sim
  let shooting = false;
  let shot = null;          // { src, ref, saved, shared }

  const SIM_TONES = [
    ['#f4efe4', '#d9cdb7', '#8b7a5e', '#4e4332', '#fff8e7'],
    ['#e8eef0', '#c2d1d5', '#7e9499', '#46595e', '#fbfeff'],
    ['#f3ecec', '#ddc6c8', '#a38184', '#5d4345', '#fff7f7'],
    ['#eef1ea', '#cbd6c6', '#879882', '#4c5b47', '#fbfdf9']
  ];

  function stopStream() {
    if (stream) {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      stream = null;
    }
    live = false;
  }

  function frameIsBlack(video) {
    try {
      var c = document.createElement('canvas');
      c.width = 24; c.height = 24;
      var x = c.getContext('2d');
      x.drawImage(video, 0, 0, 24, 24);
      var d = x.getImageData(0, 0, 24, 24).data;
      var sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
      return sum / (24 * 24 * 3) < 7;
    } catch (e) { return false; }
  }

  function setTip(root, text) {
    const tip = root.querySelector('#pcam-tip');
    if (tip) tip.textContent = text;
  }

  function modeLabel(root) {
    const btn = root.querySelector('[data-cam-mode]');
    if (btn) btn.textContent = mode === 'live' ? '模拟' : '用摄像头';
  }

  function showSim(root, text) {
    live = false;
    const stage = root.querySelector('#pcam-stage');
    if (stage) stage.classList.add('sim');
    setTip(root, text || '模拟取景 · 轻点快门');
    modeLabel(root);
  }

  async function start(ctx, root) {
    stopStream();
    const video = root.querySelector('#pcam-video');
    if (!video) return;
    const stage = root.querySelector('#pcam-stage');
    if (stage) stage.classList.add('sim');      // 先显示模拟画面，不要黑屏
    modeLabel(root);

    if (mode !== 'live') { showSim(root, '模拟取景 · 轻点快门'); return; }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      mode = 'sim';
      showSim(root, '这台设备没有摄像头 · 模拟取景');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing === 'user' ? 'user' : { ideal: 'environment' } },
        audio: false
      });
      if (!video.isConnected) { stopStream(); return; }
      video.srcObject = stream;
      await video.play();
      if (!video.isConnected) { stopStream(); return; }
      video.classList.add('on');
      live = true;
      if (stage) stage.classList.remove('sim');
      setTip(root, '轻点快门');
      modeLabel(root);
      /* 摄像头被挡住 / 画面全黑时，自动切到模拟取景，别让人以为相机坏了 */
      await new Promise(function (r) { setTimeout(r, 260); });
      if (!video.isConnected) { stopStream(); return; }
      if (frameIsBlack(video)) {
        mode = 'sim';
        stopStream();
        video.classList.remove('on');
        showSim(root, '摄像头画面是黑的 · 已切到模拟取景');
      }
    } catch (e) {
      mode = 'sim';
      showSim(root, '没有摄像头权限 · 模拟取景');
    }
  }

  /* 通过桌面（顶层页面）用一次原相机，绕过 iframe 的权限限制 */
  function parentSnap() {
    return new Promise((resolve) => {
      if (window.parent === window) return resolve('');
      const id = 'pcs' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      let done = false;
      function onMsg(e) {
        const d = e.data;
        if (!d || d.type !== 'yanio:phone-cam:result' || d.id !== id) return;
        done = true;
        window.removeEventListener('message', onMsg);
        resolve(d.dataUrl || '');
      }
      window.addEventListener('message', onMsg);
      try {
        window.parent.postMessage({ type: 'yanio:phone-cam', id: id, facing: facing }, '*');
      } catch (e) { resolve(''); return; }
      setTimeout(() => {
        if (done) return;
        done = true;
        window.removeEventListener('message', onMsg);
        resolve('');
      }, 4200);
    });
  }

  function drawSim(canvas) {
    const W = 720, Hh = 960;
    canvas.width = W;
    canvas.height = Hh;
    const c = canvas.getContext('2d');
    const p = SIM_TONES[Math.floor(Math.random() * SIM_TONES.length)];
    const sky = c.createLinearGradient(0, 0, 0, Hh);
    sky.addColorStop(0, p[0]);
    sky.addColorStop(1, p[1]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, Hh);
    c.beginPath();
    c.fillStyle = p[4];
    c.globalAlpha = .82;
    c.arc(W * (.58 + Math.random() * .2), Hh * .18, 62 + Math.random() * 22, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    const layers = [
      { y: .56, amp: .1, color: p[2], alpha: .38 },
      { y: .68, amp: .08, color: p[3], alpha: .55 },
      { y: .82, amp: .06, color: p[3], alpha: .82 }
    ];
    layers.forEach((L, idx) => {
      c.beginPath();
      c.moveTo(0, Hh * L.y);
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const x = W * i / steps;
        const y = Hh * (L.y + (i % 2 ? -L.amp : L.amp * .5) * (.7 + Math.random() * .6));
        c.quadraticCurveTo(x - W / steps / 2, y + (idx + 1) * 8, x, y);
      }
      c.lineTo(W, Hh);
      c.lineTo(0, Hh);
      c.closePath();
      c.fillStyle = L.color;
      c.globalAlpha = L.alpha;
      c.fill();
    });
    c.globalAlpha = 1;
    for (let i = 0; i < 900; i++) {
      c.fillStyle = 'rgba(255,255,255,' + (Math.random() * .05) + ')';
      c.fillRect(Math.random() * W, Math.random() * Hh, 1.5, 1.5);
    }
  }

  async function shoot(root, ctx, rerender) {
    if (shooting) return;
    shooting = true;
    const video = root.querySelector('#pcam-video');
    const stage = root.querySelector('#pcam-stage');
    if (stage) {
      stage.classList.add('flash');
      setTimeout(() => stage.classList.remove('flash'), 220);
    }
    let dataUrl = '';
    if (live && video && video.videoWidth) {
      const canvas = document.createElement('canvas');
      const w = Math.min(1200, video.videoWidth);
      const scale = w / video.videoWidth;
      canvas.width = w;
      canvas.height = Math.round(video.videoHeight * scale);
      const c = canvas.getContext('2d');
      if (facing === 'user') { c.translate(canvas.width, 0); c.scale(-1, 1); }
      c.drawImage(video, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', .88);
    } else {
      setTip(root, '正在用相机拍…');
      dataUrl = await parentSnap();
      if (!dataUrl) {
        const canvas = document.createElement('canvas');
        drawSim(canvas);
        dataUrl = canvas.toDataURL('image/jpeg', .88);
      }
    }
    shot = { src: dataUrl, ref: '', saved: false, shared: false };
    stopStream();
    ctx.view = 'review';
    shooting = false;
    rerender();
  }

  function importShot(root, ctx, rerender, file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      shot = { src: String(reader.result || ''), ref: '', saved: false, shared: false };
      stopStream();
      ctx.view = 'review';
      rerender();
    };
    reader.readAsDataURL(file);
  }

  async function persist() {
    if (!shot) return '';
    if (shot.ref) return shot.ref;
    let ref = shot.src;
    try {
      ref = await Y.store.media.put('ta-cam-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), shot.src);
    } catch (e) {}
    shot.ref = ref;
    return ref;
  }

  function addToAlbum(d, ref) {
    if (!shot || shot.saved) return;
    d.photos.push({
      id: U.uid('ph'),
      album: '日常',
      name: '刚拍的',
      note: '梦角用手机拍的',
      at: Date.now(),
      art: U.hash(ref + Date.now()) % 997,
      ref: String(ref).indexOf('mref:') === 0 ? ref : '',
      src: String(ref).indexOf('mref:') === 0 ? '' : ref,
      fromCam: 1
    });
    PD.save();
    shot.saved = true;
  }

  async function saveShot(d, rerender) {
    if (!shot || shot.saved) return;
    const ref = await persist();
    addToAlbum(d, ref);
    U.toast('已存进梦角的相册');
    rerender();
  }

  async function shareShot(d, rerender) {
    if (!shot || shot.shared) return;
    const ref = await persist();
    addToAlbum(d, ref);
    try {
      Y.chat.push({ from: 'ta', kind: 'pic', img: ref, text: '刚拍的，给你看看', fav: false, taFav: 0 });
    } catch (e) {}
    shot.shared = true;
    U.toast('已分享 · 去聊天里可以存进你的相册');
    rerender();
  }

  function topbar(right) {
    return '<header class="pcam-top">' +
      '<button class="pcam-back" type="button" data-app-back aria-label="返回">‹</button>' +
      '<b>相机</b>' +
      (right || '<span class="pcam-top-space" aria-hidden="true"></span>') +
      '</header>';
  }

  function stageHtml() {
    return topbar('<button class="pcam-mode" type="button" data-cam-mode>模拟</button>') +
      '<div class="pcam-stage sim" id="pcam-stage">' +
      '<video id="pcam-video" playsinline autoplay muted></video>' +
      '<div class="pcam-sim" aria-hidden="true"><i></i><b></b><em></em></div>' +
      '<div class="pcam-grid" aria-hidden="true"></div>' +
      '<div class="pcam-tip" id="pcam-tip">模拟取景 · 正在打开摄像头…</div>' +
      '</div>' +
      '<div class="pcam-bar">' +
      '<button class="pcam-flip" type="button" data-cam-flip aria-label="切换摄像头">↺</button>' +
      '<button class="pcam-shutter" type="button" data-cam-shot aria-label="拍照"><i></i></button>' +
      '<button class="pcam-import" type="button" data-cam-import aria-label="从图片导入">▣</button>' +
      '</div>' +
      '<input type="file" id="pcam-file" accept="image/*" hidden>' +
      '<p class="pcam-note">照片只会存进梦角手机的相册；想给你看，就分享到你的聊天。</p>';
  }

  function reviewHtml() {
    return topbar('<span class="pcam-top-space" aria-hidden="true"></span>') +
      '<div class="pcam-review">' +
      '<div class="pcam-shot"><img src="' + esc(shot.src) + '" alt="刚拍的照片"></div>' +
      '<div class="pcam-review-bar">' +
      '<button class="pcam-retake" type="button" data-cam-retake>重拍</button>' +
      '<button class="pcam-save' + (shot.saved ? ' done' : '') + '" type="button" data-cam-save>' + (shot.saved ? '已存进相册' : '存进梦角的相册') + '</button>' +
      '<button class="pcam-share' + (shot.shared ? ' done' : '') + '" type="button" data-cam-share>' + (shot.shared ? '已分享' : '分享给我') + '</button>' +
      '</div>' +
      '<p class="pcam-note">分享后会出现在你的聊天里。回到你的视角，长按照片就能存进你的相册。</p>' +
      '</div>';
  }

  Y.phoneApps.register('camera', {
    render(ctx, d) {
      if (ctx.view === 'review' && shot) return { bare: true, title: '相机', body: reviewHtml() };
      if (ctx.view !== 'review') shot = null;
      return { bare: true, title: '相机', body: stageHtml() };
    },

    bind(ctx, root, rerender, d) {
      if (ctx.view === 'review') {
        stopStream();
        const retake = root.querySelector('[data-cam-retake]');
        if (retake) retake.addEventListener('click', () => {
          shot = null;
          ctx.view = '';
          rerender();
        });
        const save = root.querySelector('[data-cam-save]');
        if (save) save.addEventListener('click', () => saveShot(d, rerender));
        const share = root.querySelector('[data-cam-share]');
        if (share) share.addEventListener('click', () => shareShot(d, rerender));
        return;
      }
      const shutter = root.querySelector('[data-cam-shot]');
      if (shutter) shutter.addEventListener('click', () => shoot(root, ctx, rerender));
      const flip = root.querySelector('[data-cam-flip]');
      if (flip) flip.addEventListener('click', () => {
        facing = facing === 'environment' ? 'user' : 'environment';
        stopStream();
        if (mode === 'live') start(ctx, root);
      });
      const modeBtn = root.querySelector('[data-cam-mode]');
      if (modeBtn) modeBtn.addEventListener('click', () => {
        if (mode === 'live') {
          mode = 'sim';
          stopStream();
          const video = root.querySelector('#pcam-video');
          if (video) video.classList.remove('on');
          showSim(root, '模拟取景 · 轻点快门');
        } else {
          mode = 'live';
          start(ctx, root);
        }
      });
      const importBtn = root.querySelector('[data-cam-import]');
      const file = root.querySelector('#pcam-file');
      if (importBtn && file) {
        importBtn.addEventListener('click', () => file.click());
        file.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          e.target.value = '';
          importShot(root, ctx, rerender, f);
        });
      }
      start(ctx, root);
    },

    stop() {
      stopStream();
      mode = 'live';
    }
  });
})();
