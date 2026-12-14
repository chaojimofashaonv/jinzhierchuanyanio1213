/* yanio · TA 的手机应用：相册 */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const A = Y.art;
  const PD = Y.phoneData;
  const M = Y.materials;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty, photoArt = H.photoArt, photosAll = H.photosAll;

  function inAlbum(all, name) {
    if (name === '最近照片') return all;
    if (name === '收藏') return all.filter((p) => p.like);
    if (name === '隐藏') return all.filter((p) => p.album === '隐藏' || p.hidden);
    return all.filter((p) => p.album === name);
  }

  Y.phoneApps.register('album', {
    render(ctx, d) {
      const all = photosAll(d);
      if (ctx.view === 'photo' && ctx.photo) {
        const p = all.find((x) => x.id === ctx.photo);
        if (p) return { title: '照片', sub: p.album || '', body: photoViewer(p) };
      }
      const albums = ['最近照片', '日常', '风景', '食物', '有趣的东西', '人物', '截图', '收藏', '隐藏'];
      if (ctx.album) {
        const key = ctx.album;
        const list = inAlbum(all, key);
        return {
          title: key,
          sub: list.length + ' 张',
          right: '<button class="app-action" type="button" data-album-card>字卡 +1</button>',
          body: list.length
            ? '<div class="photo-grid">' + list.map((p) => '<button class="photo-cell" type="button" data-photo="' + esc(p.id) + '">' + photoArt(p) +
              (p.album === '隐藏' || p.hidden ? '<span class="lockmark">' + A.icon('lock') + '</span>' : '') + '</button>').join('') + '</div>'
            : empty('这个相册还空着')
        };
      }
      const cards = albums.map((name) => {
        const list = inAlbum(all, name);
        const cover = list[0];
        return '<button class="album-card" type="button" data-album="' + esc(name) + '">' +
          (cover ? photoArt(cover) : '<i class="album-ph"></i>') +
          '<span>' + esc(name) + '<i>' + list.length + ' 张</i></span></button>';
      }).join('');
      return { title: '相册', sub: all.length + ' 张照片', right: '<button class="app-action" type="button" data-album-card>字卡 +1</button>', body: '<div class="album-grid">' + cards + '</div>' };
    },

    bind(ctx, root, rerender, d) {
      root.querySelectorAll('[data-album]').forEach((b) => b.addEventListener('click', () => {
        ctx.album = b.dataset.album;
        rerender();
      }));
      root.querySelectorAll('[data-photo]').forEach((b) => b.addEventListener('click', () => {
        ctx.photo = b.dataset.photo;
        ctx.view = 'photo';
        rerender();
      }));
      const close = root.querySelector('[data-photo-close]');
      if (close) close.addEventListener('click', () => { ctx.view = ''; ctx.photo = ''; rerender(); });
      const wrap = root.closest('.app-wrap') || root.parentElement || root;
      const add = wrap.querySelector('[data-album-card]');
      if (add) add.addEventListener('click', () => addCardPhoto(PD.get(), rerender));

      if (ctx.view === 'photo') {
        const p = photosAll(PD.get()).find((x) => x.id === ctx.photo);
        const fwd = root.querySelector('[data-photo-forward]');
        if (fwd) fwd.addEventListener('click', () => forwardPhoto(p));
        const mine = root.querySelector('[data-photo-mine]');
        if (mine) mine.addEventListener('click', () => saveToMyAlbum(p));
        const file = root.querySelector('[data-photo-file]');
        if (file) file.addEventListener('click', () => savePhotoFile(p));
      }
    }
  });

  /* 从字卡库里抽一张照片进来：相册里「字卡 +1」 */
  function addCardPhoto(d, rerender) {
    const cats = ['日常', '风景', '食物', '有趣的东西', '人物'];
    const cat = cats[U.randInt(0, cats.length - 1)];
    let item = null;
    try {
      const pool = M.pool(d.id, 'photos.' + cat);
      if (pool.length) item = pool[U.randInt(0, pool.length - 1)];
    } catch (e) {}
    const name = item ? (item.text || item.title || '一张照片') : '一张照片';
    const raw = item && item.src ? String(item.src) : '';
    const isRef = raw.indexOf('mref:') === 0;
    d.photos.push({
      id: U.uid('ph'),
      album: cat,
      name: name,
      note: '从字卡里抽到的',
      at: Date.now(),
      art: U.hash(name + Date.now()) % 997,
      ref: isRef ? raw : '',
      src: isRef ? '' : raw,
      fromCard: 1
    });
    PD.save();
    U.toast('从字卡里加了一张照片 · ' + cat);
    rerender();
  }

  /* 相册里的这张图到底存的是引用还是内联 dataURL，统一取出来 */
  async function photoRaw(p) {
    const ref = String((p && (p.ref || p.src)) || '');
    if (!ref) return '';
    const M = Y.store && Y.store.media;
    if (ref.indexOf('mref:') === 0 && M && M.getRaw) {
      try { return await M.getRaw(M.nameFrom(ref)) || ''; } catch (e) { return ''; }
    }
    return ref;
  }
  /* 不重复存字节：dataURL 放进媒体库换成 mref，原来的引用原样复用 */
  async function photoRef(p) {
    const raw = String((p && (p.ref || p.src)) || '');
    if (!raw) return '';
    if (raw.indexOf('mref:') === 0 || !/^data:/.test(raw)) return raw;
    const M = Y.store && Y.store.media;
    try { if (M && M.put) return await M.put('ph-' + U.uid('x'), raw) || raw; } catch (e) {}
    return raw;
  }

  /* 转发给我：以 TA 的身份把这张图发进聊天，我在聊天里长按就能存 */
  async function forwardPhoto(p) {
    if (!p) return;
    const ref = await photoRef(p);
    if (!ref) { U.toast('这张图还没准备好，稍等一下'); return; }
    Y.chat.push({
      from: 'ta', kind: 'pic', img: ref,
      text: p.name && p.name !== '一张照片' ? p.name : '这张发给你', fav: false, taFav: 0
    });
    U.toast('已发到聊天 · 在聊天里能存进你的相册');
  }

  /* 存进我自己的相册：写桌面相册（yanio.glass.home.v1），顶层靠 storage 事件同步 */
  async function saveToMyAlbum(p) {
    if (!p) return;
    const ref = await photoRef(p);
    if (!ref) { U.toast('这张图还没准备好，稍等一下'); return; }
    const home = H.home();
    if (!Array.isArray(home.photos)) home.photos = [];
    const dup = home.photos.some((x) => x && (x.src === ref || x.ref === ref));
    if (dup) { U.toast('你的相册里已经有这张了'); return; }
    home.photos.unshift({
      id: U.uid('p'), src: ref,
      cap: p.name && p.name !== '一张照片' ? p.name : '从 TA 手机存的',
      cat: '', at: Date.now()
    });
    if (!H.saveHome(home)) { U.toast('空间不够，没存成功'); return; }
    U.toast('已存进你的桌面相册');
  }

  /* 点击保存：把图片真身下载到本机 */
  async function savePhotoFile(p) {
    if (!p) return;
    const raw = await photoRaw(p);
    if (!raw) { U.toast('这张图还没准备好，稍等一下'); return; }
    const name = String(p.name || '照片').replace(/[\\/:*?"<>|]/g, '').slice(0, 24) || '照片';
    const ext = raw.slice(0, 30).indexOf('svg') >= 0 ? 'svg' : (raw.slice(0, 22).indexOf('png') >= 0 ? 'png' : 'jpg');
    try {
      const a = document.createElement('a');
      a.href = raw;
      a.download = name + '.' + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      U.toast('已开始保存图片');
    } catch (e) { U.toast('这个浏览器不让直接下载'); }
  }

  function photoViewer(p) {
    return '<div class="viewer">' +
      '<button class="viewer-close" type="button" data-photo-close aria-label="关闭">×</button>' +
      '<div class="viewer-stage">' + photoArt(p) + '</div>' +
      '<div class="viewer-bar"><b>' + esc(p.name || '一张照片') + '</b><span>' + esc(p.note || '') + '</span><time>' + U.dateLabel(p.at, true) + ' · ' + esc(p.album || '') + '</time></div>' +
      '<div class="viewer-acts">' +
        '<button type="button" data-photo-forward>转发给我</button>' +
        '<button type="button" data-photo-mine>存进我的相册</button>' +
        '<button type="button" data-photo-file>保存图片</button>' +
      '</div>' +
      '</div>';
  }
})();
