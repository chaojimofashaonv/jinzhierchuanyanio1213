/* yanio · Service Worker（后台通知 + 弱网离线兜底）
   1. 后台通知：接住系统通知的点击，把用户送回站内（优先复用已开的窗口，没有就开 index.html#chat）；
      页面切到后台 / 锁屏后也靠它把 TA 的消息交给系统通知。
   2. 弱网兜底：手机上走流量时 GitHub Pages 经常直接「响应时间过长」，连 HTML 都回不来。
      这里把首页和同源静态资源存一份：导航先走网络，4 秒没回音就用上一次能用的那份，
      已经进过一次站的人，之后信号再差也能秒开，不再白屏等超时。
   —— 发版约定不变：资源 URL 自带 ?v=构建号，新构建是全新 URL，缓存不会把新旧文件混着用。
      导航文档「先网络后缓存」，静态资源「先缓存」；天气 / MiniMax 等第三方一律不接管。
   本机调试（localhost / 127.0.0.1）默认不接管，地址带 ?sw=1 才开启离线缓存（注册时带 local=1），
   免得本地改完文件刷新还是旧的一份。 */
var CACHE = 'yanio-offline-v2';
var NAV_TIMEOUT = 4000;          // 首页最多等网络 4 秒，超时就用缓存（断网时 fetch 自己会立刻失败）
var PRECACHE = ['./', 'manifest.webmanifest'];

var SELF_URL = new URL(self.location.href);
var SCOPE = self.registration.scope;
var ROOT_PATH = new URL('./', SCOPE).pathname;
var SHELL = new URL('./', SCOPE).href;
var LOCAL = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(SELF_URL.hostname) || /\.local$/.test(SELF_URL.hostname);
var FORCE_LOCAL = SELF_URL.searchParams.get('local') === '1';
var OFFLINE_OK = !LOCAL || FORCE_LOCAL;

self.addEventListener('install', function (event) {
  var job = OFFLINE_OK ? caches.open(CACHE).then(function (cache) {
    /* 预缓存失败不算安装失败：GitHub 抽风时也要能装上，之后访问时再自动补 */
    return Promise.all(PRECACHE.map(function (url) {
      return cache.add(new Request(url, { cache: 'no-cache' })).catch(function () {});
    }));
  }) : Promise.resolve();
  event.waitUntil(job.then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (key) {
      /* 只清自己以前版本留下的缓存，不碰同域其它应用的 */
      if (key !== CACHE && /^yanio-offline-/.test(key)) return caches.delete(key);
    }));
  }).then(function () {
    return self.clients.claim();
  }));
});

/* ---------- 工具 ---------- */

function put(key, res) {
  return caches.open(CACHE).then(function (cache) {
    return cache.put(key, res).catch(function () {});
  }).catch(function () {});
}

