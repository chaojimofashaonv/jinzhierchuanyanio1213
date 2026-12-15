/* yanio · store + media */
(function () {
  const Y = window.Y;
  const U = Y.util;

  const K = {
    chat: 'yanio.chat.v1',
    prefs: 'yanio.prefs.v1',
    phone: (id) => 'yanio.phone.v1.' + (id || 'ta'),
    materials: (id) => 'yanio.materials.v1.' + (id || 'ta')
  };

  const S = {};

  S.load = function (key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  };

  S.saveRaw = function (key, val) {
    let raw;
    try { raw = typeof val === 'string' ? val : JSON.stringify(val); }
    catch (e) { U.saveFail('数据太大，这次没保存上'); return false; }
    try { localStorage.setItem(key, raw); return true; }
    catch (e) {
      U.saveFail('本地存储满了，这次设置没保存上；请先清理相册 / 备份后重试');
      return false;
    }
  };

  S.save = function (key, val) {
    return S.saveRaw(key, val);
  };

  S.remove = function (key) {
    try { localStorage.removeItem(key); } catch (e) {}
  };

  S.keys = K;

  /* ---------- 聊天 ----------
     附带一次性清理：历史版本会在首次访问时预置「示例对话」并写进存储
     （旧聊天页 DOM 采集的消息 id 以 seed- 开头；TA 手机种子是完整一段示例文本）。
     读取时顺手清掉，保证没聊过的会话一定是空白的；只跑一次（meta.seedPurged 记账）。 */
  let chatSeedChecked = false;
  const SEED_CORPUS = new Set([
    /* 旧聊天页静态示例 */
    'ta|text|今天好忙，总算坐下来了', 'me|text|辛苦啦，晚饭吃了吗？',
    'ta|card|把今天记下来，一天一页。', 'me|text|这句刚好配今天。',
    'ta|text|收进收藏里了。', 'ta|text|下午出门一趟，要带什么吗？',
    'me|text|一盒牛奶就好，谢谢～', 'ta|text|记下了，出门前叫你。',
    'me|text|周五的电影票订好了 座位在倒数第三排', 'ta|voice|[语音] 0:23',
    'me|text|听完了，讲得挺清楚。',
    /* TA 手机种子对话 */
    'ta|text|今天过得怎么样？', 'me|text|还行，就是有点累',
    'ta|text|吃饭了吗', 'me|text|还没，随便对付一下',
    'ta|text|那不行。楼下那家还开着吗', 'me|text|应该开着',
    'ta|text|去吃点热的，别又只喝咖啡', 'me|text|知道啦',
    'ta|sticker|🐈', 'ta|pic|路过一家店，看到这个', 'me|text|好看',
    'ta|text|猜你会喜欢', 'me|text|你怎么知道', 'ta|text|你上次说过类似的话',
    'me|text|今天有点累', 'ta|text|那就早点休息，别硬撑', 'me|text|你也是',
    'ta|voice|晚安，明天见', 'me|sticker|🌙', 'ta|text|我把手机放远一点了',
    'ta|text|醒了没', 'me|text|刚醒', 'ta|text|今天降温，出门加件衣服',
    'me|text|你那边呢', 'ta|text|我这边还好，就是风有点大',
    'ta|pic|刚看到的天', 'ta|text|发给你看看'
  ]);

  function purgeSeedChat(d) {
    chatSeedChecked = true;
    if (!d || !Array.isArray(d.messages) || !d.messages.length) return d;
    if (d.meta && d.meta.seedPurged) return d;
    const kept = d.messages.filter((m) => m && m.id && !/^seed-/.test(String(m.id)));
    /* 剩余消息全部命中示例语料（TA 手机种子）也整段清掉；
       只要有一条不像示例（用户真聊过 / 带图带语音）就保守保留 */
    const corpusOnly = kept.length > 0 && kept.every((m) =>
      SEED_CORPUS.has((m.from || 'ta') + '|' + (m.kind || 'text') + '|' + String(m.text || '')));
    if (kept.length !== d.messages.length || corpusOnly) {
      if (corpusOnly) kept.length = 0;
      d.messages = kept;
      d.meta = d.meta || {};
      d.meta.seedPurged = true;
      S.save(K.chat, d);
    }
    return d;
  }

  /* 默认昵称就是「用户」。旧版把「我」的默认昵称写死成「序」并存进了档案，
     导致不同设备读到的旧值不一样（有的显示「用户」、有的还显示「序」）。
     这里在唯一入口统一归位，所有读档案的地方拿到的都是「用户」。 */
  function fixMeName(d) {
    if (!d || !d.profile) return d;
    const me = String(d.profile.me == null ? '' : d.profile.me).trim();
    if (!me || me === '我' || me === '序') d.profile.me = '用户';
    return d;
  }

  S.chat = function () {
    const d = chatSeedChecked ? S.load(K.chat, null) : purgeSeedChat(S.load(K.chat, null));
    return fixMeName(d);
  };
  S.saveChat = function (data) {
    return S.save(K.chat, fixMeName(data));
  };

  /* ---------- 手机 ---------- */
  S.phone = function (id) {
    return S.load(K.phone(id), null);
  };
  S.savePhone = function (id, data) {
    return S.save(K.phone(id), data);
  };

  /* ---------- 素材 ----------
     localStorage 每个源只有约 5MB，整站聊天 / 手机 / 桌面都挤在里面；
     字卡库一多（几千张字卡或旧版内联图片）setItem 就会 QuotaExceeded，
     用户看到「存储空间不足」其实不是手机本地空间不足。
     这里改成 IndexedDB 兜底：
     · 小的素材库仍然照旧同步写 localStorage（兼容旧数据与旧备份）；
     · 超过阈值或 localStorage 写不下时写 IndexedDB，原键里只留 ~30B 标记；
     · 启动时把 IDB 里的素材读进内存，M.load 保持同步可用；
     · 旧版本残留在 localStorage 的大素材会在启动时迁去 IDB 释放配额。 */
  const MAT_LS_MAX = 500000; // 字符数；约 1MB UTF-16，超过就只走 IndexedDB
  const MDB_NAME = 'yanio-materials';
  const MDB_STORE = 'materials';
  const matMem = new Map();
  const matDirty = new Set();
  let mdbPromise = null;
  let matHydrated = false;
  let matReady = null;

  function openMDB() {
    if (mdbPromise) return mdbPromise;
    mdbPromise = new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      let req;
      try { req = indexedDB.open(MDB_NAME, 1); }
      catch (e) { return resolve(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MDB_STORE)) db.createObjectStore(MDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
    return mdbPromise;
  }

  function isMatMarker(v) {
    return !!(v && typeof v === 'object' && v.__yanio_idb);
  }

  function readLocalMaterials(id) {
    try {
      const raw = localStorage.getItem(K.materials(id));
      if (raw == null) return { state: 'none' };
      const d = JSON.parse(raw);
      if (isMatMarker(d)) return { state: 'marker' };
      return { state: 'local', data: d };
    } catch (e) {
      return { state: 'none' };
    }
  }

  function matMarker() {
    return '{"__yanio_idb":1,"at":' + Date.now() + '}';
  }

  function writeMatMarker(id) {
    try {
      localStorage.setItem(K.materials(id), matMarker());
      return true;
    } catch (e) {
      try {
        localStorage.removeItem(K.materials(id));
        localStorage.setItem(K.materials(id), matMarker());
        return true;
      } catch (e2) { return false; }
    }
  }

  function matPing(id) {
    try { window.dispatchEvent(new CustomEvent('yanio-materials-updated', { detail: { id: id } })); } catch (e) {}
  }

  function idbReadAll() {
    return openMDB().then(function (db) {
      if (!db) return [];
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(MDB_STORE, 'readonly');
          const st = tx.objectStore(MDB_STORE);
          const out = [];
          const req = st.openCursor();
          req.onsuccess = function () {
            const cur = req.result;
            if (!cur) return resolve(out);
            out.push({ id: String(cur.key), val: cur.value });
            cur.continue();
          };
          req.onerror = function () { resolve(out); };
        } catch (e) { resolve([]); }
      });
    });
  }

  function idbReadOne(id) {
    return openMDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(MDB_STORE, 'readonly');
          const r = tx.objectStore(MDB_STORE).get(id);
          r.onsuccess = function () { resolve(r.result == null ? null : r.result); };
          r.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }

  function idbWrite(id, json) {
    return openMDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(MDB_STORE, 'readwrite');
          tx.objectStore(MDB_STORE).put(json, id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
          tx.onabort = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }

  function idbDelete(id) {
    return openMDB().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(MDB_STORE, 'readwrite');
          tx.objectStore(MDB_STORE).delete(id);
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { resolve(); };
          tx.onabort = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    });
  }

  function hydrateMaterials() {
    if (matReady) return matReady;
    matReady = (async function () {
      try {
        /* 1) 旧版本留在 localStorage 的素材库（不论大小）都搬进 IDB 腾配额：
              localStorage 只有 ~5MB，整站设置 / 聊天 / 头像都挤在里面；
             只要素材库还占着一大块，后面任何一个设置键都可能写不进去。 */
        const migrate = [];
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || k.indexOf('yanio.materials.v1.') !== 0) continue;
            const raw = localStorage.getItem(k) || '';
            let okJson = false;
            try {
              const d = JSON.parse(raw);
              okJson = !!d && typeof d === 'object' && !isMatMarker(d);
            } catch (e) {}
            if (okJson) migrate.push({ id: k.slice('yanio.materials.v1.'.length) || 'ta', raw: raw, key: k });
          }
        } catch (e) {}
        for (const m of migrate) {
          if (matDirty.has(m.id)) continue;
          if (await idbWrite(m.id, m.raw)) {
            writeMatMarker(m.id);
            let d = null;
            try { d = JSON.parse(m.raw); } catch (e) {}
            if (d) matMem.set(m.id, d);
          }
        }
        /* 2) 把 IDB 里的素材读进内存（localStorage 里仍是完整 JSON 的以它为准） */
        const rows = await idbReadAll();
        for (const row of rows) {
          const id = row.id;
          const loc = readLocalMaterials(id);
          if (loc.state === 'local') {
            if (!matDirty.has(id)) {
              matMem.set(id, loc.data);
              await idbDelete(id);
            }
            continue;
          }
          if (matDirty.has(id)) continue;
          let data = null;
          try { data = typeof row.val === 'string' ? JSON.parse(row.val) : row.val; } catch (e) {}
          if (data && typeof data === 'object') {
            matMem.set(id, data);
            if (loc.state === 'none') {
              try { localStorage.setItem(K.materials(id), matMarker()); } catch (e) {}
            }
          }
        }
      } catch (e) {}
      matHydrated = true;
      matDirty.clear();
      try { window.dispatchEvent(new CustomEvent('yanio-material-ready')); } catch (e) {}
    })();
    return matReady;
  }
  S.materialsReady = hydrateMaterials();

  S.materials = function (id) {
    id = id || 'ta';
    const loc = readLocalMaterials(id);
    if (loc.state === 'local') {
      matMem.set(id, loc.data);
      return loc.data;
    }
    if (matMem.has(id)) return matMem.get(id);
    return null;
  };

  S.materialsStats = async function () {
    try { await S.materialsReady; } catch (e) {}
    const db = await openMDB();
    if (!db) return { ok: false, count: 0, bytes: 0 };
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(MDB_STORE, 'readonly');
        const req = tx.objectStore(MDB_STORE).openCursor();
        let count = 0, bytes = 0;
        req.onsuccess = function () {
          const cur = req.result;
          if (!cur) return resolve({ ok: true, count: count, bytes: bytes });
          const v = cur.value;
          bytes += typeof v === 'string' ? v.length * 2 : (v && v.size) || 0;
          count++;
          cur.continue();
        };
        req.onerror = function () { resolve({ ok: false, count: 0, bytes: 0 }); };
      } catch (e) { resolve({ ok: false, count: 0, bytes: 0 }); }
    });
  };

  async function saveMaterialsToIdb(id, json, prev) {
    try {
      const ready = matReady || hydrateMaterials();
      try { await ready; } catch (e) {}
      const ok = await idbWrite(id, json);
      if (!ok) throw new Error('idb');
      /* 释放 localStorage：把旧的大 JSON 换成几十字节标记 */
      writeMatMarker(id);
      return true;
    } catch (e) {
      if (prev !== undefined) matMem.set(id, prev);
      else matMem.delete(id);
      return false;
    }
  }

  S.saveMaterials = function (id, data) {
    id = id || 'ta';
    if (!data || typeof data !== 'object') data = {};
    matDirty.add(id);
    const prev = matMem.has(id) ? matMem.get(id) : undefined;
    matMem.set(id, data);
    let json;
    try { json = JSON.stringify(data); }
    catch (e) { U.toast('本地存储空间不足，这次没有保存成功'); return false; }
    if (json.length <= MAT_LS_MAX) {
      try {
        localStorage.setItem(K.materials(id), json);
        idbDelete(id);
        matPing(id);
        return true;
      } catch (e) {}
    }
    saveMaterialsToIdb(id, json, prev).then(function (ok) {
      if (ok) matPing(id);
      else { try { U.toast('本地存储空间不足，这次没有保存成功'); } catch (e) {} }
    });
    return true;
  };

  S.saveMaterialsAsync = async function (id, data) {
    id = id || 'ta';
    if (!data || typeof data !== 'object') data = {};
    matDirty.add(id);
    const prev = matMem.has(id) ? matMem.get(id) : undefined;
    matMem.set(id, data);
    let json;
    try { json = JSON.stringify(data); }
    catch (e) { return false; }
    if (json.length <= MAT_LS_MAX) {
      try {
        localStorage.setItem(K.materials(id), json);
        await idbDelete(id);
        matPing(id);
        return true;
      } catch (e) {}
    }
    let ok = await saveMaterialsToIdb(id, json, prev);
    if (!ok) {
      /* 最终兜底：IDB 被禁用时再试一次直接写 localStorage */
      try {
        localStorage.setItem(K.materials(id), json);
        matMem.set(id, data);
        matPing(id);
        ok = true;
      } catch (e) {}
    }
    return ok;
  };

  /* 其它视图 / iframe 改了素材库：同步内存并从 IDB 取最新副本 */
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.indexOf('yanio.materials.v1.') !== 0) return;
      const id = e.key.slice('yanio.materials.v1.'.length) || 'ta';
      if (e.newValue == null) {
        matMem.delete(id);
        matPing(id);
        return;
      }
      let d = null;
      try { d = JSON.parse(e.newValue); } catch (err) {}
      if (isMatMarker(d)) {
        const ready = matReady || hydrateMaterials();
        ready.catch(function () {}).then(function () { return idbReadOne(id); }).then(function (val) {
          let data = null;
          try { data = typeof val === 'string' ? JSON.parse(val) : val; } catch (err) {}
          if (data && typeof data === 'object') matMem.set(id, data);
          else matMem.delete(id);
          matPing(id);
        });
        return;
      }
      if (d && typeof d === 'object') matMem.set(id, d);
      matPing(id);
    });
  }

  /* ---------- 偏好 ---------- */
  S.prefs = function () {
    return S.load(K.prefs, {});
  };
  S.savePrefs = function (p) {
    return S.save(K.prefs, p);
  };

  /* ---------- 媒体库：Images 存 IndexedDB，JSON 里只留 mref ---------- */
  const DB_NAME = 'yanio-media';
  const DB_STORE = 'blobs';
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      let req;
      try { req = indexedDB.open(DB_NAME, 1); }
      catch (e) { return resolve(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
    return dbPromise;
  }

  const memUrl = new Map();   // name -> blob url / data url
  const memRaw = new Map();   // name -> original data url (for export)

  S.media = {
    ready: Promise.resolve(),
    boot() {
      const p = (async () => {
        try { if (S.materialsReady) await S.materialsReady; } catch (e) {}
        const db = await openDB();
        if (!db) return;
        try {
          const blobs = await new Promise((resolve) => {
            const tx = db.transaction(DB_STORE, 'readonly');
            const st = tx.objectStore(DB_STORE);
            const out = {};
            const keysReq = st.getAllKeys();
            keysReq.onsuccess = () => {
              const keys = keysReq.result || [];
              if (!keys.length) return resolve({});
              let left = keys.length;
              keys.forEach((key) => {
                const r = st.get(key);
                r.onsuccess = () => {
                  out[key] = r.result;
                  if (--left === 0) resolve(out);
                };
                r.onerror = () => { if (--left === 0) resolve(out); };
              });
            };
            keysReq.onerror = () => resolve({});
          });
          /* 旧版 localStorage 图片兜底键（yanio.media.*）：IDB 可用就搬进 IDB 腾配额 */
          try {
            const fallbackKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && k.indexOf('yanio.media.') === 0) fallbackKeys.push(k);
            }
            for (const k of fallbackKeys) {
              const name = k.slice('yanio.media.'.length);
              const data = localStorage.getItem(k);
              if (!name || !data) continue;
              if (!blobs[name]) {
                const ok = await new Promise((resolve) => {
                  try {
                    const tx = db.transaction(DB_STORE, 'readwrite');
                    tx.objectStore(DB_STORE).put(data, name);
                    tx.oncomplete = () => resolve(true);
                    tx.onerror = () => resolve(false);
                    tx.onabort = () => resolve(false);
                  } catch (e) { resolve(false); }
                });
                if (!ok) continue;
                blobs[name] = data;
              }
              try { localStorage.removeItem(k); } catch (e) {}
            }
          } catch (e) {}
          /* 旧版梦角手机截图（yanio.phone.shots.v1.*）整份存 localStorage，SVG 带壁纸时
             十几张就能把配额顶满；大图迁进 IDB，localStorage 里只留 mref。 */
          try {
            const shotKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && k.indexOf('yanio.phone.shots.v1.') === 0) shotKeys.push(k);
            }
            for (const k of shotKeys) {
              let arr = null;
              try { arr = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { arr = null; }
              if (!Array.isArray(arr)) continue;
              let changed = false;
              for (let i = 0; i < arr.length; i++) {
                const p = arr[i];
                if (!p || typeof p.src !== 'string' || p.src.indexOf('data:') !== 0 || p.src.length < 8000) continue;
                const name = 'phone-shot-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6);
                const ok = await new Promise((resolve) => {
                  try {
                    const tx = db.transaction(DB_STORE, 'readwrite');
                    tx.objectStore(DB_STORE).put(p.src, name);
                    tx.oncomplete = () => resolve(true);
                    tx.onerror = () => resolve(false);
                    tx.onabort = () => resolve(false);
                  } catch (e) { resolve(false); }
                });
                if (!ok) continue;
                memRaw.set(name, p.src);
                memUrl.set(name, p.src);
                p.src = 'mref:' + name;
                changed = true;
              }
              if (changed) { try { localStorage.setItem(k, JSON.stringify(arr)); } catch (e) {} }
            }
          } catch (e) {}
          Object.keys(blobs).forEach((name) => {
            const data = blobs[name];
            if (!data) return;
            memRaw.set(name, data);
            memUrl.set(name, data);
          });
        } catch (e) {}
      })();
      this.ready = p;
      return p;
    },

    /* force=true：不管多小都进 IndexedDB（字卡库批量导入用）。
       以前 <16000 字符的小图直接内联 dataURL 留在 localStorage，
       几千张表情包/图片字卡会把配额顶满，整次导入 setItem 失败＝「已导入 N 张」却一张不剩。 */
    async put(name, dataUrl, force) {
      if (!dataUrl) return '';
      if (!/^data:/.test(dataUrl)) return dataUrl;
      // 小图直接内联，避免为几 KB 的图建一条记录
      if (!force && dataUrl.length < 16000) return dataUrl;
      memRaw.set(name, dataUrl);
      memUrl.set(name, dataUrl);
      const db = await openDB();
      if (db) {
        try {
          await new Promise((resolve, reject) => {
            const tx = db.transaction(DB_STORE, 'readwrite');
            tx.objectStore(DB_STORE).put(dataUrl, name);
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('abort'));
          });
          return 'mref:' + name;
        } catch (e) {
          /* 字卡库批量导入必须落 IDB：别偷偷塞回 localStorage 顶爆配额 */
          if (force) throw e;
        }
      } else if (force) {
        throw new Error('IndexedDB 不可用');
      }
      try {
        localStorage.setItem('yanio.media.' + name, dataUrl);
        return 'mref:' + name;
      } catch (e) {
        return dataUrl;
      }
    },

    src(ref) {
      if (!ref) return '';
      const s = String(ref);
      if (s.indexOf('mref:') === 0) {
        const n = s.slice(5);
        if (memUrl.has(n)) return memUrl.get(n);
        try {
          const v = localStorage.getItem('yanio.media.' + n);
          if (v) { memUrl.set(n, v); memRaw.set(n, v); return v; }
        } catch (e) {}
        return '';
      }
      return s;
    },

    raw(ref) {
      if (!ref) return '';
      const s = String(ref);
      if (s.indexOf('mref:') === 0) {
        const n = s.slice(5);
        if (memRaw.has(n)) return memRaw.get(n);
        try { return localStorage.getItem('yanio.media.' + n) || ''; } catch (e) { return ''; }
      }
      return s;
    },

    /* 按名字取原始 dataURL：不依赖 boot，桌面上导出也能拿到 IndexedDB 里的图片 */
    async getRaw(name) {
      if (memRaw.has(name)) return memRaw.get(name);
      let v = '';
      try { v = localStorage.getItem('yanio.media.' + name) || ''; } catch (e) {}
      if (v) { memRaw.set(name, v); memUrl.set(name, v); return v; }
      const db = await openDB();
      if (!db) return '';
      try {
        return await new Promise((resolve) => {
          const tx = db.transaction(DB_STORE, 'readonly');
          const r = tx.objectStore(DB_STORE).get(name);
          r.onsuccess = () => resolve(r.result || '');
          r.onerror = () => resolve('');
        });
      } catch (e) {
        return '';
      }
    },

    /* 媒体库体积（查看存储用）：值都是 dataURL，按 UTF-16 每字符 2 字节算 */
    async stats() {
      const db = await openDB();
      if (!db) return { ok: false, count: 0, bytes: 0 };
      try {
        return await new Promise((resolve) => {
          const tx = db.transaction(DB_STORE, 'readonly');
          const req = tx.objectStore(DB_STORE).openCursor();
          let count = 0, bytes = 0;
          req.onsuccess = () => {
            const cur = req.result;
            if (!cur) return resolve({ ok: true, count, bytes });
            const v = cur.value;
            bytes += typeof v === 'string' ? v.length * 2 : (v && v.size) || 0;
            count++;
            cur.continue();
          };
          req.onerror = () => resolve({ ok: false, count: 0, bytes: 0 });
        });
      } catch (e) {
        return { ok: false, count: 0, bytes: 0 };
      }
    },

    isRef(v) { return typeof v === 'string' && v.indexOf('mref:') === 0; },

    nameFrom(ref) { return String(ref || '').replace(/^mref:/, ''); },

    /* 渲染后把 <img data-mref> 填上 */
    hydrate(root) {
      U.$$('[data-mref]', root || document).forEach((el) => {
        if (el.dataset.hydrated === '1') return;
        const s = S.media.src(el.dataset.mref);
        if (s) {
          if (el.tagName === 'IMG') el.src = s;
          else el.style.backgroundImage = 'url("' + s.replace(/"/g, '\\"') + '")';
        }
        el.dataset.hydrated = '1';
      });
    },

    async allRaw() {
      await this.ready;
      const out = {};
      memRaw.forEach((v, k) => { out[k] = v; });
      return out;
    },

    /* 删除一张图：相册删照片时顺手清掉，别在 IndexedDB 里留孤儿 */
    async remove(name) {
      if (!name) return;
      memUrl.delete(name);
      memRaw.delete(name);
      try { localStorage.removeItem('yanio.media.' + name); } catch (e) {}
      const db = await openDB();
      if (!db) return;
      try {
        await new Promise((resolve) => {
          const tx = db.transaction(DB_STORE, 'readwrite');
          tx.objectStore(DB_STORE).delete(name);
          tx.oncomplete = resolve;
          tx.onerror = resolve;
          tx.onabort = resolve;
        });
      } catch (e) {}
    }
  };

  /* ---------- 整体导出 / 导入 ----------
     v2：一次带走全部 yanio.* 键（桌面 / 聊天 / 外观 / 状态 / 手机 / 素材 / 偏好）
     与用到的图片字节，换台机器能原样回来；v1 的旧备份仍可导入。 */
  function walkRefs(node, out) {
    if (!node) return;
    if (typeof node === 'string') {
      if (S.media.isRef(node)) out[S.media.nameFrom(node)] = 1;
      return;
    }
    if (Array.isArray(node)) { node.forEach((v) => walkRefs(v, out)); return; }
    if (typeof node === 'object') Object.keys(node).forEach((k) => walkRefs(node[k], out));
  }

  S.exportAll = async function () {
    try { if (S.materialsReady) await S.materialsReady; } catch (e) {}
    const ls = {};
    const refs = {};
    const takeRaw = function (k, raw) {
      ls[k] = raw;
      /* 图片兜底键本身就是 dataURL，不用再解析引用 */
      if (k.indexOf('yanio.media.') !== 0) {
        try { walkRefs(JSON.parse(raw), refs); } catch (e) {}
      }
    };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('yanio.') !== 0) continue;
        let raw = localStorage.getItem(k);
        if (raw == null) continue;
        /* 素材库大数据存在 IDB，localStorage 只有标记：导出时还原成完整 JSON，
           这样旧备份导入与新备份导出仍是同一份数据结构。 */
        if (k.indexOf('yanio.materials.v1.') === 0) {
          let marker = false;
          try { marker = isMatMarker(JSON.parse(raw)); } catch (e) {}
          if (marker) {
            const id = k.slice('yanio.materials.v1.'.length) || 'ta';
            if (!matMem.has(id)) continue;
            raw = JSON.stringify(matMem.get(id));
          }
        }
        takeRaw(k, raw);
      }
      /* 标记键可能因 localStorage 满了没写进去：IDB 里有内存副本的也带上 */
      for (const [id, data] of matMem) {
        const k = K.materials(id);
        if (k in ls) continue;
        try { takeRaw(k, JSON.stringify(data)); } catch (e) {}
      }
    } catch (e) {}
    const media = {};
    for (const name of Object.keys(refs)) {
      const raw = await S.media.getRaw(name);
      if (raw) media[name] = raw;
    }
    const payload = {
      app: 'yanio',
      version: 2,
      exportedAt: Date.now(),
      ls: ls
    };
    if (Object.keys(media).length) payload.media = media;
    return payload;
  };

  S.importAll = async function (payload) {
    if (!payload || payload.app !== 'yanio') throw new Error('不是 yanio 的备份文件');
    try { if (S.materialsReady) await S.materialsReady; } catch (e) {}
    if (payload.media && typeof payload.media === 'object') {
      for (const name of Object.keys(payload.media)) {
        await S.media.put(name, payload.media[name]);
      }
    }
    /* v2：整份覆盖，备份里没有的本机 yanio.* 键也一起收掉 */
    if (payload.ls && typeof payload.ls === 'object') {
      const keep = {};
      Object.keys(payload.ls).forEach((k) => {
        const v = payload.ls[k];
        if (typeof k === 'string' && k.indexOf('yanio.') === 0 && typeof v === 'string') keep[k] = v;
      });
      /* 素材库单独走 saveMaterialsAsync：大数据落 IDB，不再撞 localStorage 配额 */
      const matIds = new Set();
      for (const k of Object.keys(keep)) {
        if (k.indexOf('yanio.materials.v1.') !== 0) continue;
        let parsed = null;
        try { parsed = JSON.parse(keep[k]); } catch (e) {}
        if (parsed && typeof parsed === 'object' && !isMatMarker(parsed)) {
          const id = k.slice('yanio.materials.v1.'.length) || 'ta';
          const ok = await S.saveMaterialsAsync(id, parsed);
          if (!ok) throw new Error('本地存储空间不足，导入没有完成');
          matIds.add(id);
          delete keep[k];
        }
      }
      Object.keys(keep).forEach((k) => {
        try { localStorage.setItem(k, keep[k]); }
        catch (e) { throw new Error('本地存储空间不足，导入没有完成'); }
      });
      const dead = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || k.indexOf('yanio.') !== 0) continue;
          if (k.indexOf('yanio.materials.v1.') === 0) {
            const id = k.slice('yanio.materials.v1.'.length) || 'ta';
            if (matIds.has(id)) continue;
            dead.push(k);
            continue;
          }
          if (!(k in keep)) dead.push(k);
        }
      } catch (e) {}
      dead.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      /* 素材库 IDB 里备份没有的也删掉，避免旧数据复活 */
      for (const id of Array.from(matMem.keys())) {
        if (matIds.has(id)) continue;
        matMem.delete(id);
        try { await idbDelete(id); } catch (e) {}
      }
      matPing('');
      return null;
    }
    /* v1：按字段合并 */
    const chat = payload.chat;
    const id = chat && chat.profile ? chat.profile.id : 'ta';
    if (chat) S.saveChat(chat);
    if (payload.phone) S.savePhone(id, payload.phone);
    if (payload.materials) await S.saveMaterialsAsync(id, payload.materials);
    if (payload.prefs) S.savePrefs(payload.prefs);
    return id;
  };

  /* ---------- 全部清空：本机 yanio.* 键 + 媒体库 + 素材库 IDB ---------- */
  S.wipeAll = async function () {
    try { if (S.materialsReady) await S.materialsReady; } catch (e) {}
    const keys = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('yanio.') === 0) keys.push(k);
      }
    } catch (e) {}
    keys.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
    matMem.clear();
    matDirty.clear();
    try {
      const mdb = await openMDB();
      if (mdb) {
        await new Promise((resolve) => {
          try {
            const tx = mdb.transaction(MDB_STORE, 'readwrite');
            tx.objectStore(MDB_STORE).clear();
            tx.oncomplete = resolve;
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch (e) { resolve(); }
        });
      }
    } catch (e) {}
    try {
      const db = await openDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(DB_STORE, 'readwrite');
            tx.objectStore(DB_STORE).clear();
            tx.oncomplete = resolve;
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch (e) { resolve(); }
        });
      }
    } catch (e) {}
    memUrl.clear();
    memRaw.clear();
    matPing('');
    return keys.length;
  };

  S.wipePhone = function (id) {
    S.remove(K.phone(id));
  };
  S.wipeMaterials = function (id) {
    id = id || 'ta';
    S.remove(K.materials(id));
    matMem.delete(id);
    idbDelete(id);
  };

  Y.store = S;
})();
