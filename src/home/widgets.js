/* yanio · 桌面：情侣照片墙 / 天气 / 纪念日小组件
   数据放在 yanio.glass.home.v1 的可选 widgets 字段，老数据自动补空。 */
(function () {
  "use strict";
  const H = window.Home;
  const $ = H.$;
  const esc = H.esc;
  const DAY = 86400000;
  const STYLE_KEY = 'yanio.chat.style.v1';
  const CHAT_KEY = 'yanio.chat.v1';
  const X_UI_KEY = 'yanio.x.ui.v1';

  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* ---------------- 数据 ---------------- */
  function store() {
    const S = H.S;
    if (!S.widgets || typeof S.widgets !== 'object') S.widgets = {};
    const w = S.widgets;
    if (!w.wall || typeof w.wall !== 'object') w.wall = {};
    if (!w.anniv || typeof w.anniv !== 'object') w.anniv = {};
    if (!w.weather || typeof w.weather !== 'object') w.weather = {};
    if (typeof w.wall.me !== 'string') w.wall.me = '';
    if (typeof w.wall.peer !== 'string') w.wall.peer = '';
    if (typeof w.anniv.start !== 'string') w.anniv.start = '';
    if (typeof w.weather.name !== 'string') w.weather.name = '';
    if (typeof w.weather.lat !== 'number') w.weather.lat = null;
    if (typeof w.weather.lon !== 'number') w.weather.lon = null;
    return w;
  }
  function save() { H.save(); }

  function media() {
    return (window.Y && window.Y.store && window.Y.store.media) || null;
  }

  function resolve(ref) {
    if (!ref) return '';
    const s = String(ref);
    if (s.indexOf('mref:') === 0) {
      const M = media();
      return M ? (M.src(s) || '') : '';
    }
    return s;
  }

  /* 聊天里的头像 / 昵称（聊天设置写入 style.v1，档案写入 chat.v1） */
  function chatInfo() {
    const st = readJSON(STYLE_KEY) || {};
    const d = readJSON(CHAT_KEY);
    const p = (d && d.profile) || {};
    return {
      peerName: String(p.name || st.peer || '联系人'),
      meName: String(p.me || st.me || '我'),
      peerAva: typeof st.peerAvatar === 'string' ? st.peerAvatar : '',
      meAva: typeof st.meAvatar === 'string' ? st.meAvatar : ''
    };
  }
  /* 没照片时的空位：白色 UI 的灰色线性人像，不加彩色、不加加号 */
  const GHOST = '<svg class="wall-ghost" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' +
    '<circle cx="12" cy="8.4" r="3.2"/><path d="M5.6 20c.8-3.9 3.3-5.9 6.4-5.9s5.6 2 6.4 5.9"/></svg>';

  /* ---------------- 照片墙 ---------------- */
  function paintWall() {
    const w = store();
    const info = chatInfo();
    [
      ['me', info.meAva],
      ['peer', info.peerAva]
    ].forEach(function (row) {
      const side = row[0], ava = row[1];
      const box = document.getElementById('wall-' + side);
      if (!box) return;
      const src = resolve(w.wall[side]) || ava;
      box.classList.toggle('wall-empty', !src);
      if (src) {
        const img = box.querySelector('img');
        if (img && img.getAttribute('src') === src) return;
        box.innerHTML = '<img alt="" src="' + esc(src) + '">';
      } else {
        box.innerHTML = GHOST;
      }
    });
  }

  function setWall(side, value) {
    const w = store();
    const old = w.wall[side];
    w.wall[side] = value || '';
    save();
    /* 只回收自己上传的墙纸图；相册照片的 mref 是共用的，不能删 */
    if (old && old !== value && old.indexOf('mref:wall-') === 0) {
      const M = media();
      if (M) M.remove(M.nameFrom(old));
    }
    paintWall();
    closeSheet();
    /* 装修模式的面板开着时，让它把照片预览也刷新一下 */
    try { window.dispatchEvent(new CustomEvent('yanio:widgets')); } catch (e) {}
  }

  /* 装修模式读当前两侧照片：自己设过的优先，没有就回落到聊天头像 */
  function wallInfo() {
    const w = store();
    const info = chatInfo();
    return {
      me: resolve(w.wall.me) || info.meAva,
      peer: resolve(w.wall.peer) || info.peerAva
    };
  }

  /* ---------------- 每日留言：从字卡库抽（主字卡优先，其次聊天回复分类） ---------------- */
  const NOTES = [
    '今天也要好好吃饭，别让我担心。',
    '降温了，出门记得多穿一件。',
    '忙完这阵子，我们出去走走吧。',
    '看到这条的时候，记得抬头看看天。',
    '没什么事，就是想和你说一声晚安。'
  ];

  function bookId() {
    const d = readJSON(CHAT_KEY);
    return (d && d.profile && d.profile.id) || 'ta';
  }

  function bookTexts(paths) {
    const M = window.Y && window.Y.materials;
    if (!M || !M.pool) return [];
    const out = [];
    try {
      if (M.invalidate) M.invalidate();
      const id = bookId();
      (Array.isArray(paths) ? paths : [paths]).forEach(function (path) {
        M.pool(id, path).forEach(function (x) {
          const t = x && (x.text || x.title || x.name);
          if (!t) return;
          const s = String(t).replace(/\s+/g, ' ').trim();
          if (!s || /^https?:\/\//i.test(s)) return;
          out.push(s);
        });
      });
    } catch (e) {}
    const seen = {};
    return out.filter(function (t) {
      if (seen[t]) return false;
      seen[t] = 1;
      return true;
    });
  }

  function dailyNote() {
    let pool = bookTexts(['import.主字卡']);
    if (!pool.length) {
      const M = window.Y && window.Y.materials;
      const cats = M && M.categories ? M.categories('chat') : [];
      pool = bookTexts(cats.map(function (c) { return c.path; }));
    }
    const now = new Date();
    const seed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
    if (pool.length) {
      const i = Math.abs(Math.imul(seed, 2654435761)) % pool.length;
      const s = pool[i];
      return s.length > 62 ? s.slice(0, 62).replace(/[，。、；：,.!?！？]$/, '') + '…' : s;
    }
    const i = Math.floor(Math.abs(Math.sin(seed * 3.7)) * NOTES.length) % NOTES.length;
    return NOTES[i];
  }

  /* 动态昵称：存在 yanio.x.ui.v1.name，默认 yanio；情侣卡与动态页共用同一份 */
  function momentsName() {
    const ui = readJSON(X_UI_KEY) || {};
    const n = typeof ui.name === 'string' ? ui.name.trim() : '';
    return n ? n.slice(0, 16) : 'yanio';
  }
  function setMomentsName(v) {
    const n = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    const ui = readJSON(X_UI_KEY) || {};
    ui.name = n;
    try { localStorage.setItem(X_UI_KEY, JSON.stringify(ui)); } catch (e) { return false; }
    paintPost();
    try { window.dispatchEvent(new CustomEvent('yanio:identity')); } catch (e) {}
    return true;
  }

  function paintPost() {
    const now = new Date();
    const handle = document.getElementById('post-handle');
    if (handle && !handle.classList.contains('editing')) handle.textContent = '@' + momentsName();
    const quote = document.getElementById('post-quote');
    if (quote) quote.textContent = dailyNote();
    const foot = document.getElementById('post-foot');
    if (foot) foot.textContent = (now.getMonth() + 1) + '月' + now.getDate() + '日';
  }

  /* 点一下 @ 昵称就地改名：Enter / 失焦保存，Esc 取消 */
  function editMomentsName() {
    const handle = document.getElementById('post-handle');
    if (!handle || handle.classList.contains('editing')) return;
    handle.classList.add('editing');
    handle.textContent = '';
    const input = document.createElement('input');
    input.className = 'post-handle-edit';
    input.type = 'text';
    input.maxLength = 17;
    input.value = '@' + momentsName();
    input.setAttribute('aria-label', '修改动态昵称');
    handle.appendChild(input);
    input.focus();
    input.select();
    let done = false;
    function finish(save) {
      if (done) return;
      done = true;
      const v = input.value.replace(/^@+\s*/, '');
      handle.classList.remove('editing');
      handle.textContent = '';
      if (save) setMomentsName(v);
      paintPost();
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
    input.addEventListener('click', function (e) { e.stopPropagation(); });
  }

  /* ---------------- 天气（Open-Meteo 实时；失败回落本地模拟） ---------------- */
  const WX_API = 'https://api.open-meteo.com/v1/forecast';
  const WX_GEO = 'https://geocoding-api.open-meteo.com/v1/search';
  const DEFAULT_CITY = { name: '上海', lat: 31.2304, lon: 121.4737 };
  const BASE_TEMP = [-1, 2, 7, 14, 20, 24, 28, 28, 23, 16, 8, 2];
  const ICONS = {
    sun: '<svg class="w-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="16" cy="16" r="5.2"/><path d="M16 3.6v3M16 25.4v3M3.6 16h3M25.4 16h3M7.4 7.4l2.1 2.1M22.5 22.5l2.1 2.1M24.6 7.4l-2.1 2.1M9.5 22.5l-2.1 2.1"/></svg>',
    cloud: '<svg class="w-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 22.4h13.4a4.1 4.1 0 0 0 .4-8.2 6.5 6.5 0 0 0-12.4-1.1 4 4 0 0 0-1.4 9.3z"/></svg>',
    overcast: '<svg class="w-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 21.4h13.4a4.1 4.1 0 0 0 .4-8.2 6.5 6.5 0 0 0-12.4-1.1 4 4 0 0 0-1.4 9.3z"/><path d="M8 25.4h11"/></svg>',
    rain: '<svg class="w-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 20.8h13.4a4.1 4.1 0 0 0 .4-8.2 6.5 6.5 0 0 0-12.4-1.1 4 4 0 0 0-1.4 9.3z"/><path d="M12 24.4l-.9 2.6M17 24.4l-.9 2.6M22 24.4l-.9 2.6"/></svg>',
    snow: '<svg class="w-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 20.8h13.4a4.1 4.1 0 0 0 .4-8.2 6.5 6.5 0 0 0-12.4-1.1 4 4 0 0 0-1.4 9.3z"/><path d="M12 24.6v2.2M11 25.7h2M17 24.6v2.2M16 25.7h2M22 24.6v2.2M21 25.7h2"/></svg>'
  };

  function weatherOf() {
    const now = new Date();
    const seed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
    const rnd = function (k) {
      const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const m = now.getMonth();
    const table = (m === 11 || m === 0 || m === 1)
      ? [['sun', '晴'], ['cloud', '多云'], ['overcast', '阴'], ['cloud', '多云'], ['snow', '小雪'], ['sun', '晴']]
      : (m >= 5 && m <= 7)
        ? [['sun', '晴'], ['sun', '晴'], ['cloud', '多云'], ['rain', '阵雨'], ['overcast', '阴'], ['cloud', '多云']]
        : [['sun', '晴'], ['cloud', '多云'], ['overcast', '阴'], ['rain', '小雨'], ['cloud', '多云'], ['sun', '晴']];
    const pick = table[Math.floor(rnd(1) * table.length)];
    const base = BASE_TEMP[m] + Math.round((rnd(2) - 0.5) * 6);
    return {
      kind: pick[0],
      name: pick[1],
      temp: base,
      hi: base + 4 + Math.round(rnd(3) * 2),
      lo: base - 3 - Math.round(rnd(4) * 2)
    };
  }

  function codeInfo(code) {
    if (code === 0) return { kind: 'sun', text: '晴' };
    if (code === 1) return { kind: 'sun', text: '少云' };
    if (code === 2) return { kind: 'cloud', text: '多云' };
    if (code === 3) return { kind: 'overcast', text: '阴' };
    if (code === 45 || code === 48) return { kind: 'overcast', text: '雾' };
    if (code >= 51 && code <= 57) return { kind: 'rain', text: '毛毛雨' };
    if (code >= 61 && code <= 67) return { kind: 'rain', text: '雨' };
    if (code >= 71 && code <= 77) return { kind: 'snow', text: '雪' };
    if (code >= 80 && code <= 82) return { kind: 'rain', text: '阵雨' };
    if (code >= 85 && code <= 86) return { kind: 'snow', text: '阵雪' };
    if (code >= 95) return { kind: 'rain', text: '雷雨' };
    return { kind: 'cloud', text: '多云' };
  }

  function windDir(deg) {
    var dirs = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    var n = Number(deg);
    if (!isFinite(n)) return '';
    return dirs[Math.round(((n % 360) + 360) % 360 / 45) % 8];
  }

  function wxNum(v) {
    var n = Number(v);
    return isFinite(n) ? Math.round(n) : null;
  }

  /* 实时天气状态；没网时保留本地模拟兜底 */
  const wx = {
    loading: false, live: false, name: DEFAULT_CITY.name, kind: 'sun', text: '晴',
    temp: null, hi: null, lo: null, humid: null, wind: null, windDir: '', at: 0
  };

  function fallbackWx(name) {
    const s = weatherOf();
    return {
      loading: false, live: false, name: name || DEFAULT_CITY.name,
      kind: s.kind, text: s.name, temp: s.temp, hi: s.hi, lo: s.lo,
      humid: null, wind: null, windDir: '', at: Date.now()
    };
  }

  function paintWeather() {
    const wm = document.getElementById('w-weather-wm');
    if (wm) wm.innerHTML = ICONS[wx.kind] || ICONS.sun;
    const kicker = $('#w-weather-kicker');
    if (kicker) {
      kicker.classList.toggle('live', wx.live);
      kicker.innerHTML = '<span>' + (wx.loading ? '正在更新' : (wx.live ? '实时天气' : '本地模拟')) + '</span>';
    }
    const main = $('#w-weather-main');
    if (main) main.innerHTML = '<span class="w-temp">' + (wx.temp == null ? '--' : wx.temp) + '°</span>' + (ICONS[wx.kind] || ICONS.sun);
    const foot = $('#w-weather-foot');
    if (foot) foot.innerHTML = '<span>' + esc(wx.text || '—') + '</span><em>' +
      (wx.lo == null ? '--' : wx.lo + '°') + ' / ' + (wx.hi == null ? '--' : wx.hi + '°') + '</em>';
    const meta = $('#w-weather-meta');
    if (meta) {
      if (wx.loading) meta.textContent = '正在获取真实天气…';
      else if (wx.live && wx.humid != null) meta.textContent = '湿度 ' + wx.humid + '% · ' + (wx.windDir ? wx.windDir + '风 ' : '') + wx.wind + 'km/h';
      else meta.textContent = '未联网 · 显示本地模拟';
    }
  }

  async function fetchWeather(lat, lon, name) {
    wx.loading = true;
    wx.live = false;
    wx.name = name || DEFAULT_CITY.name;
    paintWeather();
    try {
      const url = WX_API + '?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) +
        '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m' +
        '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('http ' + res.status);
      const d = await res.json();
      const c = d.current || {};
      const info = codeInfo(Number(c.weather_code));
      wx.loading = false;
      wx.live = true;
      wx.kind = info.kind;
      wx.text = info.text;
      wx.temp = wxNum(c.temperature_2m);
      wx.hi = wxNum(d.daily && d.daily.temperature_2m_max ? d.daily.temperature_2m_max[0] : null);
      wx.lo = wxNum(d.daily && d.daily.temperature_2m_min ? d.daily.temperature_2m_min[0] : null);
      wx.humid = wxNum(c.relative_humidity_2m);
      wx.wind = wxNum(c.wind_speed_10m);
      wx.windDir = windDir(c.wind_direction_10m);
      wx.at = Date.now();
    } catch (e) {
      const f = fallbackWx(name);
      Object.keys(f).forEach(function (k) { wx[k] = f[k]; });
    }
    paintWeather();
  }

  function bootWeather() {
    const p = store().weather;
    fetchWeather(
      typeof p.lat === 'number' ? p.lat : DEFAULT_CITY.lat,
      typeof p.lon === 'number' ? p.lon : DEFAULT_CITY.lon,
      p.name || DEFAULT_CITY.name
    );
  }

  /* 选城市 / 定位，走 Open-Meteo 地理编码 */
  function openWeatherSheet() {
    const p = store().weather;
    const el = openSheet(
      '<div class="w-sheet-head"><b>天气城市</b>' +
        '<button class="w-sheet-x" type="button" data-wclose aria-label="关闭">×</button></div>' +
      '<p class="w-sheet-note">输入城市名联网获取真实天气，也可以直接用当前位置。</p>' +
      '<div class="field-row"><input class="input" id="w-city-q" maxlength="24" placeholder="例如：上海" value="' +
        esc(p.name === '当前位置' ? '' : (p.name || '')) + '"><button class="btn small" type="button" id="w-city-go">搜索</button></div>' +
      '<div class="w-city-list" id="w-city-list"><div class="w-city-empty">当前：' + esc(p.name || DEFAULT_CITY.name) + '</div></div>' +
      '<div class="w-sheet-btns"><button class="w-btn ghost" type="button" id="w-geo">使用当前位置</button></div>'
    );
    const q = el.querySelector('#w-city-q');
    const list = el.querySelector('#w-city-list');

    function pick(name, lat, lon) {
      const w = store().weather;
      w.name = name;
      w.lat = lat;
      w.lon = lon;
      save();
      closeSheet();
      fetchWeather(lat, lon, name);
      H.toast('天气城市已切换');
    }

    async function search() {
      const name = String(q.value || '').trim();
      if (!name) { H.toast('先输入城市名'); return; }
      list.innerHTML = '<div class="w-city-empty">搜索中…</div>';
      try {
        const res = await fetch(WX_GEO + '?name=' + encodeURIComponent(name) + '&count=6&language=zh&format=json');
        if (!res.ok) throw new Error('http ' + res.status);
        const d = await res.json();
        const rows = Array.isArray(d.results) ? d.results : [];
        if (!rows.length) { list.innerHTML = '<div class="w-city-empty">没有找到这个城市</div>'; return; }
        list.innerHTML = rows.map(function (r) {
          const sub = [r.admin1, r.country].filter(Boolean).join(' · ');
          return '<button class="w-city" type="button" data-lat="' + r.latitude + '" data-lon="' + r.longitude + '" data-name="' + esc(r.name) + '">' +
            '<span>' + esc(r.name) + '</span><em>' + esc(sub) + '</em></button>';
        }).join('');
        list.querySelectorAll('.w-city').forEach(function (b) {
          b.addEventListener('click', function () { pick(b.dataset.name, Number(b.dataset.lat), Number(b.dataset.lon)); });
        });
      } catch (e) {
        list.innerHTML = '<div class="w-city-empty">联网失败，稍后再试</div>';
      }
    }

    el.querySelector('#w-city-go').addEventListener('click', search);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') search(); });
    el.querySelector('#w-geo').addEventListener('click', function () {
      if (!navigator.geolocation) { H.toast('这台设备不支持定位'); return; }
      list.innerHTML = '<div class="w-city-empty">正在定位…</div>';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          pick('当前位置', Number(pos.coords.latitude.toFixed(4)), Number(pos.coords.longitude.toFixed(4)));
        },
        function () { H.toast('定位失败，可以手动搜索城市'); },
        { timeout: 8000, maximumAge: 600000 }
      );
    });
  }

  /* ---------------- 日历 / 纪念日 ---------------- */
  const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function parseDay(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function annivDays() {
    const d = parseDay(store().anniv.start);
    if (!d) return null;
    return Math.round((startOfDay(new Date()) - startOfDay(d)) / DAY);
  }

  function paintCal() {
    const now = new Date();
    const top = $('#w-cal-top');
    const day = $('#w-cal-day');
    const foot = $('#w-cal-foot');
    const meta = $('#w-cal-meta');
    const bar = $('#w-cal-bar');
    const fill = $('#w-cal-fill');
    if (top) top.textContent = (now.getMonth() + 1) + '月 · ' + WEEK[now.getDay()];
    var yearEl = document.getElementById('w-cal-year');
    if (yearEl) yearEl.textContent = String(now.getFullYear());
    if (day) day.textContent = String(now.getDate());

    const diff = annivDays();
    if (diff == null) {
      if (foot) foot.textContent = '设置纪念日';
      if (meta) meta.textContent = '点一下，选在一起的那天';
      if (bar) bar.style.visibility = 'hidden';
      if (fill) fill.style.width = '0%';
      return;
    }
    if (bar) bar.style.visibility = 'visible';
    if (diff < 0) {
      if (foot) foot.textContent = '距纪念日 ' + (-diff) + ' 天';
      if (meta) meta.textContent = '那一天还没到';
      if (fill) fill.style.width = '0%';
      return;
    }
    const together = diff + 1;
    const next = Math.max(100, Math.ceil(together / 100) * 100);
    const remain = next - together;
    if (foot) foot.textContent = '在一起 ' + together + ' 天';
    if (meta) meta.textContent = remain > 0 ? '距 ' + next + ' 天 · 还有 ' + remain + ' 天' : '刚好 ' + next + ' 天';
    if (fill) {
      const pct = together >= next ? 100 : Math.max(4, Math.round(together % 100 || 100));
      fill.style.width = pct + '%';
    }
  }

  /* ---------------- 底部小弹层 ---------------- */
  let sheet = null;

  function closeSheet() {
    if (!sheet) return;
    const s = sheet;
    sheet = null;
    s.classList.add('out');
    setTimeout(function () {
      if (s.parentNode) s.parentNode.removeChild(s);
    }, 180);
  }

  function openSheet(html) {
    closeSheet();
    const host = document.getElementById('home');
    const el = document.createElement('div');
    el.className = 'w-sheet';
    el.innerHTML = '<div class="w-sheet-card" role="dialog" aria-modal="true">' + html + '</div>';
    host.appendChild(el);
    sheet = el;
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('[data-wclose]')) closeSheet();
    });
    return el;
  }

  function openWallSheet(side) {
    const info = chatInfo();
    const name = side === 'me' ? info.meName : info.peerName;
    const photos = Array.isArray(H.S.photos) ? H.S.photos.slice(0, 15) : [];
    const thumbs = photos.map(function (p) {
      return '<button class="w-thumb" type="button" data-wpick="' + esc(p.id) + '" aria-label="使用这张照片">' +
        '<img src="' + esc(H.photoSrc(p)) + '" alt="" loading="lazy"></button>';
    }).join('');
    const el = openSheet(
      '<div class="w-sheet-head"><b>更换照片 · ' + esc(name) + '</b>' +
        '<button class="w-sheet-x" type="button" data-wclose aria-label="关闭">×</button></div>' +
      '<div class="w-sheet-acts">' +
        '<button class="w-choice" type="button" data-wreset>用聊天头像</button>' +
        '<label class="w-choice">上传照片<input type="file" accept="image/*" id="w-file" hidden></label>' +
      '</div>' +
      '<div class="w-sheet-sub">从相册选</div>' +
      (thumbs ? '<div class="w-album">' + thumbs + '</div>' : '<div class="w-empty">相册里还没有照片</div>')
    );

    el.querySelector('[data-wreset]').addEventListener('click', function () {
      setWall(side, '');
      H.toast('已换成聊天头像');
    });

    const file = el.querySelector('#w-file');
    file.addEventListener('change', async function () {
      const f = (file.files || [])[0];
      file.value = '';
      if (!f) return;
      H.toast('正在处理照片…');
      try {
        const dataUrl = await window.Y.util.compressImage(f, 520, 0.84);
        const M = media();
        const ref = M ? await M.put('wall-' + side + '-' + Date.now(), dataUrl) : dataUrl;
        setWall(side, ref || dataUrl);
        H.toast('照片已更换');
      } catch (e) {
        H.toast('这张照片读不出来');
      }
    });

    el.querySelectorAll('[data-wpick]').forEach(function (b) {
      b.addEventListener('click', function () {
        const p = H.S.photos.filter(function (x) { return x.id === b.dataset.wpick; })[0];
        if (!p) return;
        setWall(side, p.src);
        H.toast('照片已更换');
      });
    });
  }

  function openAnnivSheet() {
    const start = store().anniv.start || '';
    const el = openSheet(
      '<div class="w-sheet-head"><b>纪念日</b>' +
        '<button class="w-sheet-x" type="button" data-wclose aria-label="关闭">×</button></div>' +
      '<p class="w-sheet-note">选在一起的那一天，桌面日历会显示一起走过的天数。</p>' +
      '<input class="w-date" type="date" id="w-date" value="' + esc(start) + '">' +
      '<div class="w-sheet-btns">' +
        '<button class="w-btn ghost" type="button" data-wclear>清除</button>' +
        '<button class="w-btn" type="button" data-wsave>保存</button>' +
      '</div>'
    );
    const input = el.querySelector('#w-date');
    el.querySelector('[data-wsave]').addEventListener('click', function () {
      const v = String(input.value || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { H.toast('先选一个日期'); return; }
      store().anniv.start = v;
      save();
      paintCal();
      closeSheet();
      H.toast('纪念日已保存');
    });
    el.querySelector('[data-wclear]').addEventListener('click', function () {
      store().anniv.start = '';
      save();
      paintCal();
      closeSheet();
      H.toast('已清除纪念日');
    });
  }

  /* ---------------- 绑定 / 刷新 ---------------- */
  const wall = document.getElementById('home-wall');
  if (wall) {
    wall.addEventListener('click', function (e) {
      const b = e.target.closest('[data-wall]');
      if (b) openWallSheet(b.dataset.wall);
    });
  }
  const handleEl = document.getElementById('post-handle');
  if (handleEl) {
    handleEl.addEventListener('click', function (e) {
      e.stopPropagation();
      editMomentsName();
    });
  }
  const cal = document.getElementById('w-cal');
  if (cal) cal.addEventListener('click', openAnnivSheet);
  const weather = document.getElementById('w-weather');
  if (weather) weather.addEventListener('click', openWeatherSheet);

  function refresh() {
    paintWall();
    paintPost();
    paintWeather();
    paintCal();
  }
  H.widgets = { refresh: refresh, setWall: setWall, openWallSheet: openWallSheet, wallInfo: wallInfo };

  refresh();
  bootWeather();
  setInterval(refresh, 60000);
  setInterval(bootWeather, 30 * 60000);
  window.addEventListener('storage', function (e) {
    if (!e.key || e.key === STYLE_KEY || e.key === CHAT_KEY || e.key === X_UI_KEY) {
      paintWall();
      paintPost();
    }
  });
  window.addEventListener('focus', function () {
    paintWall();
    paintPost();
    if (Date.now() - wx.at > 15 * 60000) bootWeather();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    refresh();
    if (Date.now() - wx.at > 15 * 60000) bootWeather();
  });
})();
