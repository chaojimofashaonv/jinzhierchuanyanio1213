/* yanio · 后台定时器兜底
   浏览器会对隐藏页面里的 setTimeout / setInterval 做节流（先降到 1 秒一次，
   长时间隐藏后进一步降到约 1 分钟一次，甚至冻结整页）。消息回复、主动消息、
   动态排期、偷拿手机与通知派发都依赖定时器，切到后台后就会明显延迟，
   等切回前台时积压的回调又一次性跑完。

   这里把较长（>= 250ms）的定时器交给一个内联 Web Worker 计时，
   回调仍回到主页面原线程执行；Worker 不可用 / 创建失败时自动退回原生定时器。
   短定时器（动画、输入节流等）保持原生，避免无谓的消息往返。 */
(function () {
  'use strict';
  if (window.__yanioBgTimer) return;
  window.__yanioBgTimer = true;

  var W = window.Worker;
  if (!W) return;

  var nativeSetTimeout = window.setTimeout;
  var nativeClearTimeout = window.clearTimeout;
  var nativeSetInterval = window.setInterval;
  var nativeClearInterval = window.clearInterval;
  var MIN_MS = 250;
  /* 从大号起步，避免和本脚本加载前已经排过的原生定时器 id 撞车 */
  var seq = 700000000;
  var pending = Object.create(null);
  var worker = null;
  var workerOk = false;

  var workerSrc = [
    'var timers = Object.create(null);',
    'self.onmessage = function (e) {',
    '  var d = e.data;',
    '  if (!d) return;',
    '  if (d.op === "set") {',
    '    if (d.repeat) {',
    '      timers[d.id] = setInterval(function () { self.postMessage({ id: d.id }); }, d.ms);',
    '    } else {',
    '      timers[d.id] = setTimeout(function () { delete timers[d.id]; self.postMessage({ id: d.id }); }, d.ms);',
    '    }',
    '  } else if (d.op === "clear") {',
    '    if (timers[d.id] != null) { clearTimeout(timers[d.id]); clearInterval(timers[d.id]); delete timers[d.id]; }',
    '  }',
    '};'
  ].join('\n');

  function runCallback(fn, args) {
    try {
      fn.apply(window, args);
    } catch (err) {
      /* 保持和原生定时器一致：错误走全局 error 事件，而不是吞在 Worker 消息处理里 */
      nativeSetTimeout(function () { throw err; }, 0);
    }
  }

  function onWorkerMessage(e) {
    var id = e && e.data && e.data.id;
    if (id == null) return;
    var rec = pending[id];
    if (!rec || !rec.worker) return;
    if (rec.type === 'timeout') {
      delete pending[id];
      runCallback(rec.fn, rec.args);
    } else if (rec.type === 'interval') {
      runCallback(rec.fn, rec.args);
    }
  }

  function onWorkerError() {
    /* Worker 运行出错：不再把新定时器交给它；已经挂在上面的 interval 用原生接回，
       避免某条周期任务从此消失。 */
    workerOk = false;
    worker = null;
    Object.keys(pending).forEach(function (key) {
      var rec = pending[key];
      if (!rec || !rec.worker) return;
      rec.worker = false;
      if (rec.type === 'interval') {
        rec.native = nativeSetInterval.call(window, function () { runCallback(rec.fn, rec.args); }, rec.ms);
      } else {
        var left = Math.max(0, rec.due - Date.now());
        rec.native = nativeSetTimeout.call(window, function () {
          if (!pending[key]) return;
          delete pending[key];
          runCallback(rec.fn, rec.args);
        }, left);
      }
    });
  }

  try {
    if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }
    var blobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
    worker = new W(blobUrl);
    worker.onmessage = onWorkerMessage;
    worker.onerror = onWorkerError;
    workerOk = true;
    /* 稍后再回收 blob URL：部分浏览器要等 Worker 脚本异步加载完 */
    nativeSetTimeout.call(window, function () {
      try { URL.revokeObjectURL(blobUrl); } catch (e) {}
    }, 10000);
  } catch (e) {
    worker = null;
    workerOk = false;
    return;
  }

  function nextId() {
    seq += 1;
    if (seq > 2000000000) seq = 700000001;
    return seq;
  }

  window.setTimeout = function (fn, ms) {
    if (typeof fn !== 'function') return nativeSetTimeout.apply(window, arguments);
    var delay = Number(ms);
    if (!isFinite(delay) || delay < 0) delay = 0;
    var args = Array.prototype.slice.call(arguments, 2);
    if (!workerOk || delay < MIN_MS) {
      var localId = nextId();
      var rec = { fn: fn, args: args, type: 'timeout', worker: false };
      rec.native = nativeSetTimeout.call(window, function () {
        if (!pending[localId]) return;
        delete pending[localId];
        runCallback(fn, args);
      }, delay);
      pending[localId] = rec;
      return localId;
    }
    var id = nextId();
    var item = { fn: fn, args: args, type: 'timeout', worker: true, due: Date.now() + delay };
    pending[id] = item;
    try {
      worker.postMessage({ op: 'set', id: id, ms: delay, repeat: false });
    } catch (e) {
      delete pending[id];
      workerOk = false;
      var retryId = nextId();
      var retryRec = { fn: fn, args: args, type: 'timeout', worker: false };
      retryRec.native = nativeSetTimeout.call(window, function () {
        if (!pending[retryId]) return;
        delete pending[retryId];
        runCallback(fn, args);
      }, delay);
      pending[retryId] = retryRec;
      return retryId;
    }
    return id;
  };

  window.setInterval = function (fn, ms) {
    if (typeof fn !== 'function') return nativeSetInterval.apply(window, arguments);
    var delay = Number(ms);
    if (!isFinite(delay) || delay < 0) delay = 0;
    var args = Array.prototype.slice.call(arguments, 2);
    if (!workerOk || delay < MIN_MS) {
      var localId = nextId();
      var rec = { fn: fn, args: args, type: 'interval', worker: false };
      rec.native = nativeSetInterval.call(window, function () {
        if (!pending[localId]) return;
        runCallback(fn, args);
      }, delay);
      pending[localId] = rec;
      return localId;
    }
    var id = nextId();
    var item = { fn: fn, args: args, type: 'interval', worker: true, ms: delay };
    pending[id] = item;
    try {
      worker.postMessage({ op: 'set', id: id, ms: delay, repeat: true });
    } catch (e) {
      delete pending[id];
      workerOk = false;
      var retryId = nextId();
      var retryRec = { fn: fn, args: args, type: 'interval', worker: false };
      retryRec.native = nativeSetInterval.call(window, function () {
        if (!pending[retryId]) return;
        runCallback(fn, args);
      }, delay);
      pending[retryId] = retryRec;
      return retryId;
    }
    return id;
  };

  function clearAny(id, nativeClear) {
    var rec = pending[id];
    if (!rec) {
      nativeClear.call(window, id);
      return;
    }
    delete pending[id];
    if (rec.native != null) {
      nativeClear.call(window, rec.native);
      return;
    }
    if (workerOk && worker) {
      try { worker.postMessage({ op: 'clear', id: id }); } catch (e) {}
    }
  }

  window.clearTimeout = function (id) { clearAny(id, nativeClearTimeout); };
  window.clearInterval = function (id) { clearAny(id, nativeClearInterval); };
})();
