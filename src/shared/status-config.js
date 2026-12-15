/* yanio · 状态设置（梦角换我状态 / 申请我换状态）
   桌面设置写入，聊天页读取。 */
(function () {
  const Y = window.Y;
  const KEY = 'yanio.status.cfg.v1';
  const DEFAULT = {
    v: 1,
    enabled: true,
    directProb: 15,
    requestProb: 25,
    cooldownMin: 30
  };

  function clamp(n, min, max, def) {
    n = Number(n);
    if (!isFinite(n)) n = def;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function normalize(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    return {
      v: 1,
      enabled: raw.enabled !== false,
      directProb: clamp(raw.directProb, 0, 100, DEFAULT.directProb),
      requestProb: clamp(raw.requestProb, 0, 100, DEFAULT.requestProb),
      cooldownMin: clamp(raw.cooldownMin, 1, 720, DEFAULT.cooldownMin)
    };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') return normalize(raw);
    } catch (e) {}
    return normalize(DEFAULT);
  }

  function save(cfg) {
    const out = normalize(cfg);
    try {
      if (window.Y && Y.store && Y.store.saveRaw) { if (!Y.store.saveRaw(KEY, out)) return out; }
      else localStorage.setItem(KEY, JSON.stringify(out));
    } catch (e) { if (window.Y && Y.util && Y.util.saveFail) Y.util.saveFail(); }
    return out;
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return normalize(DEFAULT);
  }

  Y.statusConfig = { KEY: KEY, DEFAULT: DEFAULT, load: load, save: save, reset: reset, normalize: normalize };
})();
