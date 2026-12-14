/* yanio · util */
(function () {
  const Y = window.Y;
  const U = {};

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  };

  U.uid = function (p) {
    return (p || 'x') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* 稳定哈希 */
  U.hash = function (str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  U.rand = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.pick = function (arr, rnd) {
    if (!arr || !arr.length) return null;
    const r = rnd ? rnd() : Math.random();
    return arr[Math.floor(r * arr.length)];
  };

  U.shuffle = function (arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const r = rnd ? rnd() : Math.random();
      const j = Math.floor(r * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  U.randInt = function (a, b, rnd) {
    const r = rnd ? rnd() : Math.random();
    return a + Math.floor(r * (b - a + 1));
  };

  U.oneOf = function (arr) { return U.pick(arr); };

  /* ---------- 时间 ---------- */
  U.dayKey = function (ts) {
    const d = ts == null ? new Date() : new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  U.todayKey = () => U.dayKey(Date.now());
  U.isSameDay = (a, b) => U.dayKey(a) === U.dayKey(b);

  U.hm = function (ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  U.hms = function (ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  };

  U.clock = function () {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  U.dateLabel = function (ts, full) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const today = U.dayKey(now);
    const key = U.dayKey(d);
    const yest = U.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const wd = '日一二三四五六'[d.getDay()];
    if (!full && key === today) return '今天 ' + U.hm(ts);
    if (!full && key === yest) return '昨天 ' + U.hm(ts);
    if (d.getFullYear() === now.getFullYear()) {
      return (d.getMonth() + 1) + '月' + d.getDate() + '日' + (full ? ' · 周' + wd : '');
    }
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };

  U.dayHead = function (ts) {
    const d = new Date(ts);
    const now = new Date();
    const key = U.dayKey(d);
    if (key === U.dayKey(now)) return '今天';
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (key === U.dayKey(y)) return '昨天';
    const wd = '日一二三四五六'[d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 · 周' + wd;
  };

  U.monthHead = function (ts) {
    const d = new Date(ts);
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月';
  };

  U.daysAgoTs = function (days, hh, mm) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hh == null ? 10 : hh, mm == null ? 0 : mm, 0, 0);
    return d.getTime();
  };

  U.startOfDay = function (ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };

  U.addDays = function (ts, n) {
    const d = new Date(ts);
    d.setDate(d.getDate() + n);
    return d.getTime();
  };

  U.parseDay = function (key) {
    const m = String(key || '').split('-').map(Number);
    return new Date(m[0], (m[1] || 1) - 1, m[2] || 1);
  };

  /* ---------- 文本 ---------- */
  U.truncate = function (s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n) + '…' : s;
  };

  U.plain = function (s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  };

  U.debounce = function (fn, ms) {
    let t;
    return function () {
      const args = arguments;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  };

  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  U.download = function (name, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  };

  U.readTextFile = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const buf = r.result;
        let text = '';
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
        } catch (e) {
          try { text = new TextDecoder('gbk').decode(buf); }
          catch (e2) { text = new TextDecoder('utf-8').decode(buf); }
        }
        resolve(String(text || '').replace(/^\uFEFF/, ''));
      };
      r.onerror = () => reject(r.error);
      r.readAsArrayBuffer(file);
    });
  };

  U.readDataUrl = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  };

  /* 压缩图片：最长边 max，输出 jpeg/webp 自适应 */
  U.compressImage = function (file, max, quality) {
    return U.readDataUrl(file).then((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const m = max || 1400;
        let { width: w, height: h } = img;
        if (!w || !h) return resolve(src);
        const k = Math.min(1, m / Math.max(w, h));
        w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let out;
        try { out = c.toDataURL('image/jpeg', quality == null ? 0.78 : quality); }
        catch (e) { out = src; }
        resolve(out);
      };
      img.onerror = () => resolve(src);
      img.src = src;
    }));
  };

  U.copy = function (text) {
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      else {
        const t = document.createElement('textarea');
        t.value = text; document.body.appendChild(t); t.select();
        document.execCommand('copy'); t.remove();
      }
      U.toast('已复制');
    } catch (e) { U.toast('复制失败'); }
  };

  U.toast = function (text) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 240);
    }, 1800);
  };

  U.avatarText = function (name) {
    const s = String(name || '').trim();
    return s ? s.slice(-1) : '·';
  };

  /* 默认头像＝浅底盘 ＋ 一枚中性人形矢量占位。
     口径同序字卡的联系人默认头像（言字卡 PERSON_ICON）：不自创形象、不写字首，
     形状只这一枚，颜色交给 currentColor，由外层 .avatar 的明暗档决定。 */
  U.personIcon = function (cls) {
    return '<svg viewBox="0 0 24 24" class="' + (cls || '') + '" aria-hidden="true">' +
      '<path fill="currentColor" d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>' +
      '</svg>';
  };

  U.svg = function (inner, cls) {
    return '<svg viewBox="0 0 24 24" class="' + (cls || '') + '" aria-hidden="true">' + inner + '</svg>';
  };

  /* ---------- 底部弹层 ---------- */
  let sheetOpen = false;

  function closeSheet() {
    const root = document.getElementById('sheet-root');
    if (!root) return;
    root.hidden = true;
    root.innerHTML = '';
    sheetOpen = false;
    document.body.style.overflow = '';
  }

  const UI = {
    sheet(title, body, note) {
      const root = document.getElementById('sheet-root');
      if (!root) return null;
      root.hidden = false;
      root.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' +
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-head"><b>' + U.esc(title || '') + '</b><button type="button" data-sheet-close aria-label="关闭">×</button></div>' +
        '<div class="sheet-body">' + (body || '') + '</div>' +
        (note ? '<div class="sheet-note">' + U.esc(note) + '</div>' : '') +
        '</div>';
      sheetOpen = true;
      document.body.style.overflow = 'hidden';
      const sheet = root.querySelector('.sheet');
      root.querySelector('[data-sheet-close]').addEventListener('click', closeSheet);
      root.addEventListener('click', (e) => {
        if (e.target === root) closeSheet();
      }, { once: true });
      const onKey = (e) => {
        if (e.key === 'Escape') { closeSheet(); document.removeEventListener('keydown', onKey); }
      };
      document.addEventListener('keydown', onKey);
      return { el: sheet, close: closeSheet };
    },

    close: closeSheet,

    confirm(title, text, okLabel) {
      return new Promise((resolve) => {
        const root = document.getElementById('sheet-root');
        if (!root) return resolve(false);
        const body = '<p class="tiny" style="line-height:1.8;color:var(--ink-2)">' + U.esc(text || '') + '</p>' +
          '<div class="btn-row" style="padding-top:14px"><button class="btn" type="button" data-no>取消</button>' +
          '<button class="btn danger" type="button" data-yes>' + U.esc(okLabel || '确定') + '</button></div>';
        UI.sheet(title || '确认', body, '');
        const onDone = (v) => {
          root.removeEventListener('click', onClick);
          closeSheet();
          resolve(v);
        };
        const onClick = (e) => {
          if (e.target.closest('[data-yes]')) onDone(true);
          else if (e.target.closest('[data-no]') || e.target.closest('[data-sheet-close]') || e.target === root) onDone(false);
        };
        root.addEventListener('click', onClick);
      });
    },

    isOpen() { return sheetOpen; }
  };

  U.ui = UI;
  Y.ui = UI;
  Y.util = U;
})();
