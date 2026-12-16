/* yanio · 全站 IndexedDB 存储层
   把原先分散在 localStorage 的 yanio.* 数据迁到 IndexedDB `yanio-state`（kv 仓库），
   然后用内存缓存 + 同步 Storage 外观接管 window.localStorage：
   - 启动时先把 IndexedDB 全量读进内存；旧 localStorage 的数据首次启动自动迁入并清理；
   - 读全部走内存仍然同步；写先改内存，再按批次原子写入 IndexedDB（durability: strict）；
   - 多标签页 / iframe 用 BroadcastChannel 同步并派发 storage 事件，保持原有监听器有效；
   - IndexedDB 不可用、打开超时或迁移失败时原样退回 localStorage，不丢数据。
   入口 HTML 里的其它脚本统一延迟到 window.YanioStorage.ready 后再按原顺序执行。 */
(function () {
  'use strict';
  var DB_NAME = 'yanio-state';
  var STORE = 'kv';
  var CHANNEL = 'yanio-state-sync';
  var READY_TIMEOUT = 8000;
  var nativeLS = null;
  try { nativeLS = window.localStorage; } catch (e) {}
  var mem = new Map();
  var db = null;
  var mode = 'pending';
  var finished = false;
  var tabId = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  var channel = null;
  var pending = new Map();
  var flushing = false;
  var flushWaiters = [];
  var failNotifiedAt = 0;

  window.YanioStorage = {
    ready: null,
    mode: function () { return mode; },
    dbName: DB_NAME,
    flush: function () {
      if (mode !== 'idb') return Promise.resolve();
      return new Promise(function (resolve) {
        flushWaiters.push(resolve);
        if (!flushing && !pending.size) resolveWaiters();
        else if (!flushing) runFlush();
      });
    }
  };

  function notifyFail(msg) {
    var now = Date.now();
    if (now - failNotifiedAt < 3000) return;
    failNotifiedAt = now;
    try {
      if (window.Y && Y.util && typeof Y.util.saveFail === 'function') Y.util.saveFail(msg);
    } catch (e) {}
    try { console.warn('[yanio-storage] ' + msg); } catch (e) {}
  }

  function resolveWaiters() {
    if (flushing || pending.size) return;
    var list = flushWaiters;
    flushWaiters = [];
    list.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  function openDB() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      var req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return resolve(null); }
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      req.onupgradeneeded = function () {
        try {
          var d = req.result;
          if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
        } catch (e) {}
      };
      req.onsuccess = function () { finish(req.result); };
      req.onerror = function () { finish(null); };
      req.onblocked = function () { finish(null); };
    });
  }

  function readAll(database) {
    return new Promise(function (resolve) {
      try {
        var tx = database.transaction(STORE, 'readonly');
        var store = tx.objectStore(STORE);
        var out = new Map();
        var req = store.openCursor();
        req.onsuccess = function () {
          var cur = req.result;
          if (cur) {
            out.set(String(cur.key), String(cur.value));
            try { cur.continue(); } catch (e) { resolve(out); }
          } else resolve(out);
        };
        req.onerror = function () { resolve(null); };
        tx.onabort = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  function makeTx(database, modeName) {
    try { return database.transaction(STORE, modeName, { durability: 'strict' }); }
    catch (e) { return database.transaction(STORE, modeName); }
  }

  function applyBatch(database, batch) {
    return new Promise(function (resolve) {
      try {
        var tx = makeTx(database, 'readwrite');
        var store = tx.objectStore(STORE);
        batch.forEach(function (entry) {
          if (entry[1] == null) store.delete(entry[0]);
          else store.put(entry[1], entry[0]);
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
        tx.onabort = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }

  function collectNative() {
    var out = [];
    if (!nativeLS) return out;
    try {
      for (var i = 0; i < nativeLS.length; i++) {
        var k = nativeLS.key(i);
        if (k == null) continue;
        var v = nativeLS.getItem(k);
        if (v != null) out.push([String(k), String(v)]);
      }
    } catch (e) {}
    return out;
  }

  function cleanupNative(stored, entries) {
    if (!nativeLS) return;
    entries.forEach(function (entry) {
      if (!stored.has(entry[0])) return;
      if (stored.get(entry[0]) !== entry[1]) return;
      try { nativeLS.removeItem(entry[0]); } catch (e) {}
    });
  }

  function fallbackNative(batch) {
    if (!nativeLS) {
      notifyFail('本地存储不可用，这次改动没保存上');
      return;
    }
    var failed = false;
    batch.forEach(function (entry) {
      try {
        if (entry[1] == null) nativeLS.removeItem(entry[0]);
        else nativeLS.setItem(entry[0], entry[1]);
      } catch (e) { failed = true; }
    });
    if (failed) notifyFail('IndexedDB 写入失败，数据没能完整保存；请检查浏览器存储空间');
  }

  function runFlush() {
    if (mode !== 'idb' || !db || flushing) return;
    if (!pending.size) { resolveWaiters(); return; }
    flushing = true;
    var batch = Array.from(pending.entries());
    pending.clear();
    applyBatch(db, batch).then(function (ok) {
      if (!ok) fallbackNative(batch);
      flushing = false;
      if (pending.size) runFlush();
      else resolveWaiters();
    });
  }

  function enqueue(key, value) {
    pending.set(key, value);
    if (!flushing) Promise.resolve().then(function () { runFlush(); });
  }

  function broadcast(key, oldValue, newValue, isClear) {
    if (!channel) return;
    try {
      channel.postMessage({ tab: tabId, key: key, oldValue: oldValue, newValue: newValue, clear: !!isClear });
    } catch (e) {}
  }

  function dispatchStorage(key, oldValue, newValue) {
    var ev;
    try {
      ev = new StorageEvent('storage', { key: key, oldValue: oldValue, newValue: newValue, url: location.href });
    } catch (e) {
      try {
        ev = document.createEvent('StorageEvent');
        ev.initStorageEvent('storage', false, false, key, oldValue, newValue, location.href, null);
      } catch (e2) { return; }
    }
    try { window.dispatchEvent(ev); } catch (e) {}
  }

  function setupChannel() {
    try {
      if (typeof BroadcastChannel === 'function') channel = new BroadcastChannel(CHANNEL);
    } catch (e) { channel = null; }
    if (!channel) return;
    channel.onmessage = function (ev) {
      var d = ev && ev.data;
      if (!d || d.tab === tabId) return;
      if (d.clear) {
        mem.clear();
        dispatchStorage(null, null, null);
        return;
      }
      if (d.key == null) return;
      var key = String(d.key);
      var old = mem.has(key) ? mem.get(key) : null;
      var next = d.newValue == null ? null : String(d.newValue);
      if (next == null) mem.delete(key);
      else mem.set(key, next);
      dispatchStorage(key, old, next);
    };
  }

  function installShim(initial) {
    mem = initial;
    var shim = {
      get length() { return mem.size; },
      key: function (index) {
        var i = Number(index);
        if (!isFinite(i) || i < 0 || i >= mem.size) return null;
        var n = 0;
        var it = mem.keys();
        var step = it.next();
        while (!step.done) {
          if (n === i) return step.value;
          n++;
          step = it.next();
        }
        return null;
      },
      getItem: function (key) {
        key = String(key);
        return mem.has(key) ? mem.get(key) : null;
      },
      setItem: function (key, value) {
        key = String(key);
        value = String(value);
        var old = mem.has(key) ? mem.get(key) : null;
        if (old === value) return;
        mem.set(key, value);
        enqueue(key, value);
        broadcast(key, old, value, false);
      },
      removeItem: function (key) {
        key = String(key);
        if (!mem.has(key)) return;
        var old = mem.get(key);
        mem.delete(key);
        enqueue(key, null);
        broadcast(key, old, null, false);
      },
      clear: function () {
        if (!mem.size) return;
        var keys = Array.from(mem.keys());
        mem.clear();
        keys.forEach(function (k) { pending.set(k, null); });
        if (!flushing) Promise.resolve().then(function () { runFlush(); });
        broadcast(null, null, null, true);
      }
    };
    try {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        enumerable: true,
        get: function () { return shim; }
      });
    } catch (e) {
      try {
        Object.defineProperty(Window.prototype, 'localStorage', {
          configurable: true,
          get: function () { return shim; }
        });
      } catch (e2) { return false; }
    }
    try { if (window.localStorage !== shim) return false; } catch (e) { return false; }
    window.YanioStorage.shim = shim;
    return true;
  }

  function hydrate() {
    return openDB().then(function (database) {
      if (!database || finished) return false;
      db = database;
      return readAll(database).then(function (stored) {
        if (!stored || finished) return false;
        var nativeEntries = collectNative();
        var missing = [];
        nativeEntries.forEach(function (entry) {
          if (!stored.has(entry[0])) {
            stored.set(entry[0], entry[1]);
            missing.push(entry);
          }
        });
        var prepare = missing.length ? applyBatch(database, missing) : Promise.resolve(true);
        return prepare.then(function (ok) {
          if (!ok || finished) return false;
          if (!installShim(stored)) return false;
          cleanupNative(stored, nativeEntries);
          return true;
        });
      });
    });
  }

  var resolveReady;
  window.YanioStorage.ready = new Promise(function (resolve) { resolveReady = resolve; });

  function finish(ok) {
    if (finished) return;
    finished = true;
    if (ok) {
      mode = 'idb';
      setupChannel();
      try {
        window.addEventListener('pagehide', function () {
          try { window.YanioStorage.flush(); } catch (e) {}
        });
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'hidden') {
            try { window.YanioStorage.flush(); } catch (e) {}
          }
        });
      } catch (e) {}
    } else {
      mode = 'native';
    }
    try { resolveReady(!!ok); } catch (e) {}
  }

  setTimeout(function () { if (!finished) finish(false); }, READY_TIMEOUT);
  if (!window.indexedDB) {
    finish(false);
  } else {
    hydrate().then(function (ok) { finish(!!ok); }, function () { finish(false); });
  }
})();