function networkFirst(req) {
  return new Promise(function (resolve, reject) {
    var settled = false;
    var timer = setTimeout(function () {
      settled = true;
      reject(new Error('nav-timeout'));
    }, NAV_TIMEOUT);
    fetch(req, { cache: 'reload' }).then(function (res) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    }, function (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

/* 存导航文档：首页只存一份稳定键（?v= / ?fresh= 每次都不一样，存了也命中不了），
   内部视图按原 URL 存（聊天 / 手机各自一份）。 */
function rememberDoc(req, res) {
  if (!res || !res.ok || res.type !== 'basic') return Promise.resolve();
  var url;
  try { url = new URL(req.url); } catch (e) { return Promise.resolve(); }
  var isRoot = url.pathname === ROOT_PATH || url.pathname === ROOT_PATH + 'index.html' || url.pathname + '/' === ROOT_PATH;
  return caches.open(CACHE).then(function (cache) {
    if (isRoot) return cache.put(SHELL, res).catch(function () {});
    return cache.put(req, res).catch(function () {});
  }).catch(function () {});
}

function offlinePage() {
  var html = '<!doctype html><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>yanio</title><body style="margin:0;min-height:100vh;display:flex;align-items:center;' +
    'justify-content:center;background:#f0f0f0;color:#2b2925;' +
    'font:400 13px/1.9 -apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;text-align:center">' +
    '<div><div style="font:600 20px/1 Georgia,serif;letter-spacing:.42em;text-indent:.42em;margin-bottom:18px">YANIO</div>' +
    '<p style="margin:0 0 16px;color:#9a968e">网络还没回来</p>' +
    '<button onclick="location.reload()" style="font:inherit;color:#2b2925;background:none;border:0;' +
    'border-bottom:1px solid currentColor;padding:0 0 2px">重新加载</button></div>' +
    '<script>addEventListener("online",function(){location.reload()})<\/script>';
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function blankFrame() {
  return new Response('<!doctype html><meta charset="utf-8">' +
    '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
    'background:transparent;color:#9a968e;font:400 12px/1.8 -apple-system,\'PingFang SC\',sans-serif">' +
    '这里还没下载好，连上网再打开试试</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

/* ---------- 请求 ---------- */

self.addEventListener('fetch', function (event) {
  if (!OFFLINE_OK) return;
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== SELF_URL.origin) return;                  // 天气 / MiniMax 等第三方不接管
  if (/\/version\.json$/.test(url.pathname)) return;            // 版号自检必须实时
  if (url.pathname === SELF_URL.pathname) return;               // sw.js 自己不缓存
  if (req.headers.get('range')) return;                         // 音频分段不缓存

  var isDoc = req.mode === 'navigate' || req.destination === 'document';
  if (isDoc) {
    var isRoot = url.pathname === ROOT_PATH || url.pathname === ROOT_PATH + 'index.html' || url.pathname + '/' === ROOT_PATH;
    event.respondWith(networkFirst(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        try { event.waitUntil(rememberDoc(req, res.clone())); } catch (e) {}
        return res;
      }
      /* 5xx / 404（GitHub Pages 发版空窗）也别把人挡在错误页，先给上次能用的 */
      return caches.open(CACHE).then(function (cache) {
        return (isRoot ? cache.match(SHELL) : cache.match(req)).then(function (hit) {
          return hit || res;
        });
      });
    }).catch(function () {
      return caches.open(CACHE).then(function (cache) {
        return isRoot ? cache.match(SHELL) : cache.match(req);
      }).then(function (hit) {
        if (hit) return hit;
        return isRoot ? offlinePage() : blankFrame();
      });
    }));
    return;
  }

  /* 静态资源：缓存有就直接给（?v= 已含构建号，本来就不会串版本） */
  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          try { event.waitUntil(put(req, copy)); } catch (e) {}
        }
        return res;
      }).catch(function (err) {
        /* 只给图片 / 字体兜个旧版：脚本和样式绝不跨版本混用 */
        if (req.destination === 'image' || req.destination === 'font') {
          return cache.match(req, { ignoreSearch: true }).then(function (h) {
            return h || Promise.reject(err);
          });
        }
        return Promise.reject(err);
      });
    });
  }));
});

/* ---------- 页面回填缓存 ----------
   SW 常常是在首屏资源已经开始下载之后才接管（install → claim），
   首屏那几十个文件不会被 fetch 事件碰到。页面 load 后把本次真正用到的同源资源列一遍发过来，
   这里补存一份（基本都还在浏览器 HTTP 缓存里，不额外吃多少流量）。
   不补这一份的话，第一次（最慢的那次）进来的人，第二次断网仍然会缺 JS / CSS。 */
self.addEventListener('message', function (event) {
  var data = event.data;
  if (!data || data.type !== 'yanio:cache' || !data.urls || !data.urls.length) return;
  var origin = SELF_URL.origin;
  var jobs = data.urls.slice(0, 300).map(function (raw) {
    var href;
    try {
      var u = new URL(raw, SCOPE);
      if (u.origin !== origin) return null;               // 外部资源不接管
      if (/\/version\.json$/.test(u.pathname)) return null; // 版号不存
      href = u.href;
    } catch (e) { return null; }
    return caches.open(CACHE).then(function (cache) {
      return cache.match(href).then(function (hit) {
        if (hit) return;
        return fetch(href).then(function (res) {
          if (res && res.ok && res.type === 'basic') return cache.put(href, res);
        }).catch(function () {});
      });
    }).catch(function () {});
  });
  event.waitUntil(Promise.all(jobs));
});

/* ---------- 通知点击 ---------- */
self.addEventListener('notificationclick', function (event) {
  var note = event.notification;
  var tag = (note && note.tag) || '';
  try { note.close(); } catch (e) {}

  event.waitUntil((function () {
    return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      if (list && list.length) {
        var client = list[0];
        return Promise.resolve(client.focus()).catch(function () {}).then(function () {
          try { client.postMessage({ type: 'yanio:notify-click', tag: tag }); } catch (e) {}
        });
      }
      /* 站内没有窗口：新开一页，带上 #chat 让路由直接进聊天 */
      return self.clients.openWindow('./#chat');
    });
  })());
});
