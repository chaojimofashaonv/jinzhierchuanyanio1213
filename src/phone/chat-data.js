/* yanio · 聊天数据层（无 UI）：供 TA 的手机读取 / 写回 yanio.chat.v1 */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const S = Y.store;
  const C = {};
  let data = null;

  function seedMessages() {
    const d = U.daysAgoTs;
    const list = [
      { from: 'ta', kind: 'text', text: '今天过得怎么样？', at: d(4, 20, 41) },
      { from: 'me', kind: 'text', text: '还行，就是有点累', at: d(4, 20, 43) },
      { from: 'ta', kind: 'text', text: '吃饭了吗', at: d(4, 20, 44) },
      { from: 'me', kind: 'text', text: '还没，随便对付一下', at: d(4, 20, 45) },
      { from: 'ta', kind: 'text', text: '那不行。楼下那家还开着吗', at: d(4, 20, 46) },
      { from: 'me', kind: 'text', text: '应该开着', at: d(4, 20, 47) },
      { from: 'ta', kind: 'text', text: '去吃点热的，别又只喝咖啡', at: d(4, 20, 48) },
      { from: 'me', kind: 'text', text: '知道啦', at: d(4, 20, 49) },
      { from: 'ta', kind: 'sticker', text: '🐈', at: d(4, 20, 50) },

      { from: 'ta', kind: 'pic', art: 3, text: '路过一家店，看到这个', at: d(3, 12, 20) },
      { from: 'me', kind: 'text', text: '好看', at: d(3, 12, 21) },
      { from: 'ta', kind: 'text', text: '猜你会喜欢', at: d(3, 12, 22) },
      { from: 'me', kind: 'text', text: '你怎么知道', at: d(3, 12, 22) },
      { from: 'ta', kind: 'text', text: '你上次说过类似的话', at: d(3, 12, 24) },
      { from: 'ta', kind: 'card', text: '把今天记下来，一天一页。', card: { label: '随机字卡 · 抽取', no: 'NO.003', quote: '把今天记下来，\n一天一页。', foot: '共 128 张 · 抽到第 3 次', seal: '言' }, at: d(3, 12, 26) },

      { from: 'me', kind: 'text', text: '今天有点累', at: d(1, 22, 10) },
      { from: 'ta', kind: 'text', text: '那就早点休息，别硬撑', at: d(1, 22, 12) },
      { from: 'me', kind: 'text', text: '你也是', at: d(1, 22, 13) },
      { from: 'ta', kind: 'voice', dur: 6, text: '晚安，明天见', at: d(1, 22, 14) },
      { from: 'me', kind: 'sticker', text: '🌙', at: d(1, 22, 15) },
      { from: 'ta', kind: 'text', text: '我把手机放远一点了', at: d(1, 22, 16) },

      { from: 'ta', kind: 'text', text: '醒了没', at: d(0, 9, 12) },
      { from: 'me', kind: 'text', text: '刚醒', at: d(0, 9, 18) },
      { from: 'ta', kind: 'text', text: '今天降温，出门加件衣服', at: d(0, 9, 19) },
      { from: 'me', kind: 'text', text: '你那边呢', at: d(0, 9, 21) },
      { from: 'ta', kind: 'text', text: '我这边还好，就是风有点大', at: d(0, 9, 22) },
      { from: 'ta', kind: 'pic', art: 12, text: '刚看到的天', at: d(0, 14, 40) },
      { from: 'me', kind: 'text', text: '好看', at: d(0, 14, 41) },
      { from: 'ta', kind: 'text', text: '发给你看看', at: d(0, 14, 42) }
    ];
    list.forEach((m, i) => {
      m.id = U.uid('msg');
      // 种子消息补齐秒数，让时间轴精确到秒
      m.at += i * 1000;
      if (m.kind === 'voice' && !m.dur) m.dur = 4;
    });
    // 收藏示例：我点星的，和 TA 自己标星的
    // TA 主要收藏「我」说过的话；偶尔也给自己的话标星，用来强调
    const myFavTexts = ['你上次说过类似的话', '我把手机放远一点了'];
    const taFavTexts = ['今天有点累', '刚醒', '那就早点休息，别硬撑', '今天降温，出门加件衣服'];
    list.forEach((m) => {
      if (m.kind === 'pic' && !list.some((x) => x.fav && x.kind === 'pic')) m.fav = true;
      if (myFavTexts.includes(m.text)) m.fav = true;
      if (taFavTexts.includes(m.text)) m.taFav = m.at + 2600;
    });
    return list;
  }

  C.seed = function () {
    return {
      v: 1,
      profile: { id: 'ta', name: '联系人', me: '序', status: 'yanio · 在线', avatarImg: '', signature: '今天风有点大。' },
      messages: seedMessages(),
      meta: { seededAt: Date.now(), cardSeeded: true, taFavSeeded: true, used: {}, lastReplyAt: 0, statusAt: Date.now() }
    };
  };

  C.load = function () {
    if (data) return data;
    let raw = S.chat();
    if (!raw || !Array.isArray(raw.messages) || !raw.profile) { raw = C.seed(); S.saveChat(raw); }
    /* 只有相机「发送给 TA」的照片时，补一份示例对话，照片接在末尾 */
    if (raw && Array.isArray(raw.messages) && raw.messages.length &&
        localStorage.getItem('yanio.chat.cleared.v1') !== '1' &&
        raw.messages.every((m) => m && String(m.id || '').indexOf('cam-') === 0)) {
      const seed = C.seed();
      seed.messages = seed.messages.concat(raw.messages);
      raw = seed;
      S.saveChat(raw);
    }
    if (!raw.meta) raw.meta = { used: {}, lastReplyAt: 0, statusAt: Date.now() };
    if (!raw.meta.used) raw.meta.used = {};
    if (raw.profile && raw.profile.id === 'ta') {
      if (!raw.profile.name || raw.profile.name === '梦角' || raw.profile.name === '言') raw.profile.name = '联系人';
      if (!raw.profile.me || raw.profile.me === '我') raw.profile.me = '序';
      if (!raw.profile.status || raw.profile.status === '在专心 · 心情不错') raw.profile.status = 'yanio · 在线';
    }
    if (!raw.meta.cardSeeded) {
      if (Array.isArray(raw.messages) && raw.messages.length && !raw.messages.some((m) => m.kind === 'card')) {
        const at = raw.messages[Math.min(3, raw.messages.length - 1)].at + 1000;
        raw.messages.splice(Math.min(4, raw.messages.length), 0, {
          id: U.uid('msg'), from: 'ta', kind: 'card', text: '把今天记下来，一天一页。',
          card: { label: '随机字卡 · 抽取', no: 'NO.003', quote: '把今天记下来，\n一天一页。', foot: '共 128 张 · 抽到第 3 次', seal: '言' },
          at: at
        });
      }
      raw.meta.cardSeeded = true;
      S.saveChat(raw);
    }
    if (!raw.meta.taFavSeeded) {
      if (Array.isArray(raw.messages) && raw.messages.length && !raw.messages.some((m) => m.taFav)) {
        const picks = [];
        ['今天有点累', '刚醒', '那就早点休息，别硬撑'].forEach((t) => {
          const m = raw.messages.find((x) => x.text === t && picks.indexOf(x) < 0);
          if (m) picks.push(m);
        });
        if (!picks.length) {
          const mine = raw.messages.filter((m) => m.from === 'me' && m.kind === 'text');
          const own = raw.messages.filter((m) => m.from === 'ta' && m.kind === 'text');
          if (mine.length) picks.push(mine[mine.length - 1]);
          if (own.length) picks.push(own[own.length - 1]);
        }
        picks.forEach((m, i) => { m.taFav = (m.at || Date.now()) + 2600 + i * 1000; });
      }
      raw.meta.taFavSeeded = true;
      S.saveChat(raw);
    }
    data = raw;
    return data;
  };

  C.save = function () { if (data) S.saveChat(data); };
  C.reload = function () { data = null; return C.load(); };
  /* 手机、聊天页、桌面共用同一个键：每次改之前先读最新的，
     否则拿旧快照整份写回，会把别处刚发的消息冲掉。 */
  function fresh(){ data = null; return C.load(); }
  C.profile = function () { return C.load().profile; };
  C.messages = function () { return C.load().messages; };

  C.push = function (msg) {
    const d = fresh();
    msg.id = msg.id || U.uid('msg');
    msg.at = msg.at || Date.now();
    d.messages.push(msg);
    C.save();
    return msg;
  };

  C.stats = function () {
    const list = C.messages();
    const byDay = {};
    let pics = 0, stickers = 0, voices = 0;
    list.forEach((m) => {
      const k = U.dayKey(m.at);
      byDay[k] = (byDay[k] || 0) + 1;
      if (m.kind === 'pic') pics++;
      if (m.kind === 'sticker') stickers++;
      if (m.kind === 'voice') voices++;
    });
    const days = Object.keys(byDay).length;
    let best = '', bestN = 0;
    Object.keys(byDay).forEach((k) => { if (byDay[k] > bestN) { bestN = byDay[k]; best = k; } });
    return { total: list.length, days, pics, stickers, voices, firstAt: list.length ? list[0].at : 0, lastAt: list.length ? list[list.length - 1].at : 0, busiestDay: best, busiestN: bestN, byDay };
  };

  C.toggleFav = function (id) {
    const m = fresh().messages.find((x) => x.id === id);
    if (!m) return false;
    m.fav = !m.fav;
    C.save();
    return m.fav;
  };

  C.setTaFav = function (id, on, at, by) {
    const m = fresh().messages.find((x) => x.id === id);
    if (!m) return false;
    if (on) {
      m.taFav = m.taFav || at || Date.now();
      if (by) m.taFavBy = by;
    } else {
      delete m.taFav;
      delete m.taFavBy;
    }
    C.save();
    return !!m.taFav;
  };

  C.favorites = function (which) {
    const list = C.messages().filter((m) => {
      if (which === 'me') return !!m.fav;
      if (which === 'ta') return !!m.taFav;
      return !!(m.fav || m.taFav);
    });
    return list.slice().sort((a, b) => b.at - a.at);
  };

  C.deleteMsg = function (id) {
    const d = fresh();
    const i = d.messages.findIndex((m) => m.id === id);
    if (i < 0) return false;
    d.messages.splice(i, 1);
    C.save();
    return true;
  };

  C.milestones = function () {
    const list = C.messages();
    const out = [];
    if (!list.length) return out;
    out.push({ icon: 'chat', title: '第一次聊天', text: U.dateLabel(list[0].at, true) + ' · ' + U.truncate(list[0].text || '[消息]', 34) });
    const firstPic = list.find((m) => m.kind === 'pic');
    if (firstPic) out.push({ icon: 'image', title: '第一张照片', text: U.dateLabel(firstPic.at, true) + ' · ' + (firstPic.text || '你发来一张照片') });
    const firstSticker = list.find((m) => m.kind === 'sticker');
    if (firstSticker) out.push({ icon: 'heart', title: '第一个表情', text: U.dateLabel(firstSticker.at, true) + ' · ' + firstSticker.text });
    const firstVoice = list.find((m) => m.kind === 'voice');
    if (firstVoice) out.push({ icon: 'wave', title: '第一条语音', text: U.dateLabel(firstVoice.at, true) + ' · ' + firstVoice.dur + ' 秒' });
    const fav = list.find((m) => m.fav && m.text);
    if (fav) out.push({ icon: 'starFill', title: '一句被记住的话', text: '「' + U.truncate(fav.text, 38) + '」' });
    out.push({ icon: 'calendar', title: '聊得最多的一天', text: (C.stats().busiestDay || '—') + ' · ' + C.stats().busiestN + ' 条' });
    return out;
  };

  C.clear = function () {
    const p = fresh().profile;
    data = { v: 1, profile: p, messages: [], meta: { used: {}, lastReplyAt: 0, statusAt: Date.now() } };
    C.save();
  };

  Y.chat = C;
})();
