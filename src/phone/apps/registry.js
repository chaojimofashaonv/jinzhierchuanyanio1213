/* yanio · TA 的手机：应用注册表 */
(function () {
  const APPS = {};
  window.Y.phoneApps = {
    render(key, ctx, data) {
      const app = APPS[key];
      if (!app) return { title: '应用', body: '<div class="app-empty"><b>这个应用还没有准备好</b></div>' };
      return app.render(ctx || {}, data);
    },
    bind(key, ctx, root, rerender, data) {
      const app = APPS[key];
      if (app && app.bind) app.bind(ctx || {}, root, rerender, data);
    },
    stop(key, ctx) {
      const app = APPS[key];
      if (app && typeof app.stop === 'function') {
        try { app.stop(ctx || {}); } catch (e) {}
      }
    },
    register(key, def) { APPS[key] = def; },
    apps: APPS
  };
})();
