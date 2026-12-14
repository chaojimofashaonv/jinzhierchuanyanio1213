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

  S.save = function (key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      U.toast('本地存储空间不足，这次没有保存成功');
      return false;
    }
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

  /* ---------- 素材 ---------- */
  S.materials = function (id) {
    return S.load(K.materials(id), null);
  };
  S.saveMaterials = function (id, data) {
    return S.save(K.materials(id), data);
  };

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
          });
          return 'mref:' + name;
        } catch (e) {}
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
    const ls = {};
    const refs = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('yanio.') !== 0) continue;
        const raw = localStorage.getItem(k);
        if (raw == null) continue;
        ls[k] = raw;
        /* 图片兜底键本身就是 dataURL，不用再解析引用 */
        if (k.indexOf('yanio.media.') !== 0) {
          try { walkRefs(JSON.parse(raw), refs); } catch (e) {}
        }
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
      Object.keys(keep).forEach((k) => {
        try { localStorage.setItem(k, keep[k]); }
        catch (e) { throw new Error('本地存储空间不足，导入没有完成'); }
      });
      const dead = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf('yanio.') === 0 && !(k in keep)) dead.push(k);
        }
      } catch (e) {}
      dead.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      return null;
    }
    /* v1：按字段合并 */
    const chat = payload.chat;
    const id = chat && chat.profile ? chat.profile.id : 'ta';
    if (chat) S.saveChat(chat);
    if (payload.phone) S.savePhone(id, payload.phone);
    if (payload.materials) S.saveMaterials(id, payload.materials);
    if (payload.prefs) S.savePrefs(payload.prefs);
    return id;
  };

  /* ---------- 全部清空：本机 yanio.* 键 + 媒体库 ---------- */
  S.wipeAll = async function () {
    const keys = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('yanio.') === 0) keys.push(k);
      }
    } catch (e) {}
    keys.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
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
    return keys.length;
  };

  S.wipePhone = function (id) {
    S.remove(K.phone(id));
  };
  S.wipeMaterials = function (id) {
    S.remove(K.materials(id));
  };

  Y.store = S;
})();
