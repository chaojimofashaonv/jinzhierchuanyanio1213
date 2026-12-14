/* yanio · TA 的手机应用：浏览器搜索记录 */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const M = Y.materials;
  const H = Y.phoneAppsShared;
  const esc = H.esc, empty = H.empty;

  function searchResult(item) {
    const results = M.DEF.results;
    const start = U.hash(item.q) % results.length;
    const picked = [results[start], results[(start + 2) % results.length], results[(start + 4) % results.length]];
    return '<div class="result-head"><span>' + esc(item.cat) + ' · ' + U.dateLabel(item.at, true) + '</span><b>' + esc(item.q) + '</b></div>' +
      picked.map((r) => '<div class="result"><h4>' + esc(r.title) + '</h4><p>' + esc(r.text) + '</p><span>' + esc(item.q) + ' · 搜索记录</span></div>').join('') +
      '<div class="app-note">这是梦角当时看到的页面摘要，留在手机的搜索记录里。</div>';
  }

  Y.phoneApps.register('browser', {
    render(ctx, d) {
      if (ctx.view === 'search' && ctx.search) {
        const item = (d.search || []).find((x) => x.id === ctx.search);
        if (item) return { title: '搜索记录', sub: U.dateLabel(item.at, true), body: searchResult(item) };
      }
      const list = (d.search || []).slice().sort((a, b) => b.at - a.at);
      if (!list.length) return { title: '浏览器', sub: '搜索记录', body: empty('没有搜索记录') };
      let lastDay = '';
      const rows = list.slice(0, 60).map((x) => {
        const day = U.dayKey(x.at);
        let sep = '';
        if (day !== lastDay) {
          lastDay = day;
          sep = '<div class="cal-sec">' + esc(U.dayHead(x.at)) + '</div>';
        }
        return sep + '<button class="search-row" type="button" data-search="' + esc(x.id) + '">' +
          '<span class="q"><b>' + esc(x.q) + '</b><span>' + esc(x.note || '') + '</span></span>' +
          '<span class="search-mark">' + esc(x.cat) + '</span>' +
          '<time>' + U.hm(x.at) + '</time></button>';
      }).join('');
      return { title: '浏览器', sub: '梦角搜过 ' + list.length + ' 次', body: '<div class="list">' + rows + '</div>' };
    },

    bind(ctx, root, rerender) {
      root.querySelectorAll('[data-search]').forEach((b) => b.addEventListener('click', () => {
        ctx.view = 'search';
        ctx.search = b.dataset.search;
        rerender();
      }));
    }
  });
})();
