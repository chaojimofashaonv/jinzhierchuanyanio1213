/* yanio · art + icons
   相册照片、歌封全部现场生成，不依赖任何图片文件。 */
(function () {
  const Y = window.Y;
  const U = Y.util;

  const A = {};

  const tones = [
    { sky: ['#f4f2ee', '#e4e0d9'], far: '#c9c3b8', mid: '#948d80', near: '#625c51', sun: '#fdfbf6', ink: '#4c4841' },
    { sky: ['#f1f4f4', '#dfe5e5'], far: '#c2cbcc', mid: '#8b9799', near: '#5c6769', sun: '#fbfdfd', ink: '#465052' },
    { sky: ['#f6f1e9', '#eadfd0'], far: '#d2bfa5', mid: '#a58d6c', near: '#6f5c42', sun: '#fff9ee', ink: '#55452f' },
    { sky: ['#f2f4f1', '#e2e7e0'], far: '#c3ccc0', mid: '#8d9a88', near: '#5d6859', sun: '#fcfdf9', ink: '#485242' },
    { sky: ['#f5f1f2', '#e8dedf'], far: '#ccbec0', mid: '#9a898b', near: '#675a5c', sun: '#fffafa', ink: '#4d4244' },
    { sky: ['#f3f3f3', '#e3e3e3'], far: '#c6c6c6', mid: '#8f8f8f', near: '#5e5e5e', sun: '#fdfdfd', ink: '#484848' }
  ];

  function grain(seed) {
    return '<filter id="g' + seed + '" x="-10%" y="-10%" width="120%" height="120%">' +
      '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>' +
      '<feColorMatrix type="saturate" values="0"/>' +
      '<feComponentTransfer><feFuncA type="linear" slope=".16"/></feComponentTransfer>' +
      '</filter>';
  }

  function frame(seed, body, extra, w, h) {
    const W = w || 400, H = h || 300;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="相册里的照片">' +
      '<defs>' + grain(seed) + (extra || '') + '</defs>' + body +
      '<rect width="' + W + '" height="' + H + '" filter="url(#g' + seed + ')" opacity=".5" fill="none"/></svg>';
  }

  function scene(seed) {
    const r = U.rand(seed || 1);
    const p = tones[seed % tones.length];
    const kind = seed % 8;
    const W = 400, H = 300;
    const sky = '<linearGradient id="s' + seed + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p.sky[0] + '"/><stop offset="1" stop-color="' + p.sky[1] + '"/></linearGradient>';
    const base = '<rect width="400" height="300" fill="url(#s' + seed + ')"/>';

    if (kind === 0) {
      const sx = 90 + r() * 220, sy = 52 + r() * 44, sr = 22 + r() * 10;
      return frame(seed, base +
        '<circle cx="' + sx + '" cy="' + sy + '" r="' + sr + '" fill="' + p.sun + '" opacity=".9"/>' +
        '<path d="M0 198 C 70 160, 128 176, 190 150 S 320 128, 400 158 V300 H0Z" fill="' + p.far + '"/>' +
        '<path d="M0 226 C 86 196, 148 214, 216 190 S 336 178, 400 196 V300 H0Z" fill="' + p.mid + '" opacity=".92"/>' +
        '<path d="M0 262 C 96 232, 170 256, 250 238 S 348 226, 400 240 V300 H0Z" fill="' + p.near + '"/>' +
        '<path d="M0 284 C 110 270, 210 288, 300 276 S 372 272, 400 278 V300 H0Z" fill="' + p.ink + '" opacity=".55"/>', sky);
    }
    if (kind === 1) {
      const hy = 150 + r() * 30;
      let lines = '';
      for (let i = 0; i < 9; i++) {
        const y = hy + 14 + i * 14;
        lines += '<path d="M' + (16 + r() * 60) + ' ' + y + ' q 60 ' + (3 + r() * 5) + ' 130 0 t 150 0" stroke="' + p.far + '" stroke-width="1.4" fill="none" opacity="' + (0.55 - i * 0.035) + '"/>';
      }
      return frame(seed, base +
        '<circle cx="' + (230 + r() * 90) + '" cy="' + (hy - 56) + '" r="20" fill="' + p.sun + '" opacity=".92"/>' +
        '<rect y="' + hy + '" width="400" height="' + (300 - hy) + '" fill="' + p.mid + '" opacity=".55"/>' +
        '<rect y="' + hy + '" width="400" height="300" fill="url(#s' + seed + ')" opacity=".18"/>' + lines +
        '<path d="M0 ' + (hy + 2) + ' H400" stroke="' + p.near + '" stroke-width="1" opacity=".5"/>', sky);
    }
    if (kind === 2) {
      const px = 226 + r() * 60, py = 196 + r() * 20;
      return frame(seed, base +
        '<rect x="42" y="26" width="316" height="248" rx="4" fill="' + p.far + '" opacity=".35"/>' +
        '<rect x="56" y="40" width="288" height="220" fill="' + p.sun + '" opacity=".72"/>' +
        '<rect x="56" y="40" width="288" height="220" fill="' + p.sky[0] + '" opacity=".28"/>' +
        '<path d="M200 40 V260 M56 150 H344" stroke="' + p.far + '" stroke-width="3" opacity=".7"/>' +
        '<path d="M86 224 q 20 -64 44 -78 q 8 50 -8 78 Z" fill="' + p.mid + '" opacity=".72"/>' +
        '<path d="M86 224 q -22 -34 -10 -56 q 30 12 26 56 Z" fill="' + p.near + '" opacity=".52"/>' +
        '<path d="M80 224 h50 l-6 34 h-38 Z" fill="' + p.near + '" opacity=".7"/>' +
        '<ellipse cx="' + px + '" cy="' + py + '" rx="26" ry="4" fill="' + p.near + '" opacity=".18"/>', sky);
    }
    if (kind === 3) {
      const cx = 176 + r() * 46;
      return frame(seed, '<rect width="400" height="300" fill="' + p.far + '"/>' +
        '<rect y="196" width="400" height="104" fill="' + p.mid + '" opacity=".4"/>' +
        '<ellipse cx="' + (cx + 26) + '" cy="' + (232 + r() * 10) + '" rx="86" ry="12" fill="' + p.ink + '" opacity=".14"/>' +
        '<path d="M' + (cx - 52) + ' 190 h104 l-12 40 h-80 Z" fill="' + p.sun + '"/>' +
        '<ellipse cx="' + cx + '" cy="190" rx="52" ry="12" fill="' + p.sun + '"/>' +
        '<ellipse cx="' + cx + '" cy="188" rx="43" ry="9" fill="' + p.near + '" opacity=".5"/>' +
        '<path d="M' + (cx - 52) + ' 196 q 50 20 104 0" stroke="' + p.mid + '" stroke-width="2" fill="none" opacity=".4"/>' +
        '<path d="M' + (cx + 52) + ' 192 q 26 0 26 12 t -24 12" stroke="' + p.sun + '" stroke-width="7" fill="none"/>' +
        '<path d="M' + (cx - 14) + ' 172 q -10 -18 0 -30 M' + (cx + 8) + ' 174 q 10 -20 0 -34" stroke="' + p.sun + '" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>', sky);
    }
    if (kind === 4) {
      let lamps = '';
      for (let i = 0; i < 3; i++) {
        const x = 60 + i * 120 + r() * 20;
        lamps += '<circle cx="' + x + '" cy="' + (84 + r() * 16) + '" r="10" fill="' + p.sun + '" opacity=".8"/>';
      }
      return frame(seed, base +
        '<rect y="196" width="400" height="104" fill="' + p.near + '"/>' +
        '<rect x="18" y="100" width="66" height="110" fill="' + p.mid + '" opacity=".8"/>' +
        '<rect x="98" y="72" width="54" height="138" fill="' + p.far + '" opacity=".8"/>' +
        '<rect x="166" y="120" width="76" height="90" fill="' + p.mid + '" opacity=".65"/>' +
        '<rect x="256" y="92" width="48" height="118" fill="' + p.far + '" opacity=".74"/>' +
        '<rect x="318" y="128" width="64" height="82" fill="' + p.mid + '" opacity=".6"/>' +
        lamps +
        '<path d="M0 218 H400" stroke="' + p.ink + '" stroke-width="1" opacity=".28"/>' +
        '<path d="M190 300 L286 214 M214 300 L300 214" stroke="' + p.far + '" stroke-width="2" opacity=".35"/>', sky);
    }
    if (kind === 5) {
      let dots = '';
      for (let i = 0; i < 44; i++) {
        dots += '<circle cx="' + (r() * 400).toFixed(1) + '" cy="' + (r() * 210).toFixed(1) + '" r="' + (0.8 + r() * 1.8).toFixed(1) + '" fill="#fff" opacity="' + (0.28 + r() * 0.5).toFixed(2) + '"/>';
      }
      return frame(seed, base + dots +
        '<path d="M0 214 C 90 184, 160 206, 240 186 S 344 176, 400 192 V300 H0Z" fill="' + p.far + '" opacity=".9"/>' +
        '<path d="M0 252 C 110 224, 196 246, 274 228 S 360 220, 400 232 V300 H0Z" fill="' + p.mid + '" opacity=".85"/>' +
        '<path d="M0 282 C 120 268, 214 282, 320 268 S 380 266, 400 270 V300 H0Z" fill="' + p.near + '"/>' +
        '<path d="M312 250 l-16 -54 l16 18 l16 -18 Z" fill="' + p.ink + '" opacity=".6"/>' +
        '<path d="M312 250 v22" stroke="' + p.ink + '" stroke-width="2" opacity=".55"/>', sky);
    }
    if (kind === 6) {
      const cx = 210 + r() * 30;
      return frame(seed, base +
        '<rect x="' + (cx - 52) + '" y="196" width="104" height="70" rx="8" fill="' + p.mid + '"/>' +
        '<rect x="' + (cx - 56) + '" y="190" width="112" height="14" rx="5" fill="' + p.near + '" opacity=".7"/>' +
        '<path d="M' + cx + ' 194 q -26 -58 -6 -96 q 26 42 14 96 Z" fill="' + p.near + '" opacity=".78"/>' +
        '<path d="M' + cx + ' 192 q 38 -34 66 -30 q -12 40 -60 52 Z" fill="' + p.ink + '" opacity=".55"/>' +
        '<path d="M' + cx + ' 192 q -44 -22 -66 -12 q 10 34 56 42 Z" fill="' + p.mid + '" opacity=".8"/>' +
        '<path d="M' + cx + ' 192 q 12 -66 -12 -104" stroke="' + p.ink + '" stroke-width="1.2" fill="none" opacity=".4"/>' +
        '<ellipse cx="' + cx + '" cy="268" rx="68" ry="6" fill="' + p.ink + '" opacity=".12"/>', sky);
    }
    /* cat by window */
    return frame(seed, '<rect width="400" height="300" fill="' + p.mid + '"/>' +
      '<rect x="34" y="24" width="300" height="214" fill="' + p.sun + '" opacity=".86"/>' +
      '<rect x="34" y="24" width="300" height="214" fill="' + p.sky[0] + '" opacity=".3"/>' +
      '<path d="M184 24 V238 M34 128 H334" stroke="' + p.far + '" stroke-width="3" opacity=".65"/>' +
      '<ellipse cx="200" cy="250" rx="80" ry="8" fill="' + p.ink + '" opacity=".16"/>' +
      '<path d="M168 250 q -4 -58 34 -66 q 38 8 34 66 Z" fill="' + p.ink + '" opacity=".82"/>' +
      '<path d="M190 186 q -8 -26 2 -34 q 10 10 8 34 Z" fill="' + p.ink + '" opacity=".82"/>' +
      '<path d="M214 186 q 8 -26 -2 -34 q -10 10 -8 34 Z" fill="' + p.ink + '" opacity=".82"/>' +
      '<path d="M234 248 q 26 -4 30 -26" stroke="' + p.ink + '" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '<circle cx="186" cy="200" r="1.6" fill="' + p.sun + '"/><circle cx="214" cy="200" r="1.6" fill="' + p.sun + '"/>', sky);
  }

  A.photo = function (seed, tone) {
    const s = Math.abs(Number(seed) || 1);
    return scene(s);
  };

  A.photoMarkup = function (seed, cls) {
    return '<span class="' + (cls || '') + ' art-wrap">' + scene(Math.abs(Number(seed) || 1)) + '</span>';
  };

  /* 方形封面 */
  A.cover = function (seed) {
    const s = Math.abs(Number(seed) || 1);
    const p = tones[s % tones.length];
    const r = U.rand(s + 77);
    const cx = 120 + r() * 160, cy = 120 + r() * 160, rad = 44 + r() * 52;
    return '<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="歌曲封面">' +
      '<defs><linearGradient id="c' + s + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + p.sky[0] + '"/><stop offset="1" stop-color="' + p.far + '"/></linearGradient>' + grain(s + 9) + '</defs>' +
      '<rect width="400" height="400" fill="url(#c' + s + ')"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" fill="none" stroke="' + p.near + '" stroke-width="1.6" opacity=".55"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rad * 0.62) + '" fill="' + p.mid + '" opacity=".35"/>' +
      '<path d="M0 ' + (250 + r() * 60) + ' H400" stroke="' + p.ink + '" stroke-width="1" opacity=".18"/>' +
      '<path d="M0 ' + (286 + r() * 30) + ' H400" stroke="' + p.ink + '" stroke-width="1" opacity=".12"/>' +
      '<rect width="400" height="400" filter="url(#g' + (s + 9) + ')" opacity=".55" fill="none"/></svg>';
  };

  A.wall = function (n) { return 'wall-' + (n || 1); };

  /* ---------------- 图标 ---------------- */
  const I = {
    chat: '<path d="M4.6 6.2h14.8v9.6H9.3L4.6 19z" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10h8M8 12.6h5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    album: '<rect x="3.8" y="5.4" width="16.4" height="13.2" rx="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="10" r="1.4" fill="none"/><path d="M4.6 16.6 9.6 12l3.1 2.8 2.6-2.2 4.1 4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    browser: '<circle cx="12" cy="12" r="8.4" fill="none"/><path d="M3.8 12h16.4M12 3.6c2.2 2.4 3.3 5.3 3.3 8.4s-1.1 6-3.3 8.4c-2.2-2.4-3.3-5.3-3.3-8.4s1.1-6 3.3-8.4z" fill="none" stroke-linecap="round"/>',
    note: '<rect x="5" y="3.8" width="14" height="16.4" rx="2.4" fill="none"/><path d="M8.4 8h7.2M8.4 11.4h7.2M8.4 14.8h4.4" fill="none" stroke-linecap="round"/>',
    calendar: '<rect x="4" y="5.4" width="16" height="14.6" rx="2.6" fill="none"/><path d="M4 9.6h16M8 3.4v3.2M16 3.4v3.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="15" r="1.8" fill="currentColor" stroke="none"/>',
    music: '<path d="M9.5 17.2V7.4l8-1.6v9.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7.4" cy="17.4" r="2.1" fill="none"/><circle cx="15.4" cy="15.2" r="2.1" fill="none"/>',
    shop: '<path d="M5.2 8.2h13.6l-1 11.2H6.2z" fill="none" stroke-linejoin="round"/><path d="M9 9V7.2a3 3 0 0 1 6 0V9" fill="none" stroke-linecap="round"/>',
    fav: '<path d="M7 3.8h10a1.4 1.4 0 0 1 1.4 1.4v15.1L12 16.5l-6.4 3.8V5.2A1.4 1.4 0 0 1 7 3.8z" fill="none" stroke-linejoin="round"/>',
    moments: '<path d="M3.2 12.4h3.6l2-6.4 5 13 2-6.6h5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    call: '<path d="M7.4 3.8 9.8 7l-1.6 2.2c.9 2.1 2.5 3.7 4.6 4.6L15 12.2l3.2 2.4-1.4 3.2c-.5 1.1-1.7 1.6-2.8 1.2C8.5 17.3 4.4 13 2.8 7.8c-.4-1.1.1-2.3 1.2-2.8z" fill="none" stroke-linejoin="round"/>',
    files: '<path d="M6.2 3.8h7l4 4v12.4H6.2z" fill="none" stroke-linejoin="round"/><path d="M13 3.8v4.4h4.2" fill="none" stroke-linejoin="round"/>',
    settings: '<circle cx="12" cy="12" r="3.1" fill="none"/><path d="M12 3.6v2.2M12 18.2v2.2M3.6 12h2.2M18.2 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" fill="none" stroke-linecap="round"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    chevron: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    search: '<circle cx="10.8" cy="10.8" r="5.4" fill="none"/><path d="m15 15 4.2 4.2" fill="none" stroke-linecap="round"/>',
    pin: '<path d="M9 3.8h6l-.8 5.2 3.4 3v1.6H6.4v-1.6l3.4-3z" fill="none" stroke-linejoin="round"/><path d="M12 13.6V20" fill="none" stroke-linecap="round"/>',
    lock: '<rect x="5.4" y="10.2" width="13.2" height="9.4" rx="2" fill="none"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10" fill="none" stroke-linecap="round"/>',
    phoneIn: '<path d="M5 12h9M10.4 8.4 14 12l-3.6 3.6M18.6 4v16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    phoneOut: '<path d="M19 12h-9M13.6 8.4 10 12l3.6 3.6M5.4 4v16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    phoneMiss: '<path d="M6.2 18 17.8 6.4M6.2 6.4 17.8 18" fill="none" stroke-linecap="round"/>',
    image: '<rect x="4" y="5.4" width="16" height="13.2" rx="2.4" fill="none"/><circle cx="9.2" cy="10" r="1.3" fill="none"/><path d="m4.8 16.4 4.6-4.4 3 2.7 2.5-2.2 4 3.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<path d="M8 5.6 18 12 8 18.4z" fill="currentColor" stroke="none"/>',
    star: '<path d="m12 4 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.3l5-.7z" fill="none" stroke-linejoin="round"/>',
    starFill: '<path d="m12 4 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.3l5-.7z" fill="currentColor" stroke="none"/>',
    folder: '<path d="M3.8 7.4h6l1.8 2h8.6v9.2H3.8z" fill="none" stroke-linejoin="round"/>',
    doc: '<path d="M6.4 3.8h7.2l3.8 3.8v12.6H6.4z" fill="none" stroke-linejoin="round"/><path d="M13.4 3.8v4h4" fill="none"/>',
    glasses: '<circle cx="7" cy="14" r="3.2" fill="none"/><circle cx="17" cy="14" r="3.2" fill="none"/><path d="M10.2 13.4c1.2-.7 2.4-.7 3.6 0M3.8 12 6 7h3M20.2 12 18 7h-3" fill="none" stroke-linecap="round"/>',
    heart: '<path d="M12 19.8s-6.8-4.2-6.8-9a3.9 3.9 0 0 1 6.8-2.6 3.9 3.9 0 0 1 6.8 2.6c0 4.8-6.8 9-6.8 9z" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    cloud: '<path d="M7 18.2h9.4a3.6 3.6 0 0 0 .5-7.2A5.2 5.2 0 0 0 7 10.4a3.9 3.9 0 0 0 0 7.8z" fill="none" stroke-linejoin="round"/>',
    sms: '<path d="M4.6 5.4h14.8a1.2 1.2 0 0 1 1.2 1.2v9.2a1.2 1.2 0 0 1-1.2 1.2H9.4L4.6 20.4V6.6a1.2 1.2 0 0 1 1.2-1.2z" fill="none" stroke-linejoin="round"/><circle cx="8.6" cy="11.2" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="11.2" r=".9" fill="currentColor" stroke="none"/><circle cx="15.4" cy="11.2" r=".9" fill="currentColor" stroke="none"/>',
    camera: '<path d="M4.2 8.4h3l1.4-2h6.8l1.4 2h3a1.4 1.4 0 0 1 1.4 1.4v7.4a1.4 1.4 0 0 1-1.4 1.4H4.2a1.4 1.4 0 0 1-1.4-1.4v-7.4a1.4 1.4 0 0 1 1.4-1.4z" fill="none" stroke-linejoin="round"/><circle cx="12" cy="13.4" r="3.2" fill="none"/>',
    sun: '<circle cx="12" cy="12" r="4.1" fill="none"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5 7 7M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" fill="none" stroke-linecap="round"/>',
    arrowDown: '<path d="M12 4.4v14.2M6.4 13l5.6 5.6L17.6 13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="m5.6 12.4 4 4 8.8-9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    trash: '<path d="M5.4 7.2h13.2M9.2 7.2V4.8h5.6v2.4M7 7.2l.8 12h8.4l.8-12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    wave: '<path d="M3 12h2.6l2-6 3.2 13 3-9.6 1.8 4.2H21" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  A.icon = function (name, cls) {
    const inner = I[name];
    if (!inner) return '';
    return '<svg viewBox="0 0 24 24" class="' + (cls || '') + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7">' + inner + '</svg>';
  };

  A.icons = I;

  Y.art = A;
})();
