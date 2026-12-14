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

    bind(ctx, root, rerender) {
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

  function photoViewer(p) {
    return '<div class="viewer">' +
      '<button class="viewer-close" type="button" data-photo-close aria-label="关闭">×</button>' +
      '<div class="viewer-stage">' + photoArt(p) + '</div>' +
      '<div class="viewer-bar"><b>' + esc(p.name || '一张照片') + '</b><span>' + esc(p.note || '') + '</span><time>' + U.dateLabel(p.at, true) + ' · ' + esc(p.album || '') + '</time></div>' +
      '</div>';
  }
})();
