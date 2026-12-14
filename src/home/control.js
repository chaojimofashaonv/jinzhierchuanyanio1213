/* yanio · 桌面：控制中心 + 系统能力
   - 在桌面顶部下滑，拉下控制中心（12 格）
   - 12 格：音效 / 来电铃声 / 后台保活 / 通知弹窗 /
            MiniMax 语音 / 桌面美化 / 手机锁屏 / 信息诊断 /
            夜间模式 / 全屏模式 / 免打扰 / 数据
   - 功能页沿用桌面【设置】的纸卡排版（rp-*）；设置存 yanio.system.v1
   - 口径参考言字卡 / 序字卡：
     · 音效与铃声按事件分开（TA 发来 / 我发出 / 点按 / 语音来电 / 视频来电），
       每个事件都能选内置音、上传自定义音频；
     · 后台保活走「切后台循环播放一段近无声 WebAudio」，不是把屏幕点亮；
     · MiniMax 直接连官方 t2a_v2，Key / GroupId / 模型 / voice_id / 语速 / 情绪都在本机；
     · 夜间免打扰只在 23:00–07:00 生效，支持「每晚问我 / 到点自动 / 不用了」；
     · 夜间模式是整站深色，不只是压一层蒙版。 */

(function () {
  "use strict";
  const H = window.Home;
  if (!H) return;
  const Y = window.Y || {};
  const $ = H.$, esc = H.esc;
  const HOME = document.getElementById('home');
  if (!HOME) return;

  const KEY = 'yanio.system.v1';

  /* ---------------- 内置音色（WebAudio 合成，不引音频文件） ----------------
     序列每一项 = [频率, 起始秒, 时长, 波形, 音量]。
     前四枚是旧版逐拍等价的原值，老存档里的 preset 命中后听感不变。 */
  const TONE_SEQ = {
    ding:      [[1047, 0, .22, 'sine', .40]],
    pop:       [[1250, 0, .08, 'triangle', .35]],
    note:      [[659, 0, .28, 'sine', .40]],
    ring:      [[784, 0, .24, 'sine', .40], [784, .34, .24, 'sine', .40]],
    ringOld:   [[660, 0, .10, 'square', .22], [660, .16, .10, 'square', .22],
                [660, .44, .10, 'square', .22], [660, .60, .10, 'square', .22]],
    ringSoft:  [[523, 0, .30, 'sine', .34], [659, .22, .30, 'sine', .34], [784, .44, .40, 'sine', .32]],
    ringChime: [[1046, 0, .30, 'sine', .30], [1318, .16, .45, 'sine', .26], [1046, .78, .25, 'sine', .28]],
    ringPulse: [[440, 0, .14, 'triangle', .30], [440, .26, .14, 'triangle', .30],
                [440, .52, .14, 'triangle', .30], [440, .78, .14, 'triangle', .30]],
    ringBell:  [[392, 0, 1.10, 'sine', .38], [392, 1.30, 1.10, 'sine', .32]]
  };
  const MSG_PRESETS = ['ding', 'pop', 'note'];
  const RING_PRESETS = ['ring', 'ringOld', 'ringSoft', 'ringChime', 'ringPulse', 'ringBell'];
  const PRESET_NAME = {
    ding: '清脆叮', pop: '轻点', note: '柔和音',
    ring: '电话铃', ringOld: '老电话', ringSoft: '风铃',
    ringChime: '钟声', ringPulse: '脉动', ringBell: '远钟'
  };
  const EVENTS = [
    { key: 'partnerMsg', name: 'TA 发来消息', sub: '对方发来新消息时响一声' },
    { key: 'myMsg', name: '我发出消息', sub: '我按下发送时响一声' },
    { key: 'tap', name: '界面点按', sub: '点界面按钮、切换页面时轻响' },
    { key: 'dial', name: '拨号按键', sub: '电话拨号键盘的双音按键音' },
    { key: 'call', name: '语音来电铃声', group: 'ring', sub: '语音通话呼出或接听时循环响，接通才停' },
    { key: 'callVideo', name: '视频来电铃声', group: 'ring', sub: '视频通话呼出或接听时循环响，接通才停' }
  ];

  /* ---------------- MiniMax 语音 ---------------- */
  const MM_HOSTS = [
    { host: 'https://api.minimaxi.com', legacy: false },
    { host: 'https://api.minimax.cn', legacy: false },
    { host: 'https://api.minimax.chat', legacy: true },
    { host: 'https://api.minimaxi.chat', legacy: true },
    { host: 'https://api.minimax.io', legacy: false }
  ];
  const MM_MODELS = ['speech-2.8-turbo', 'speech-2.8-hd', 'speech-2.6-turbo', 'speech-2.6-hd',
    'speech-02-turbo', 'speech-02-hd', 'speech-01-turbo', 'speech-01-hd'];
  const MM_TRY = ['speech-02-turbo', 'speech-2.8-turbo'];
  const MM_VOICES = [
    ['female-shaonv', '少女'], ['male-qn-qingse', '青年'], ['female-yujie', '御姐'],
    ['male-qn-jingying', '精英'], ['female-chengshu', '成熟'], ['presenter_male', '主持']
  ];

  /* ---------------- 默认设置 ---------------- */
  function defSoundEv() {
    return {
      partnerMsg: { on: true, preset: 'ding', custom: '' },
      myMsg: { on: true, preset: 'note', custom: '' },
      tap: { on: true, preset: 'pop', custom: '' },
      dial: { on: true, preset: 'pop', custom: '' },
      call: { on: true, preset: 'ring', custom: '' },
      callVideo: { on: true, preset: 'ringChime', custom: '' }
    };
  }
  const DEF = {
    sound: { on: true, vol: 55, ev: defSoundEv() },
    /* 保活：on 是意图；at 是这次开启的时刻（用于显示已保活多久）；custom 可换成自己的音频 */
    keep: { on: false, at: 0, custom: '' },
    /* 通知：on=系统通知，banner=桌面横幅；msg/call/social 是三类事件 */
    notify: { on: false, banner: true, msg: true, call: true, social: true, sound: true, dur: 6 },
    /* MiniMax：group 只有老控制台 Key 才要；host 留空=自动轮询 */
    voice: {
      on: false, key: '', group: '', host: '', model: 'speech-02-turbo',
      voice: 'female-shaonv', speed: 1, emotion: true, voices: []
    },
    /* 夜间模式：level 是额外压暗的百分比（10~70） */
    night: { on: false, level: 34 },
    /* 免打扰：on=手动立即生效；mode=每晚策略；nightOn=今晚是否已生效 */
    dnd: { on: false, mode: 'ask', nightOn: false, by: '', askedDay: '' },
    /* 全屏：tipOff=进全屏时不再弹浏览器限制提示 */
    full: { tipOff: false },
    /* 我自己的锁屏：壁纸、时钟、一句话与底部快捷键 */
    lock: {
      wall: 'paper', custom: '', lightText: false,
      font: 'serif', size: 76, date: true,
      quote: '', name: '', notif: true, quick: true
    },
    diag: { errors: [] }
  };

  function getP(path, o) {
    return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o || S);
  }
  function setP(path, v) {
    const keys = path.split('.');
    let cur = S;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = v;
  }
  function num(v, def, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) v = def;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }
  function dec(v, def, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) v = def;
    return Math.max(lo, Math.min(hi, v));
  }
  function str(v, def) { return typeof v === 'string' ? v : (def || ''); }

  /* 旧版只有一枚全局铃声：按听感映射到新预设，老用户不会突然换声 */
  const OLD_RING_MAP = { plain: 'ring', wood: 'pop', water: 'ringSoft', night: 'ringBell', old: 'ringOld', glass: 'ringChime' };

  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    const o = raw && typeof raw === 'object' ? raw : {};
    const out = JSON.parse(JSON.stringify(DEF));
    ['sound', 'ring', 'keep', 'notify', 'voice', 'night', 'dnd', 'full', 'lock', 'diag'].forEach(function (k) {
      if (!o[k] || typeof o[k] !== 'object') o[k] = {};
    });

    out.sound.on = o.sound.on == null ? DEF.sound.on : !!o.sound.on;
    out.sound.vol = num(o.sound.vol, DEF.sound.vol, 0, 100);

    /* 音效事件：新档直接读 ev；老档只有 tap/msg 两枚布尔 + 一枚 ring，就地折算 */
    const oldEv = o.sound.ev && typeof o.sound.ev === 'object' ? o.sound.ev : null;
    if (oldEv) {
      Object.keys(defSoundEv()).forEach(function (k) {
        const e = oldEv[k] && typeof oldEv[k] === 'object' ? oldEv[k] : {};
        const d = DEF.sound.ev[k];
        out.sound.ev[k].on = e.on == null ? d.on : !!e.on;
        out.sound.ev[k].preset = str(e.preset, d.preset);
        out.sound.ev[k].custom = str(e.custom, '');
      });
    } else {
      out.sound.ev.tap.on = o.sound.tap == null ? true : !!o.sound.tap;
      out.sound.ev.partnerMsg.on = o.sound.msg == null ? true : !!o.sound.msg;
      const oldRing = o.ring || {};
      if (OLD_RING_MAP[oldRing.id]) out.sound.ev.call.preset = OLD_RING_MAP[oldRing.id];
      out.sound.ev.call.custom = str(oldRing.custom, '');
    }
    /* 预设名兜底：旧档里存过已删掉的 id 时回默认 */
    Object.keys(out.sound.ev).forEach(function (k) {
      const c = out.sound.ev[k];
      const list = (k === 'call' || k === 'callVideo') ? RING_PRESETS : MSG_PRESETS;
      if (list.indexOf(c.preset) < 0) c.preset = DEF.sound.ev[k].preset;
    });

    out.keep.on = !!o.keep.on;
    out.keep.at = num(o.keep.at, 0, 0, 9e15) || 0;
    out.keep.custom = str(o.keep.custom, '');

    out.notify.on = !!o.notify.on;
    out.notify.banner = o.notify.banner == null ? DEF.notify.banner : !!o.notify.banner;
    out.notify.msg = o.notify.msg == null ? true : !!o.notify.msg;
    out.notify.call = o.notify.call == null ? true : !!o.notify.call;
    out.notify.social = o.notify.social == null ? true : !!o.notify.social;
    out.notify.sound = o.notify.sound == null ? true : !!o.notify.sound;
    out.notify.dur = num(o.notify.dur, DEF.notify.dur, 2, 12);

    out.voice.on = !!o.voice.on;
    out.voice.key = str(o.voice.key, '');
    out.voice.group = str(o.voice.group, '');
    out.voice.host = str(o.voice.host, '');
    out.voice.model = str(o.voice.model, DEF.voice.model);
    out.voice.voice = str(o.voice.voice, DEF.voice.voice);
    out.voice.speed = dec(o.voice.speed, DEF.voice.speed, 0.5, 2);
    out.voice.emotion = o.voice.emotion == null ? true : !!o.voice.emotion;
    out.voice.voices = Array.isArray(o.voice.voices) ? o.voice.voices.slice(0, 30).filter(function (v) {
      return v && typeof v.id === 'string' && v.id.trim();
    }).map(function (v) { return { id: v.id.trim(), name: String(v.name || v.id).slice(0, 60) }; }) : [];

    out.night.on = !!o.night.on;
    out.night.level = num(o.night.level, DEF.night.level, 10, 70);

    out.dnd.on = !!o.dnd.on;
    out.dnd.mode = (o.dnd.mode === 'auto' || o.dnd.mode === 'off') ? o.dnd.mode
      : (o.dnd.auto ? 'auto' : 'ask');
    out.dnd.nightOn = !!o.dnd.nightOn;
    out.dnd.by = str(o.dnd.by, '');
    out.dnd.askedDay = str(o.dnd.askedDay, '');

    out.full.tipOff = !!o.full.tipOff;

    out.lock.wall = str(o.lock.wall, DEF.lock.wall);
    out.lock.custom = str(o.lock.custom, '');
    out.lock.lightText = !!o.lock.lightText;
    out.lock.font = o.lock.font === 'sans' ? 'sans' : 'serif';
    out.lock.size = num(o.lock.size, DEF.lock.size, 56, 104);
    out.lock.date = o.lock.date == null ? true : !!o.lock.date;
    out.lock.quote = str(o.lock.quote, '');
    out.lock.name = str(o.lock.name, '');
    out.lock.notif = o.lock.notif == null ? true : !!o.lock.notif;
    out.lock.quick = o.lock.quick == null ? true : !!o.lock.quick;

    out.diag.errors = Array.isArray(o.diag.errors) ? o.diag.errors.slice(0, 20).filter(Boolean) : [];
    return out;
  }
  let S = load();

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    }, 60);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  function media() { return Y.store && Y.store.media; }
  function mediaSrc(ref) {
    const M = media();
    try { return M && ref ? M.src(ref) : ''; } catch (e) { return ''; }
  }
  function toast(msg) { if (H.toast) H.toast(msg); }
  function pad(n) { return String(n).padStart(2, '0'); }

  function evCfg(key) {
    const e = (S.sound.ev && S.sound.ev[key]) || {};
    const d = DEF.sound.ev[key] || DEF.sound.ev.partnerMsg;
    return {
      on: e.on == null ? d.on : !!e.on,
      preset: str(e.preset, d.preset),
      custom: str(e.custom, '')
    };
  }
  /* 换回内置时把不再引用的音频从 IndexedDB 里删掉，别越存越多 */
  function dropEvCustom(key) {
    const old = S.sound.ev[key] && S.sound.ev[key].custom;
    if (!old) return;
    S.sound.ev[key].custom = '';
    try {
      const M = media();
      if (M && M.remove) M.remove(old);
    } catch (e) {}
  }
  function presetName(id) { return PRESET_NAME[id] || id || '默认'; }
  function ringShort() {
    const c = evCfg('call');
    return c.custom ? '我的铃声' : presetName(c.preset);
  }
  function voiceShort(id) {
    const v = MM_VOICES.filter(function (x) { return x[0] === id; })[0];
    return v ? v[1] : (id ? '自定义' : '未选');
  }
  function permText() {
    if (!('Notification' in window)) return '不支持';
    const p = Notification.permission;
    return p === 'granted' ? '已允许' : p === 'denied' ? '已拒绝' : '未授权';
  }
  function elapsedText(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    if (s < 3600) return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
    return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60);
  }
  function keepElapsed() {
    if (!S.keep.on) return '';
    const from = S.keep.at || Date.now();
    return elapsedText(Date.now() - from);
  }
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  /* ================= 夜间模式 ================= */
  let nightEl = null;
  function applyNight() {
    const on = !!S.night.on;
    const a = Math.max(10, Math.min(70, Number(S.night.level) || 34)) / 100;
    document.documentElement.style.setProperty('--night-a', a);
    document.documentElement.classList.toggle('night', on);
    document.body.classList.toggle('night', on);
    try { document.documentElement.style.colorScheme = on ? 'dark' : 'light'; } catch (e) {}
    if (!nightEl) {
      nightEl = document.createElement('div');
      nightEl.className = 'night-veil';
      nightEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(nightEl);
    }
    nightEl.classList.toggle('on', on);
    /* 聊天 / 手机是 iframe：除了 storage 事件，再推一条 postMessage，切得快一帧 */
    ['chat-frame', 'phone-frame'].forEach(function (id) {
      const f = document.getElementById(id);
      if (!f || !f.contentWindow) return;
      try { f.contentWindow.postMessage({ type: 'yanio:night', on: on }, '*'); } catch (e) {}
    });
  }
  function nightLabel() {
    if (!S.night.on) return '未开启';
    const lv = S.night.level >= 50 ? '深' : S.night.level >= 32 ? '中' : '轻';
    return '已开启 · ' + lv;
  }
  function isFull() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  /* ================= 夜间免打扰（23:00–07:00） ================= */
  const NIGHT_FROM = 23, NIGHT_TO = 7, ASK_GRACE = 2;
  function nightWindow(d) {
    const h = (d ? new Date(d) : new Date()).getHours();
    return h >= NIGHT_FROM || h < NIGHT_TO;
  }
  function nightAskWindow(d) {
    const h = (d ? new Date(d) : new Date()).getHours();
    return h >= NIGHT_FROM || h < ASK_GRACE;
  }
  function nightKey(d) {
    let t = d ? new Date(d) : new Date();
    if (t.getHours() < NIGHT_TO) t = new Date(t.getTime() - 86400000);
    return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
  }
  function dndActive() {
    if (S.dnd.on) return true;
    return !!(S.dnd.nightOn && nightWindow());
  }
  function dndLabel() {
    if (S.dnd.on) return '已开启（手动）';
    if (S.dnd.nightOn && nightWindow()) return '夜间生效中';
    if (S.dnd.mode === 'off') return '未开启';
    return S.dnd.mode === 'auto' ? '未开启 · 夜里自动' : '未开启 · 夜里问';
  }
  function nightModeText() {
    if (S.dnd.mode === 'auto') return '到点自动开';
    if (S.dnd.mode === 'off') return '不用了';
    return '每晚问我';
  }
  function dndTick() {
    if (!nightWindow()) {
      if (S.dnd.nightOn && S.dnd.by !== 'manual') {
        S.dnd.nightOn = false;
        S.dnd.by = '';
        saveNow();
        paintGrid();
      }
      return;
    }
    if (S.dnd.on || S.dnd.nightOn) return;
    if (S.dnd.mode === 'off') return;
    if (S.dnd.mode === 'auto') {
      S.dnd.nightOn = true;
      S.dnd.by = 'auto';
      saveNow();
      paintGrid();
      return;
    }
    if (S.dnd.mode === 'ask' && nightAskWindow() && S.dnd.askedDay !== nightKey() && !document.hidden) {
      S.dnd.askedDay = nightKey();
      saveNow();
      showDndAsk();
    }
  }
  function showDndAsk() {
    if (document.querySelector('.ctrl-ask')) return;
    const box = document.createElement('div');
    box.className = 'ctrl-ask';
    box.innerHTML =
      '<div class="ctrl-ask-scrim" data-ask="later"></div>' +
      '<div class="ctrl-ask-card" role="dialog" aria-modal="true" aria-label="夜间免打扰">' +
        '<b>夜里免打扰</b>' +
        '<p>现在夜里 ' + NIGHT_FROM + ' 点了。要不要开启夜间免打扰——到早上 ' + NIGHT_TO +
          ' 点之前，TA 不会主动发消息、也不会主动打来；早上 ' + NIGHT_TO + ' 点自动解除。</p>' +
        '<div class="ctrl-ask-acts">' +
          '<button type="button" data-ask="on">开启</button>' +
          '<button type="button" data-ask="later" class="ghost">今晚不用</button>' +
          '<button type="button" data-ask="never" class="ghost">别再问我</button>' +
        '</div>' +
      '</div>';
    HOME.appendChild(box);
    setTimeout(function () { box.classList.add('on'); }, 20);
    box.addEventListener('click', function (e) {
      const b = e.target.closest('[data-ask]');
      if (!b) return;
      const act = b.dataset.ask;
      if (act === 'on') {
        S.dnd.nightOn = true;
        S.dnd.by = 'auto';
        saveNow();
        paintGrid();
        toast('夜间免打扰已开启 · 早上 ' + NIGHT_TO + ' 点自动解除');
        if (H.current === 'dnd') H.openApp('dnd');
      } else if (act === 'never') {
        S.dnd.mode = 'off';
        S.dnd.nightOn = false;
        S.dnd.by = '';
        saveNow();
        paintGrid();
        toast('以后不再问了');
      } else {
        S.dnd.askedDay = nightKey();
        saveNow();
      }
      box.classList.remove('on');
      setTimeout(function () { box.remove(); }, 220);
    });
  }

  /* 全屏提示弹窗：进入全屏后讲清浏览器限制。
     · 切后台会自动退出全屏、系统状态栏跟着回来 —— 浏览器限制；
     · 长期全屏要走「添加到主屏幕」。可选「不再提醒」持久记住。 */
  function showFullTip() {
    if (S.full.tipOff || document.querySelector('.ctrl-ask')) return;
    const box = document.createElement('div');
    box.className = 'ctrl-ask';
    box.innerHTML =
      '<div class="ctrl-ask-scrim" data-fask="ok"></div>' +
      '<div class="ctrl-ask-card" role="dialog" aria-modal="true" aria-label="全屏模式提示">' +
        '<b>已进入全屏</b>' +
        '<p>注意：把浏览器切到后台会<b style="color:#e5484d">自动退出全屏模式</b>。手机系统自带的顶部栏（状态栏）也会跟着回来——这是<b style="color:#e5484d">浏览器的限制</b>而非网站的问题。</p>' +
        '<p>想长期使用全屏模式：把本网页「添加到主屏幕」，之后从桌面图标打开，就是不带地址栏的独立全屏应用。</p>' +
        '<div class="ctrl-ask-acts">' +
          '<button type="button" data-fask="off" class="ghost">不再提醒</button>' +
          '<button type="button" data-fask="ok">知道了</button>' +
        '</div>' +
      '</div>';
    HOME.appendChild(box);
    setTimeout(function () { box.classList.add('on'); }, 20);
    box.addEventListener('click', function (e) {
      const b = e.target.closest('[data-fask]');
      if (!b) return;
      if (b.dataset.fask === 'off') {
        S.full.tipOff = true;
        saveNow();
      }
      box.classList.remove('on');
      setTimeout(function () { box.remove(); }, 220);
    });
  }

  /* ================= 声音引擎 ================= */
  let ac = null;
  function acGet() {
    if (ac && ac.state === 'closed') ac = null;
    if (!ac) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) ac = new Ctx();
      } catch (e) { ac = null; }
    }
    const st = ac && String(ac.state || '');
    if (ac && (st === 'suspended' || st === 'interrupted')) { try { ac.resume(); } catch (e) {} }
    return ac;
  }
  /* 首次手势解锁：浏览器只允许在手势里创建 / 恢复音频上下文 */
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { try { acGet(); } catch (e) {} }, { once: true, capture: true });
  });

  function toneLen(preset) {
    const seq = TONE_SEQ[preset] || TONE_SEQ.ding;
    return seq.reduce(function (m, x) { return Math.max(m, x[1] + x[2]); }, 0);
  }
  function playTone(preset, mul) {
    const ctx = acGet();
    if (!ctx) return false;
    const seq = TONE_SEQ[preset] || TONE_SEQ.ding;
    const vol = Math.max(0, Math.min(100, S.sound.vol)) / 100;
    const master = ctx.createGain();
    master.gain.value = Math.max(0.02, vol) * (mul == null ? 1 : mul);
    master.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.012;
    seq.forEach(function (n) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = n[3] || 'sine';
      o.frequency.setValueAtTime(n[0], t0 + n[1]);
      g.gain.setValueAtTime(0.0001, t0 + n[1]);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, n[4] || 0.3), t0 + n[1] + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(master);
      o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.03);
    });
    return true;
  }

  let previewAudio = null;
  function stopPreviewAudio() {
    if (!previewAudio) return;
    try { previewAudio.pause(); } catch (e) {}
    previewAudio = null;
  }
  function playAudioSrc(src, loop, onFail) {
    if (!src) return false;
    try {
      const a = new Audio(src);
      a.loop = !!loop;
      a.volume = Math.max(0.05, Math.min(1, S.sound.vol / 100));
      a.play().catch(function () { if (onFail) onFail(); });
      previewAudio = a;
      return true;
    } catch (e) { if (onFail) onFail(); return false; }
  }

  /* 播放一个事件音：dnd 对「TA 主动」那几类生效，点按/自己发送不受影响 */
  function playEvent(key, force) {
    if (!force && !S.sound.on) return false;
    if (!force && dndActive() && (key === 'partnerMsg' || key === 'call' || key === 'callVideo')) return false;
    const c = evCfg(key);
    if (!force && !c.on) return false;
    if (c.custom) {
      const src = mediaSrc(c.custom);
      if (src) return playAudioSrc(src, false);
    }
    return playTone(c.preset, 0.42);
  }
  function previewEvent(key) {
    stopPreviewAudio();
    const c = evCfg(key);
    if (c.custom) {
      const src = mediaSrc(c.custom);
      if (src) { playAudioSrc(src, false, function () { toast('这段音频播不了，换一个'); }); return; }
    }
    playTone(c.preset, 0.42);
  }
  /* 拨号键音不是单音预设，直接走共用的 DTMF 合成 */
  function previewDial(key) {
    try { if (Y.util && Y.util.dialTone) Y.util.dialTone(key, true); } catch (e) {}
  }

  /* ================= 来电铃声 ================= */
  let ringNext = null, ringOn = false, ringAudio = null;
  function stopRing(silent) {
    ringOn = false;
    if (ringNext) { clearTimeout(ringNext); ringNext = null; }
    if (ringAudio) {
      try { ringAudio.pause(); } catch (e) {}
      ringAudio = null;
    }
    if (!silent && H.toast) toast('铃声已停');
  }
  function ringStart(video, force) {
    stopRing(true);
    if (!force && !S.sound.on) return;
    const key = video ? 'callVideo' : 'call';
    const c = evCfg(key);
    if (!force && !c.on) return;
    ringOn = true;
    if (c.custom) {
      const src = mediaSrc(c.custom);
      if (src) {
        try {
          ringAudio = new Audio(src);
          ringAudio.loop = true;
          ringAudio.volume = Math.max(0.05, Math.min(1, (force ? 55 : S.sound.vol) / 100));
          ringAudio.play().catch(function () { ringAudio = null; });
          return;
        } catch (e) { ringAudio = null; }
      }
    }
    const gap = Math.max(1200, Math.round(toneLen(c.preset) * 1000) + 500);
    const fire = function () {
      if (!ringOn) return;
      playTone(c.preset, force ? 0.32 : 0.5);
      ringNext = setTimeout(fire, gap);
    };
    fire();
  }
  function previewRing(video) {
    stopPreviewAudio();
    stopRing(true);
    ringStart(video, true);
    setTimeout(function () { if (ringOn) stopRing(true); }, 6000);
  }

  /* ================= 后台保活 =================
     口径取自序字卡 keepalive.js：用一枚**独立的** AudioContext 循环播放一段
     2 秒 / 8kHz / 近乎无声的 buffer（交替 ±0.0005，不是全零——全零会被有些实现
     当成没声直接摘掉设备占用）；只在切到后台时播，回前台就停，省电。
     它不保证进程一定活着，但能尽量压住浏览器对定时器的节流。 */
  const KA_RATE = 8000, KA_SECS = 2, KA_GAIN = 0.001;
  let kaCtx = null, kaSrc = null, kaBuf = null, kaEl = null, kaArmed = false, kaBound = false;
  function kaBuffer(ctx) {
    const n = KA_RATE * KA_SECS;
    const b = ctx.createBuffer(1, n, KA_RATE);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (i % 2) ? 0.0005 : -0.0005;
    return b;
  }
  function kaEnsure() {
    if (kaCtx && kaCtx.state === 'closed') { kaCtx = null; kaSrc = null; kaBuf = null; }
    if (!kaCtx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        kaCtx = new AC();
        kaBuf = kaBuffer(kaCtx);
      } catch (e) { kaCtx = null; kaBuf = null; return null; }
    }
    return kaCtx;
  }
  function kaPlay() {
    /* 有自定义保活音频就放它（会占手机的音频通道）；没有就走近无声 buffer */
    if (S.keep.custom) {
      const src = mediaSrc(S.keep.custom);
      if (src) {
        try {
          if (!kaEl) {
            kaEl = new Audio(src);
            kaEl.loop = true;
            kaEl.volume = 0.55;
          }
          const p = kaEl.play();
          if (p && p.catch) p.catch(function () {});
          return true;
        } catch (e) { kaEl = null; }
      }
    }
    const ctx = kaEnsure();
    if (!ctx || !kaBuf) return false;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    if (kaSrc) return true;
    try {
      kaSrc = ctx.createBufferSource();
      kaSrc.buffer = kaBuf;
      kaSrc.loop = true;
      const g = ctx.createGain();
      g.gain.value = KA_GAIN;
      kaSrc.connect(g);
      g.connect(ctx.destination);
      kaSrc.start();
      return true;
    } catch (e) { kaSrc = null; return false; }
  }
  function kaStop() {
    if (kaEl) {
      try { kaEl.pause(); } catch (e) {}
    }
    if (!kaSrc) return;
    try { kaSrc.stop(); } catch (e) {}
    try { kaSrc.disconnect(); } catch (e) {}
    kaSrc = null;
  }
  function kaBindUnlock() {
    if (kaBound) return;
    kaBound = true;
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (!kaArmed) return;
        kaEnsure();
        if (document.hidden) kaPlay(); else kaStop();
      }, { passive: true });
    });
  }
  function kaSync() {
    if (!S.keep.on) { kaArmed = false; kaStop(); return; }
    kaArmed = true;
    kaEnsure();
    kaBindUnlock();
    if (document.hidden) kaPlay(); else kaStop();
  }
  function keepState() {
    const elPlaying = !!(kaEl && !kaEl.paused && !kaEl.ended);
    return {
      on: !!S.keep.on,
      audio: !!(elPlaying || (kaSrc && kaCtx && kaCtx.state === 'running')),
      hidden: !!document.hidden,
      since: S.keep.at || 0,
      custom: !!S.keep.custom
    };
  }
  function keepToggle(on) {
    S.keep.on = !!on;
    S.keep.at = on ? Date.now() : 0;
    saveNow();
    kaSync();
    paintGrid();
  }
  document.addEventListener('visibilitychange', function () {
    if (!S.keep.on) return;
    if (document.hidden) kaPlay(); else kaStop();
  });

  /* ================= 通知 ================= */
  function requestNotify() {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    try { return Notification.requestPermission(); } catch (e) { return Promise.resolve('denied'); }
  }
  function systemNotify(title, body, tag) {
    if (!S.notify.on || !('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      const n = new Notification(title, { body: body, tag: tag || 'yanio-msg', icon: 'assets/icons/png/yanio-square-180.png' });
      n.onclick = function () {
        try { window.focus(); } catch (e) {}
        if (window.YanioShell) window.YanioShell.open('chat');
        n.close();
      };
      return true;
    } catch (e) { return false; }
  }

  /* 桌面横幅 */
  let bannerEl = null, bannerTimer = null;
  function hideBanner() {
    if (!bannerEl) return;
    bannerEl.classList.remove('on');
    const el = bannerEl;
    setTimeout(function () { if (!el.classList.contains('on')) el.hidden = true; }, 360);
  }
  function showBanner(name, text) {
    if (!bannerEl) {
      bannerEl = document.createElement('button');
      bannerEl.type = 'button';
      bannerEl.className = 'ctrl-banner';
      bannerEl.innerHTML = '<span class="cb-ic"><svg viewBox="0 0 24 24"><path d="M4.5 5.5h15v10h-8l-4 3v-3h-3z"/></svg></span>' +
        '<span class="cb-tx"><b></b><span></span></span><time class="cb-time"></time>';
      bannerEl.addEventListener('click', function () {
        hideBanner();
        if (window.YanioShell) window.YanioShell.open('chat');
      });
      HOME.appendChild(bannerEl);
    }
    bannerEl.hidden = false;
    bannerEl.querySelector('.cb-tx b').textContent = name || 'TA';
    bannerEl.querySelector('.cb-tx span').textContent = text || '发来一条消息';
    const t = bannerEl.querySelector('.cb-time');
    const d = new Date();
    t.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
    void bannerEl.offsetWidth;
    bannerEl.classList.add('on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, Math.max(2, Number(S.notify.dur) || 6) * 1000);
  }

  /* 进聊天 / 手机视图时收起横幅：横幅挂着会盖住聊天顶栏右上角的「···」，
     点设置像失灵（点一下实际落在横幅上，横幅自己收了，面板没开）。
     注意本脚本先于 #view-chat 解析，必须等 DOM 就绪再挂。 */
  (function watchViewsForBanner() {
    const bind = function () {
      ['view-chat', 'view-phone'].forEach(function (id) {
        const v = document.getElementById(id);
        if (!v || !window.MutationObserver) return;
        new MutationObserver(function () {
          if (!v.hidden) hideBanner();
        }).observe(v, { attributes: true, attributeFilter: ['hidden'] });
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
  })();

  /* 聊天里的新消息 → 提示音 / 横幅 / 系统通知 */
  function peerName() {
    try {
      const d = Y.store ? Y.store.chat() : null;
      if (d && d.profile && d.profile.name) return d.profile.name;
    } catch (e) {}
    try { if (H.contact) return H.contact().name; } catch (e) {}
    return 'TA';
  }
  function msgText(m) {
    if (!m) return '';
    switch (m.kind) {
      case 'image': return '[图片]';
      case 'audio': case 'voice': return '[语音]';
      case 'sticker': return m.text || '[表情]';
      case 'card': return m.text || '分享了一个网页';
      case 'call': return '通话消息';
      default: return String(m.text || '').slice(0, 90) || '发来一条消息';
    }
  }
  let lastTaAt = 0, lastMeAt = 0;
  (function initLastMsg() {
    try {
      const d = Y.store ? Y.store.chat() : null;
      ((d && d.messages) || []).forEach(function (m) {
        if (!m) return;
        if (m.from === 'ta') lastTaAt = Math.max(lastTaAt, +m.at || 0);
        if (m.from === 'me') lastMeAt = Math.max(lastMeAt, +m.at || 0);
      });
    } catch (e) {}
  })();

  window.addEventListener('storage', function (e) {
    if (e.key !== 'yanio.chat.v1' || !e.newValue) return;
    let d = null;
    try { d = JSON.parse(e.newValue); } catch (er) { return; }
    const list = (d && d.messages) || [];
    const freshTa = list.filter(function (m) { return m && m.from === 'ta' && (+m.at || 0) > lastTaAt; });
    const freshMe = list.filter(function (m) { return m && m.from === 'me' && (+m.at || 0) > lastMeAt; });
    freshTa.forEach(function (m) { lastTaAt = Math.max(lastTaAt, +m.at || 0); });
    freshMe.forEach(function (m) { lastMeAt = Math.max(lastMeAt, +m.at || 0); });

    if (freshMe.length) playEvent('myMsg');
    if (!freshTa.length) return;
    playEvent('partnerMsg');
    if (dndActive()) return;   /* 免打扰：消息照收，不弹不响（声音已在 playEvent 里拦） */
    const chatView = document.getElementById('view-chat');
    if (chatView && !chatView.hidden) return;   /* 正在聊天页里看，不重复弹 */
    const last = freshTa[freshTa.length - 1];
    const name = peerName();
    if (S.notify.msg !== false && S.notify.banner) showBanner(name, msgText(last));
    if (S.notify.msg !== false) systemNotify(name, msgText(last), 'yanio-msg');
  });

  /* 短信 / 动态私信：和聊天走同一套横幅 + 系统通知
     （这两页的消息写在当前文档里，不会触发 storage 事件，过去只有聊天会弹） */
  window.addEventListener('yanio:contact-message', function (e) {
    const d = e.detail || {};
    const id = String(d.id || '');
    if (!id) return;
    const isSms = id.indexOf('sms-') === 0;
    const isDm = id.indexOf('dm-') === 0;
    if (!isSms && !isDm) return;
    if (d.fwd) return;   /* 监视转发落过来的副本：不是 TA 新说的话，不弹 */
    playEvent('partnerMsg');
    if (dndActive()) return;
    /* 正在看这条会话就不弹：短信页 / 那条私信 */
    if (isSms && H.current === 'sms') return;
    if (isDm && typeof H.momentsDmOpen === 'function' && H.momentsDmOpen(id)) return;
    if (S.notify.msg === false) return;
    const name = String(d.name || '').trim() || peerName();
    const text = String(d.text || '').slice(0, 90) || '发来一条消息';
    if (S.notify.banner) showBanner(name, text);
    systemNotify(name, text, 'yanio-msg');
  });

  /* ================= 信息诊断 ================= */
  const errSeen = {};
  function logErr(kind, msg) {
    msg = String(msg == null ? '' : msg).replace(/\s+/g, ' ').slice(0, 300);
    if (!msg) return;
    const k = kind + '|' + msg;
    if (errSeen[k] && Date.now() - errSeen[k] < 6000) return;
    errSeen[k] = Date.now();
    S.diag.errors.unshift({ at: Date.now(), kind: kind, msg: msg });
    S.diag.errors = S.diag.errors.slice(0, 20);
    save();
  }
  window.addEventListener('error', function (e) {
    if (!e) return;
    const file = String(e.filename || '').split('/').pop();
    const stack = e.error && e.error.stack ? String(e.error.stack).split('\n').slice(1, 3).join(' ') : '';
    logErr('error', (e.message || '脚本错误') + (file ? ' @' + file + ':' + (e.lineno || 0) : '') + (stack ? ' | ' + stack : ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    const r = e && e.reason;
    const msg = (r && (r.message || r)) || '未处理的 Promise 错误';
    const stack = r && r.stack ? String(r.stack).split('\n').slice(1, 3).join(' ') : '';
    logErr('reject', stack ? msg + ' | ' + stack : msg);
  });

  /* ================= MiniMax TTS ================= */
  let mmAudio = null, mmUrl = null, mmCache = new Map();
  function mmStop() {
    if (mmAudio) {
      try { mmAudio.pause(); } catch (e) {}
      mmAudio = null;
    }
    if (mmUrl) {
      try { URL.revokeObjectURL(mmUrl); } catch (e) {}
      mmUrl = null;
    }
  }
  function mmHosts() {
    const v = S.voice;
    const group = (v.group || '').trim();
    const list = MM_HOSTS.filter(function (h) { return !h.legacy || group; });
    if (v.host && !list.some(function (h) { return h.host === v.host; })) {
      list.unshift({ host: v.host.replace(/\/+$/, ''), legacy: /minimax(i)?\.chat/i.test(v.host) });
    }
    return list;
  }
  function mmWhy(e) {
    const msg = String((e && e.message) || e || '');
    if (e && e.name === 'AbortError') return '等 MiniMax 回话超时了，换个网络或稍后再试';
    if (e instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(msg)) return '这台设备连不上 MiniMax（CORS / 网络），检查 Key 与网络';
    const low = msg.toLowerCase();
    if (/token not match group|group\s*id/i.test(low)) return msg + '（Key 和 GroupId 不在同一个账户组：老控制台 Key 去 api.minimax.chat 核对 GroupId；新版平台 Key 把 GroupId 留空）';
    if (/auth|token|key|permission|un-author/i.test(low)) return msg + '（Key 失效或填错：旧控制台 Key 与新版平台 Key 不通用）';
    if (/insufficient|balance|quota|limit/i.test(low)) return msg + '（账户额度不够或被限流，去 MiniMax 控制台看余额）';
    if (/sensitive|risk/i.test(low)) return msg + '（这句话被内容风控拦下了，换一句试试）';
    return msg || '未知错误';
  }
  async function mmFetchJSON(cand, path, body, ms) {
    const v = S.voice;
    const group = (v.group || '').trim();
    const q = cand.legacy && group ? '?GroupId=' + encodeURIComponent(group) : '';
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(function () { if (ac) { try { ac.abort(); } catch (e) {} } }, ms || 20000);
    try {
      const opt = {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + v.key.trim() }
      };
      if (body) opt.body = JSON.stringify(body);
      if (ac) opt.signal = ac.signal;
      const res = await fetch(cand.host + path + q, opt);
      const j = await res.json().catch(function () { return null; });
      if (!j) throw new Error('HTTP ' + res.status + '：没拿到返回内容');
      const st = j.base_resp;
      if (st && st.status_code !== 0) throw new Error(st.status_msg || ('错误码 ' + st.status_code));
      if (!st && res.status >= 400) {
        const m = (j.error && (j.error.message || j.error.code)) || j.message || ('HTTP ' + res.status);
        throw new Error(m);
      }
      return j;
    } finally { clearTimeout(timer); }
  }
  function mmHexToUrl(hex) {
    const clean = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
    if (!clean) return '';
    const bytes = new Uint8Array(Math.floor(clean.length / 2));
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return 'data:audio/mpeg;base64,' + btoa(bin);
  }
  function mmEmotion(text) {
    if (!S.voice.emotion) return '';
    if (/[?？]|吗|呢|吧/.test(text)) return 'happy';
    if (/[!！]|太|好棒|喜欢/.test(text)) return 'happy';
    if (/难过|累|哭|抱歉|对不起/.test(text)) return 'sad';
    return '';
  }
  async function mmSynth(text) {
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!text) throw new Error('没有要朗读的文字');
    const v = S.voice;
    if (!v.on) throw new Error('MiniMax 语音还没启用');
    if (!v.key.trim()) throw new Error('先填 MiniMax API Key');
    if (!v.voice.trim()) throw new Error('先填一个 voice_id（可点「读取我的音色」）');
    const cacheKey = [text, v.voice, v.model, v.speed, v.emotion ? '1' : '0'].join('|');
    if (mmCache.has(cacheKey)) return mmCache.get(cacheKey);
    const hosts = mmHosts();
    const models = v.model ? [v.model] : MM_TRY;
    const emo = mmEmotion(text);
    let lastErr = null, authFail = false;
    /* 整次合成最多等 25 秒：单发 8 秒，剩下的地址没预算就不再试（和序字卡同一个口径） */
    const deadline = Date.now() + 25000;
    for (let i = 0; i < hosts.length && !authFail; i++) {
      for (let j = 0; j < models.length; j++) {
        const left = deadline - Date.now();
        if (left < 1200) { lastErr = lastErr || new Error('等 MiniMax 回话超时了，换个网络或稍后再试'); authFail = true; break; }
        try {
          const body = {
            model: models[j],
            text: text,
            stream: false,
            voice_setting: { voice_id: v.voice.trim(), speed: v.speed, vol: 1, pitch: 0 },
            audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
            language_boost: 'auto'
          };
          if (emo && /speech-2\.8/.test(models[j])) body.voice_setting.emotion = emo;
          const jr = await mmFetchJSON(hosts[i], '/v1/t2a_v2', body, Math.min(8000, left));
          const url = mmHexToUrl(jr && jr.data && jr.data.audio);
          if (!url) throw new Error('接口没回音频数据');
          if (mmCache.size > 16) mmCache.delete(mmCache.keys().next().value);
          mmCache.set(cacheKey, url);
          return url;
        } catch (e) {
          lastErr = e;
          /* Key 不被承认时轮询其它地址也没意义，直接停 */
          if (/auth|token|key|permission|un-author/i.test(String(e && e.message || ''))) { authFail = true; break; }
        }
      }
    }
    throw new Error(mmWhy(lastErr));
  }
  async function mmPlay(text) {
    mmStop();
    const url = await mmSynth(text);
    mmAudio = new Audio(url);
    mmAudio.volume = 1;
    await mmAudio.play().catch(function () { throw new Error('浏览器拦住了播放，再点一次'); });
    return url;
  }
  async function mmSpeak(text) {
    try {
      await mmPlay(text);
      return { ok: true };
    } catch (e) {
      toast(e && e.message ? e.message : '朗读失败');
      return { ok: false, msg: e && e.message ? e.message : '朗读失败' };
    }
  }
  function mmEntryList(j) {
    const out = [], seen = Object.create(null);
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      const id = o.voice_id || o.voiceId || o.voiceID;
      if (typeof id === 'string' && id.trim() && !seen[id]) {
        seen[id] = 1;
        out.push({ id: id.trim(), name: String(o.voice_name || o.voiceName || o.name || id).trim() });
      }
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k]); });
    })(j);
    return out;
  }
  async function mmVoices() {
    if (!S.voice.key.trim()) throw new Error('先填 MiniMax API Key');
    const hosts = mmHosts();
    let lastErr = null;
    const deadline = Date.now() + 20000;
    for (let i = 0; i < hosts.length; i++) {
      const got = [];
      const types = ['system', 'voice_cloning'];
      for (let t = 0; t < types.length; t++) {
        const left = deadline - Date.now();
        if (left < 1200) break;
        try {
          const j = await mmFetchJSON(hosts[i], '/v1/get_voice', { voice_type: types[t] }, Math.min(8000, left));
          mmEntryList(j).forEach(function (x) {
            if (!got.some(function (y) { return y.id === x.id; })) got.push(x);
          });
        } catch (e) { lastErr = e; }
      }
      if (got.length) return got;
    }
    throw new Error(mmWhy(lastErr));
  }

  /* ================= 控制中心 12 格 ================= */
  const TILES = [
    { id: 'sound', name: '音效', icon: '<path d="M4.5 9.5h3l4-3.2v11.4l-4-3.2h-3z"/><path d="M15 9.2a4 4 0 0 1 0 5.6"/><path d="M17.7 6.7a7.6 7.6 0 0 1 0 10.6"/>' },
    { id: 'ring', name: '来电铃声', icon: '<path d="M6.2 16.5h11.6c-1.1-1.3-1.6-3-1.6-5.2a4.2 4.2 0 0 0-8.4 0c0 2.2-.5 3.9-1.6 5.2z"/><path d="M10.4 19a1.8 1.8 0 0 0 3.2 0"/>' },
    { id: 'keep', name: '后台保活', icon: '<path d="M3.8 12h4l1.8-4.6 3.6 9.4 1.8-4.8h5.2"/>' },
    { id: 'notify', name: '通知弹窗', icon: '<path d="M5 5.2h14v10.4H9.2L5 18.8z"/><circle cx="12" cy="10.4" r="1"/>' },
    { id: 'voice', name: 'MiniMax', icon: '<rect x="9" y="3.4" width="6" height="10.2" rx="3"/><path d="M6.2 11.4a5.8 5.8 0 0 0 11.6 0M12 17.2v3.2M9.6 20.4h4.8"/>' },
    { id: 'decor', name: '桌面美化', icon: '<path d="M5 19 15.2 8.8l2 2L7 20.8z"/><path d="M14.4 6.6l1.4-1.4a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5l-1.4 1.4"/>' },
    { id: 'lock', name: '手机锁屏', icon: '<rect x="7" y="2.6" width="10" height="18.8" rx="2.6"/><path d="M10.4 5.4h3.2M10.6 18.6h2.8"/>' },
    { id: 'diag', name: '信息诊断', icon: '<path d="M4 13h3l1.6-3.4 2.6 7 1.8-4.6 1.4 2h5.6"/><circle cx="12" cy="12" r="8.2"/>' },
    { id: 'night', name: '夜间模式', icon: '<path d="M19.2 14.2A7.4 7.4 0 0 1 9.8 4.8a7.6 7.6 0 1 0 9.4 9.4z"/>' },
    { id: 'full', name: '全屏模式', icon: '<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>' },
    { id: 'dnd', name: '免打扰', icon: '<path d="M6.2 16.5h11.6c-1.1-1.3-1.6-3-1.6-5.2a4.2 4.2 0 0 0-8.4 0c0 2.2-.5 3.9-1.6 5.2z"/><path d="M10.4 19a1.8 1.8 0 0 0 3.2 0"/><path d="M4 4l16 16"/>' },
    { id: 'data', name: '数据', icon: '<ellipse cx="12" cy="6.2" rx="6.6" ry="2.8"/><path d="M5.4 6.2v11.6c0 1.6 3 2.8 6.6 2.8s6.6-1.2 6.6-2.8V6.2"/><path d="M5.4 12c0 1.6 3 2.8 6.6 2.8s6.6-1.2 6.6-2.8"/>' }
  ];

  let openOn = false;
  const layer = document.createElement('div');
  layer.className = 'ctrl-layer';
  layer.hidden = true;
  layer.innerHTML =
    '<div class="ctrl-scrim" data-ctrl-close></div>' +
    '<section class="ctrl" role="dialog" aria-modal="true" aria-label="控制中心">' +
      '<div class="ctrl-grip" aria-hidden="true"></div>' +
      '<header class="ctrl-head">' +
        '<div class="ctrl-head-tx"><b>控制中心</b><span id="ctrl-sub"></span></div>' +
        '<button class="ctrl-done" type="button" data-ctrl-close>完成</button>' +
      '</header>' +
      '<div class="ctrl-grid" id="ctrl-grid"></div>' +
      '<div class="ctrl-foot"><span class="ctrl-dot"></span><span>下拉打开 · 上滑或点「完成」收起</span></div>' +
    '</section>';
  HOME.appendChild(layer);

  const grid = layer.querySelector('#ctrl-grid');
  const sub = layer.querySelector('#ctrl-sub');

  function tileStatus(id) {
    switch (id) {
      case 'sound': return S.sound.on ? ('音量 ' + S.sound.vol) : '已关闭';
      case 'ring': return ringShort();
      case 'keep': {
        if (!S.keep.on) return '未开启';
        const st = keepState();
        return st.audio ? ('保活中 ' + keepElapsed()) : ('待命 ' + keepElapsed());
      }
      case 'notify': return S.notify.on ? '已开启' : (S.notify.banner ? '仅横幅' : '未开启');
      case 'voice': return (S.voice.on && S.voice.key) ? ('音色 ' + voiceShort(S.voice.voice)) : '未配置';
      case 'decor': return '长按桌面继续';
      case 'lock': return '设计我的锁屏';
      case 'diag': return S.diag.errors.length ? (S.diag.errors.length + ' 条记录') : '全部正常';
      case 'night': return nightLabel();
      case 'full': return isFull() ? '已全屏' : '窗口';
      case 'dnd': return dndLabel();
      case 'data': return '存储 · 导入导出';
    }
    return '';
  }
  function paintGrid() {
    grid.innerHTML = TILES.map(function (t) {
      return '<button class="ctrl-tile" type="button" data-ctrl="' + t.id + '" aria-label="' + esc(t.name) + '">' +
        '<span class="ct-ic"><svg viewBox="0 0 24 24">' + t.icon + '</svg></span>' +
        '<span class="ct-tx"><b>' + esc(t.name) + '</b><em>' + esc(tileStatus(t.id)) + '</em></span>' +
      '</button>';
    }).join('');
  }
  function setTileStatus(id, text) {
    const em = grid.querySelector('[data-ctrl="' + id + '"] em');
    if (em) em.textContent = text;
  }
  function refreshKeepTile() {
    if (S.keep.on) setTileStatus('keep', tileStatus('keep'));
  }

  function dateLine() {
    const d = new Date();
    const wd = '日一二三四五六'[d.getDay()];
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + wd;
  }

  function open() {
    if (openOn) return;
    openOn = true;
    paintGrid();
    if (sub) sub.textContent = dateLine() + ' · 点一格进入设置';
    layer.hidden = false;
    void layer.offsetWidth;
    layer.classList.add('on');
    const done = layer.querySelector('.ctrl-done');
    if (done) setTimeout(function () { try { done.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function close() {
    if (!openOn) return;
    openOn = false;
    layer.classList.remove('on');
    setTimeout(function () { if (!openOn) layer.hidden = true; }, 360);
  }
  function toggle() { openOn ? close() : open(); }

  /* 兜底入口：点左上角「yanio」字标直接拉控制中心。
     顶部下滑在某些手机浏览器上会被页面滚动 / 手势冲突吃掉，点字标一定能开。 */
  const brandBtn = document.getElementById('home-brand');
  if (brandBtn) brandBtn.addEventListener('click', function () { open(); });

  layer.addEventListener('click', function (e) {
    if (e.target.closest('[data-ctrl-close]')) { close(); return; }
    const tile = e.target.closest('[data-ctrl]');
    if (!tile) return;
    const id = tile.dataset.ctrl;
    if (id === 'decor') {
      close();
      setTimeout(function () { if (H.decor && H.decor.open) H.decor.open(); }, 220);
      return;
    }
    if (id === 'lock') {
      close();
      setTimeout(function () { H.openApp('lockscreen'); }, 170);
      return;
    }
    if (id === 'full') {
      /* 快捷开关：直接切全屏，不再跳设置页。先在点击手势内发起全屏，
         再收控制中心，避免延迟后手势失效被浏览器拦。 */
      toggleFullscreen().then(function () { if (isFull()) showFullTip(); });
      close();
      return;
    }
    close();
    const app = id === 'data' ? 'storage' : id;
    setTimeout(function () { H.openApp(app); }, 170);
  });

  /* 上滑收起 */
  let upY = null;
  const ctrlEl = layer.querySelector('.ctrl');
  ctrlEl.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    upY = e.clientY;
  });
  ctrlEl.addEventListener('pointerup', function (e) {
    if (upY != null && upY - e.clientY > 40) close();
    upY = null;
  });
  ctrlEl.addEventListener('pointercancel', function () { upY = null; });

  /* 桌面下滑：顶部 170px 内向下拖 56px 打开 */
  let pull = null, pulledAt = 0, swallowClick = false;
  function blocked(t) {
    return !!(t && t.closest && t.closest('.panel,.view-frame,.ctrl-layer,.call-layer,.decor-bar,.dc-layer,.dc-mini-layer,.w-sheet,.toast,input,textarea,select'));
  }
  HOME.addEventListener('pointerdown', function (e) {
    swallowClick = false;
    if (openOn || e.isPrimary === false || e.button === 2) return;
    if (HOME.classList.contains('decor-on')) return;
    if (blocked(e.target)) return;
    if (e.clientY > 170) return;
    pull = { x: e.clientX, y: e.clientY };
  }, true);
  HOME.addEventListener('pointermove', function (e) {
    if (!pull) return;
    const dy = e.clientY - pull.y;
    const dx = e.clientX - pull.x;
    if (dy > 56 && dy > Math.abs(dx) * 1.25) {
      pull = null;
      pulledAt = Date.now();
      swallowClick = true;
      open();
    }
  }, { passive: true });
  HOME.addEventListener('pointerup', function () { pull = null; }, { passive: true });
  HOME.addEventListener('pointercancel', function () { pull = null; }, { passive: true });
  HOME.addEventListener('click', function (e) {
    if (swallowClick && Date.now() - pulledAt < 450) {
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openOn) close();
  });

  /* 界面点按音：全局委托。以前只挂在 #apps / #dock / 控制中心格子上，
     面板按钮、顶栏和聊天/手机两个内部视图点起来都没声。 */
  const TAP_PICK = 'button,a[href],input,select,textarea,[role="button"],[tabindex],' +
    '[data-app],[data-ctrl],[data-act],[data-sys-act],[data-ddp-v],[data-tab],[data-no-tap]';
  /* 这些点按本身已有专属声音（试听 / 拨号双音 / 发送消息），不再叠点按声 */
  const TAP_SKIP = '[data-no-tap],[data-sys-act^="prev:"],[data-sys-act^="preset:"],' +
    '[data-sys-act^="dial-prev:"],[data-sys-act^="ring-prev:"],[data-sys-act="ring-stop"],[data-key],' +
    '[data-send],.sms-send,.x-dm-send,.psms-send,#wc-send,[data-share-send]';
  let lastTapAt = 0;
  function tapOnClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest(TAP_SKIP)) return;
    const el = t.closest(TAP_PICK);
    if (!el) return;
    /* 打字不响；button / 勾选 / 滑块这类控件算点按 */
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (tag === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image)$/i.test(el.type)) return;
    const now = Date.now();
    if (now - lastTapAt < 45) return;
    lastTapAt = now;
    playEvent('tap');
  }
  document.addEventListener('click', tapOnClick, true);

  /* 聊天 / 手机是同源 iframe，点按不会冒泡到顶层；给它们的文档挂同一委托。
     同步调顶层 playEvent 仍在用户手势栈内，音频上下文可正常解锁。 */
  function bindFrameTap(frame) {
    let doc = null;
    try { doc = frame.contentDocument; } catch (e) { return; }
    if (!doc || doc.__yanioTap) return;
    doc.__yanioTap = 1;
    doc.addEventListener('click', tapOnClick, true);
  }
  document.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'IFRAME') bindFrameTap(e.target);
  }, true);

  setInterval(function () {
    if (S.keep.on) refreshKeepTile();
    if (S.dnd.on || S.dnd.nightOn || S.dnd.mode === 'auto') setTileStatus('dnd', dndLabel());
  }, 1000);
  setInterval(dndTick, 30000);
  setTimeout(dndTick, 800);

  document.addEventListener('fullscreenchange', function () {
    paintGrid();
    if (H.current === 'fullscreen') H.openApp('fullscreen');
  });
  applyNight();

  /* ================= 对外接口 ================= */
  Y.system = Y.system || {};
  Y.system.ringStart = ringStart;
  Y.system.ringStop = function () { stopRing(true); };
  Y.system.play = playEvent;
  Y.system.settings = function () { return JSON.parse(JSON.stringify(S)); };
  Y.system.get = function () { return JSON.parse(JSON.stringify(S)); };
  Y.system.isDnd = dndActive;
  Y.system.isNight = function () { return !!S.night.on; };
  Y.system.keepState = keepState;
  /* 动态 / 通话这类「不是聊天消息」的事件也走同一套通知开关 */
  Y.system.notify = function (kind, title, body) {
    if (dndActive()) return false;
    if (kind === 'social' && S.notify.social === false) return false;
    if (kind === 'call' && S.notify.call === false) return false;
    if (S.notify.banner) showBanner(title, body);
    systemNotify(title, body, 'yanio-' + (kind || 'event'));
    return true;
  };
  Y.system.speak = mmSpeak;
  Y.system.stopSpeak = mmStop;
  Y.system.mmTest = async function (text) {
    try { await mmPlay(text || '我在。今天也想和你说一会儿话。'); return { ok: true }; }
    catch (e) { return { ok: false, msg: mmWhy(e) }; }
  };
  Y.system.mmVoices = mmVoices;
  Y.system.update = function (key, val) {
    if (!key) return;
    S[key] = val;
    saveNow();
    if (key === 'night') applyNight();
    if (key === 'sound' || key === 'notify') { /* 只改显示 */ }
    paintGrid();
  };
  window.YanioSystem = Y.system;

  /* ================= 功能页：沿用设置页的纸卡排版 ================= */
  const hero = H.hero || function (kicker, title, desc) {
    return '<div class="rp-hero">' +
      '<span class="rp-hero-k">' + kicker + '</span>' +
      '<h3 class="rp-hero-t">' + title + '</h3>' +
      '<p class="rp-hero-p">' + desc + '</p></div>';
  };
  function group(key, no, title, inner) {
    return '<div class="rp-group" data-sys-group="' + key + '">' +
      '<h4 class="rp-gt"><span>' + no + '</span>' + title + '</h4>' + inner + '</div>';
  }
  function sysSw(path, on) {
    return '<button type="button" class="rp-switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' +
      (on ? 'true' : 'false') + '" data-sys-switch="' + path + '"><i></i></button>';
  }
  function sysNum(path, val, min, max, step) {
    return '<input class="rp-input" type="number" inputmode="decimal" min="' + min + '" max="' + max +
      '" step="' + (step || 1) + '" value="' + val + '" data-sys-num="' + path + '">';
  }
  function tile(label, ctrl) {
    return '<div class="rp-tile"><span class="rp-tile-k">' + label + '</span>' +
      '<div class="rp-num">' + ctrl + '</div></div>';
  }
  function line(label, hint, ctrl, col) {
    return '<div class="rp-line' + (col ? ' col' : '') + '"><span class="rp-k">' + label +
      (hint ? '<small>' + hint + '</small>' : '') + '</span>' + ctrl + '</div>';
  }
  function card(title, badge, onPath, inner) {
    return '<div class="rp-card"' + (onPath ? ' data-sys-on="' + onPath + '"' : '') + '>' +
      '<div class="rp-top"><span class="rp-name">' + title + '</span>' +
        (badge ? '<span class="rp-badge"' + (badge.key ? ' data-sys-badge="' + badge.key + '"' : '') + '>' +
          esc(badge.text || '') + '</span>' : '') +
        (onPath ? sysSw(onPath, !!getP(onPath)) : '') +
      '</div>' +
      (inner ? '<div class="rp-fields">' + inner + '</div>' : '') +
    '</div>';
  }
  function page(el) {
    el.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'yg-page';
    el.appendChild(root);
    return root;
  }
  function badgeText(key) {
    if (key === 'ring') return ringShort();
    if (key === 'keep') return S.keep.on ? (keepState().audio ? ('保活中 ' + keepElapsed()) : ('待命 ' + keepElapsed())) : '未开启';
    if (key === 'perm') return permText();
    if (key === 'night') return nightLabel();
    if (key === 'dnd') return dndLabel();
    if (key === 'full') return isFull() ? '已全屏' : '窗口';
    if (key === 'voice') return (S.voice.on && S.voice.key) ? '已配置' : '未配置';
    if (key === 'mm') return S.voice.key ? (S.voice.model || '自动') : '未填 Key';
    return null;
  }
  function syncSys(root) {
    root.querySelectorAll('[data-sys-switch]').forEach(function (b) {
      const on = !!getP(b.dataset.sysSwitch);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    root.querySelectorAll('[data-sys-num]').forEach(function (i) {
      if (document.activeElement === i) return;
      const v = getP(i.dataset.sysNum);
      if (v != null && String(i.value) !== String(v)) i.value = v;
    });
    root.querySelectorAll('[data-sys-on]').forEach(function (c) {
      c.classList.toggle('off', !getP(c.dataset.sysOn));
    });
    root.querySelectorAll('[data-sys-badge]').forEach(function (b) {
      const t = badgeText(b.dataset.sysBadge);
      if (t != null) b.textContent = t;
    });
    root.querySelectorAll('[data-sys-seg]').forEach(function (seg) {
      const v = String(getP(seg.dataset.sysSeg));
      seg.querySelectorAll('[data-v]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.v === v);
      });
    });
  }
  function mount(root, act) {
    root.addEventListener('click', function (e) {
      const sw = e.target.closest('[data-sys-switch]');
      if (sw) {
        e.preventDefault();
        const p = sw.dataset.sysSwitch;
        const v = !getP(p);
        setP(p, v);
        if (p === 'keep.on') keepToggle(v);
        if (p === 'night.on') applyNight();
        if (p === 'dnd.on') {
          if (!v) S.dnd.askedDay = nightKey();
          toast(v ? '免打扰已开启' : '免打扰已关闭');
        }
        if (p === 'notify.on' && v) {
          requestNotify().then(function (res) {
            syncSys(root);
            paintGrid();
            if (res !== 'granted') toast('通知权限没有打开，只能显示桌面横幅');
          });
        }
        saveNow();
        syncSys(root);
        paintGrid();
        return;
      }
      const seg = e.target.closest('[data-sys-seg] button');
      if (seg) {
        const box = seg.parentElement;
        const path = box.dataset.sysSeg;
        let v = seg.dataset.v;
        if (path.indexOf('voice.speed') === 0) v = Number(v);
        setP(path, v);
        saveNow();
        syncSys(root);
        if (path.indexOf('night.') === 0) applyNight();
        paintGrid();
        return;
      }
      const b = e.target.closest('[data-sys-act]');
      if (b && act) act(b.dataset.sysAct, b, root);
    });
    root.addEventListener('input', function (e) {
      const i = e.target.closest('[data-sys-num]');
      if (!i) return;
      setP(i.dataset.sysNum, num(i.value, getP(i.dataset.sysNum), +i.min || 0, +i.max || 100));
      save();
    });
    root.addEventListener('change', function (e) {
      const i = e.target.closest('[data-sys-num]');
      if (!i) return;
      setP(i.dataset.sysNum, num(i.value, getP(i.dataset.sysNum), +i.min || 0, +i.max || 100));
      saveNow();
      syncSys(root);
      paintGrid();
    });
  }

  /* 事件音卡：开关 + 预设 + 试听 / 上传 / 用回内置 */
  function evCard(key, presets, title, sub) {
    const c = evCfg(key);
    const pills = presets.map(function (p) {
      return '<button type="button" data-sys-act="preset:' + key + ':' + p + '"' +
        (c.preset === p ? ' class="on"' : '') + '>' + esc(presetName(p)) + '</button>';
    }).join('');
    return card(title, null, 'sound.ev.' + key + '.on',
      '<p class="rp-hint" style="margin:-2px 0 8px">' + esc(sub) + '</p>' +
      '<div class="rp-syms">' + pills + '</div>' +
      '<div class="id-acts">' +
        '<button class="id-btn" type="button" data-sys-act="prev:' + key + '">试听</button>' +
        '<button class="id-btn ghost" type="button" data-sys-act="upload:' + key + '">上传音频</button>' +
        (c.custom ? '<button class="id-btn ghost" type="button" data-sys-act="clear:' + key + '">用回内置</button>' : '') +
      '</div>' +
      '<p class="rp-hint">' + (c.custom ? '当前：自定义音频（按原音量循环 / 播放）' : '当前：' + esc(presetName(c.preset))) + '</p>' +
      '<input type="file" accept="audio/*" data-ev-file="' + key + '" hidden>');
  }
  function bindEvFiles(root) {
    root.querySelectorAll('[data-ev-file]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        const key = inp.dataset.evFile;
        const f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        if (f.size > 6 * 1024 * 1024) { toast('音频太大了，换一首 6MB 以内的'); return; }
        const reader = new FileReader();
        reader.onload = function () {
          const M = media();
          if (!M) { toast('本机存储不可用'); return; }
          M.put('sound-' + key + '-' + Date.now(), String(reader.result || '')).then(function (ref) {
            S.sound.ev[key].custom = ref;
            saveNow();
            paintGrid();
            if (H.current === 'sound') H.openApp('sound');
            if (H.current === 'ring') H.openApp('ring');
            toast('已换成你上传的音频');
          }, function () { toast('这段音频存不下，换短一点的'); });
        };
        reader.onerror = function () { toast('这个音频文件读不出来'); };
        reader.readAsDataURL(f);
      });
    });
  }

  /* ---------------- 01 音效设置 ---------------- */
  function buildSound(el) {
    const root = page(el);
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('SOUND', '声音', 'TA 发来、我发出、界面点按、拨号键盘各有一声。每一声都能换内置音或上传自己的音频；点按时才出声，后台不空响。') +
      group('g-snd', '01', '总开关与音量',
        card('整体音效', null, 'sound.on',
          '<div class="rp-grid one">' + tile('音量', sysNum('sound.vol', S.sound.vol, 0, 100) + '<em>%</em>') + '</div>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="prev:partnerMsg">试听 · 消息</button>' +
          '<button class="id-btn" type="button" data-sys-act="prev:tap">试听 · 点按</button></div>' +
          '<p class="rp-hint">关掉整体音效等于全部静音，下面每个事件的开关会保留。试听不受总开关影响。</p>')) +
      group('g-snd-ev', '02', '提示音',
        evCard('partnerMsg', MSG_PRESETS, 'TA 发来消息', '对方发来新消息时响一声') +
        evCard('myMsg', MSG_PRESETS, '我发出消息', '我按下发送时响一声') +
        evCard('tap', MSG_PRESETS, '界面点按', '点界面按钮、切换页面时轻响') +
        card('拨号按键', null, 'sound.ev.dial.on',
          '<p class="rp-hint" style="margin:-2px 0 8px">通话拨号键盘的 iOS 双音按键音，音量跟随上面的总音量；和「界面点按」分开开关，试听不受总开关影响。</p>' +
          '<div class="id-acts">' +
            '<button class="id-btn" type="button" data-sys-act="dial-prev:1">试听 · 1</button>' +
            '<button class="id-btn ghost" type="button" data-sys-act="dial-prev:5">试听 · 5</button>' +
            '<button class="id-btn ghost" type="button" data-sys-act="dial-prev:0">试听 · 0</button>' +
          '</div>')) +
    '</div>';
    bindEvFiles(root);
    mount(root, function (act) {
      if (act.indexOf('prev:') === 0) { previewEvent(act.slice(5)); return; }
      if (act.indexOf('dial-prev:') === 0) { previewDial(act.slice(10)); return; }
      if (act.indexOf('preset:') === 0) {
        const rest = act.slice(7);
        const k = rest.slice(0, rest.lastIndexOf(':'));
        const p = rest.slice(rest.lastIndexOf(':') + 1);
        dropEvCustom(k);
        S.sound.ev[k].preset = p;
        saveNow();
        paintGrid();
        buildSound(el);
        previewEvent(k);
        return;
      }
      if (act.indexOf('upload:') === 0) {
        const inp = root.querySelector('[data-ev-file="' + act.slice(7) + '"]');
        if (inp) inp.click();
        return;
      }
      if (act.indexOf('clear:') === 0) {
        dropEvCustom(act.slice(6));
        saveNow();
        paintGrid();
        buildSound(el);
        toast('已用回内置音');
      }
    });
  }

  /* ---------------- 02 来电铃声 ---------------- */
  function buildRing(el) {
    const root = page(el);
    const a = evCfg('call'), b = evCfg('callVideo');
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('RING', '来电铃声', '语音与视频分开设。呼出或接听时循环响，接通即停；内置铃声本机合成，上传的音频只存在本机。') +
      group('g-ring', '01', '铃声',
        evCard('call', RING_PRESETS, '语音来电铃声', '语音通话循环响，接通才停') +
        evCard('callVideo', RING_PRESETS, '视频来电铃声', '视频通话循环响，接通才停')) +
      group('g-ring-prev', '02', '试听',
        card('试听当前铃声', { key: 'ring', text: ringShort() }, null,
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="ring-prev:voice">试听 · 语音</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="ring-prev:video">试听 · 视频</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="ring-stop">停止</button></div>' +
          '<p class="rp-hint">试听最多响 6 秒；接通电话时会自动停。上传的音频会按原音量循环。</p>')) +
    '</div>';
    bindEvFiles(root);
    mount(root, function (act) {
      if (act.indexOf('prev:') === 0) {
        const k = act.slice(5);
        if (k === 'call') previewRing(false);
        else if (k === 'callVideo') previewRing(true);
        else previewEvent(k);
        return;
      }
      if (act.indexOf('preset:') === 0) {
        const rest = act.slice(7);
        const k = rest.slice(0, rest.lastIndexOf(':'));
        const p = rest.slice(rest.lastIndexOf(':') + 1);
        dropEvCustom(k);
        S.sound.ev[k].preset = p;
        saveNow();
        paintGrid();
        buildRing(el);
        previewEvent(k);
        return;
      }
      if (act.indexOf('upload:') === 0) {
        const inp = root.querySelector('[data-ev-file="' + act.slice(7) + '"]');
        if (inp) inp.click();
        return;
      }
      if (act.indexOf('clear:') === 0) {
        dropEvCustom(act.slice(6));
        saveNow();
        paintGrid();
        buildRing(el);
        toast('已用回内置铃声');
        return;
      }
      if (act === 'ring-prev:voice') previewRing(false);
      if (act === 'ring-prev:video') previewRing(true);
      if (act === 'ring-stop') { stopRing(true); stopPreviewAudio(); toast('铃声已停'); }
    });
  }

  /* ---------------- 03 后台保活 ---------------- */
  let keepTicker = null;
  function kaDropAudio() {
    if (kaEl) {
      try { kaEl.pause(); } catch (e) {}
      kaEl = null;
    }
  }
  function buildKeep(el) {
    const root = page(el);
    const st = keepState();
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('KEEP', '后台保活', '切到后台时循环播放一段音频，压住浏览器对定时器的节流，让 TA 的回复链尽量继续走。默认用近乎无声的 buffer。') +
      group('g-keep', '01', '保活',
        card('后台保活', { key: 'keep', text: S.keep.on ? (st.audio ? '保活中' : '待命') : '未开启' }, 'keep.on',
          line('保活音频', S.keep.custom ? '自定义音频（会占用手机音频通道）' : '默认近无声 buffer（不抢别的 App 音频）',
            '<span class="rp-badge">' + (S.keep.custom ? '自定义' : '默认') + '</span>') +
          line('当前状态', st.hidden ? '已切到后台' : '前台（切后台才播，省电）',
            '<span class="rp-badge">' + (st.audio ? '播放中' : '待命') + '</span>') +
          line('已保活', keepElapsed() || '—', '<span class="rp-badge" data-keep-elapsed>' + (keepElapsed() || '—') + '</span>') +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="keep-test">立即检查</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="keep-upload">上传保活音频</button>' +
          (S.keep.custom ? '<button class="id-btn ghost" type="button" data-sys-act="keep-clear">用回静音</button>' : '') +
          '</div>' +
          '<p class="rp-hint">它不保证进程一定活着：系统省电、内存回收仍可能暂停页面。默认 buffer 开销很小、不上传、不联网；自定义音频按原音量循环，会占手机的音频通道。</p>' +
          '<input type="file" accept="audio/*" data-keep-file hidden>')) +
    '</div>';
    const file = root.querySelector('[data-keep-file]');
    if (file) file.addEventListener('change', function () {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      if (f.size > 6 * 1024 * 1024) { toast('音频太大了，换一个 6MB 以内的'); return; }
      const reader = new FileReader();
      reader.onload = function () {
        const M = media();
        if (!M) { toast('本机存储不可用'); return; }
        M.put('keep-' + Date.now(), String(reader.result || '')).then(function (ref) {
          kaDropAudio();
          S.keep.custom = ref;
          saveNow();
          if (S.keep.on && document.hidden) kaPlay();
          paintGrid();
          buildKeep(el);
          toast('已换成自定义保活音频');
        }, function () { toast('这段音频存不下，换短一点的'); });
      };
      reader.onerror = function () { toast('这个音频文件读不出来'); };
      reader.readAsDataURL(f);
    });
    mount(root, function (act) {
      if (act === 'keep-test') {
        if (!S.keep.on) keepToggle(true);
        else kaSync();
        const s = keepState();
        const badge = root.querySelector('[data-keep-elapsed]');
        if (badge) badge.textContent = keepElapsed() || '—';
        toast(s.audio ? '保活正常 · 音频在播' : '保活已就绪 · 切到后台后开始播放');
        paintGrid();
      }
      if (act === 'keep-upload' && file) file.click();
      if (act === 'keep-clear') {
        const old = S.keep.custom;
        S.keep.custom = '';
        kaDropAudio();
        saveNow();
        if (old) { try { const M = media(); if (M && M.remove) M.remove(old); } catch (e) {} }
        if (S.keep.on && document.hidden) kaPlay();
        buildKeep(el);
        paintGrid();
        toast('已用回默认静音音频');
      }
    });
    if (keepTicker) clearInterval(keepTicker);
    keepTicker = setInterval(function () {
      if (!document.contains(root)) { clearInterval(keepTicker); keepTicker = null; return; }
      const badge = root.querySelector('[data-sys-badge="keep"]');
      if (badge) badge.textContent = S.keep.on ? (keepState().audio ? '保活中' : '待命') : '未开启';
      const el2 = root.querySelector('[data-keep-elapsed]');
      if (el2) el2.textContent = keepElapsed() || '—';
    }, 1000);
  }

  /* ---------------- 04 通知弹窗 ---------------- */
  function buildNotify(el) {
    const root = page(el);
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('NOTIFY', '通知弹窗', 'TA 发来消息时，不在聊天页就弹一条。桌面横幅与系统通知可以分开开关；免打扰期间一律不弹。') +
      group('g-notify', '01', '弹窗',
        card('通知弹窗', null, 'notify.on',
          line('桌面内横幅', '在 yanio 桌面顶部显示消息', sysSw('notify.banner', S.notify.banner)) +
          line('提示音', '弹窗时也响「TA 发来消息」那一声', sysSw('sound.ev.partnerMsg.on', evCfg('partnerMsg').on)) +
          line('横幅停留', '秒', sysNum('notify.dur', S.notify.dur, 2, 12) + '<em>秒</em>', true) +
          '<p class="rp-hint">正在聊天页里看时不重复弹；免打扰期间消息照收，只是不弹不响。</p>')) +
      group('g-notify-ev', '02', '哪些事件',
        card('事件', null, null,
          line('聊天消息', 'TA 发来的新消息', sysSw('notify.msg', S.notify.msg)) +
          line('通话', '来电 / 未接（有通话事件时）', sysSw('notify.call', S.notify.call)) +
          line('动态', 'TA 发圈 / 点赞 / 评论', sysSw('notify.social', S.notify.social)))) +
      group('g-notify-perm', '03', '系统权限',
        card('系统权限', { key: 'perm', text: permText() }, null,
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="perm">申请权限</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="notify-test">发送测试通知</button></div>' +
          '<p class="rp-hint">权限由浏览器决定；被拒绝后要去地址栏左侧的网站设置里改回来。</p>')) +
    '</div>';
    mount(root, function (act) {
      if (act === 'perm') {
        requestNotify().then(function () {
          syncSys(root);
          paintGrid();
          toast('系统通知权限：' + permText());
        });
      }
      if (act === 'notify-test') {
        requestNotify().then(function (res) {
          syncSys(root);
          if (res !== 'granted' && S.notify.banner) {
            S.notify.on = false;
            saveNow();
            syncSys(root);
            paintGrid();
            showBanner('yanio', '通知权限没开，桌面横幅也能看到。');
            toast('系统通知没权限，先看桌面横幅');
            return;
          }
          if (res === 'granted') {
            S.notify.on = true;
            saveNow();
            syncSys(root);
            paintGrid();
            systemNotify('yanio · 通知测试', '通知通道是通的。TA 的消息会弹在这里。', 'yanio-test');
          }
          if (S.notify.banner) showBanner('yanio', '通知测试 · 桌面横幅也能看到。');
        });
      }
    });
  }

  /* ---------------- 05 MiniMax 语音 ---------------- */
  function buildVoice(el) {
    const root = page(el);
    const models = MM_MODELS.map(function (m) {
      return '<button type="button" data-sys-act="model:' + m + '"' +
        (S.voice.model === m ? ' class="on"' : '') + '>' + m.replace('speech-', '') + '</button>';
    }).join('');
    const voices = MM_VOICES.map(function (v) {
      return '<button type="button" data-sys-act="voice:' + v[0] + '"' +
        (S.voice.voice === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>';
    }).join('');
    const speeds = [['0.8', '慢'], ['1', '常速'], ['1.2', '稍快'], ['1.5', '快']].map(function (x) {
      return '<button type="button" data-v="' + x[0] + '"' + (String(S.voice.speed) === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
    }).join('');
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('VOICE', 'MiniMax 语音', '浏览器直连 MiniMax 官方 t2a_v2。Key、GroupId、模型与 voice_id 只存在本机；聊天里长按 TA 的消息就能朗读。') +
      group('g-voice', '01', '账号',
        card('MiniMax 语音', { key: 'mm', text: badgeText('mm') }, 'voice.on',
          '<label class="id-field"><span>API Key<small>只存在本机 localStorage，不上传</small></span>' +
          '<input class="id-input" type="password" autocomplete="off" data-sys-text="voice.key" value="' +
          esc(S.voice.key) + '" placeholder="粘贴 Key"></label>' +
          '<label class="id-field" style="margin-top:11px"><span>GroupId<small>老控制台 Key 才要；新版平台留空</small></span>' +
          '<input class="id-input" autocomplete="off" data-sys-text="voice.group" value="' +
          esc(S.voice.group) + '" placeholder="留空即可"></label>' +
          '<label class="id-field" style="margin-top:11px"><span>接口地址<small>留空=自动轮询官方地址</small></span>' +
          '<input class="id-input" autocomplete="off" data-sys-text="voice.host" value="' +
          esc(S.voice.host) + '" placeholder="https://api.minimaxi.com"></label>')) +
      group('g-voice-model', '02', '模型与音色',
        card('语音参数', null, null,
          '<div class="id-field"><span>模型<small>8 枚官方在售语音模型</small></span><div class="rp-syms">' + models + '</div></div>' +
          '<label class="id-field" style="margin-top:12px"><span>voice_id<small>点下面「读取我的音色」从名单里挑</small></span>' +
          '<input class="id-input" autocomplete="off" data-sys-text="voice.voice" value="' +
          esc(S.voice.voice) + '" placeholder="例如 female-shaonv"></label>' +
          '<div class="rp-syms" style="margin-top:8px">' + voices + '</div>' +
          '<div class="id-field" style="margin-top:12px"><span>语速</span><div class="rp-seg" data-sys-seg="voice.speed">' + speeds + '</div></div>' +
          '<div class="id-field" style="margin-top:12px"><span>情绪<small>2.8 模型会按句子自动挑</small></span>' +
          '<div style="display:flex;justify-content:flex-end">' + sysSw('voice.emotion', S.voice.emotion) + '</div></div>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="mm-voices">读取我的音色</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="voice-clear">清空 Key</button></div>')) +
      group('g-voice-test', '03', '试听',
        card('念一句', null, null,
          '<textarea class="id-input" rows="3" data-sys-text="voice.test" placeholder="我在。今天也想和你说一会儿话。">' +
          '我在。今天也想和你说一会儿话。</textarea>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="voice-play">朗读这句</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="voice-stop">停止</button></div>' +
          '<p class="rp-hint" data-mm-note>Key 只在本机；合成失败时会显示官方返回的原因。</p>')) +
      (S.voice.voices && S.voice.voices.length
        ? '<div class="rp-group"><h4 class="rp-gt"><span>04</span>读到的音色</h4>' +
          '<div class="rp-card"><div class="rp-syms">' + S.voice.voices.map(function (v) {
            return '<button type="button" data-sys-act="pickvoice:' + esc(v.id) + '">' + esc(v.name || v.id) + '</button>';
          }).join('') + '</div></div></div>'
        : '') +
    '</div>';

    root.querySelectorAll('[data-sys-text]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        const path = inp.dataset.sysText;
        if (path === 'voice.test') return;
        setP(path, inp.value.trim());
        saveNow();
        paintGrid();
        syncSys(root);
      });
    });

    function note(msg) {
      const n = root.querySelector('[data-mm-note]');
      if (n) n.textContent = msg;
    }

    mount(root, function (act) {
      if (act.indexOf('model:') === 0) {
        S.voice.model = act.slice(6);
        saveNow();
        root.querySelectorAll('[data-sys-act^="model:"]').forEach(function (b) {
          b.classList.toggle('on', b.dataset.sysAct === 'model:' + S.voice.model);
        });
        paintGrid();
        return;
      }
      if (act.indexOf('voice:') === 0) {
        S.voice.voice = act.slice(6);
        saveNow();
        root.querySelectorAll('[data-sys-act^="voice:"]').forEach(function (b) {
          b.classList.toggle('on', b.dataset.sysAct === 'voice:' + S.voice.voice);
        });
        const inp = root.querySelector('[data-sys-text="voice.voice"]');
        if (inp) inp.value = S.voice.voice;
        paintGrid();
        return;
      }
      if (act.indexOf('pickvoice:') === 0) {
        S.voice.voice = act.slice(9);
        saveNow();
        buildVoice(el);
        return;
      }
      if (act === 'voice-clear') {
        S.voice.key = '';
        saveNow();
        paintGrid();
        buildVoice(el);
        toast('Key 已清空');
        return;
      }
      if (act === 'voice-stop') { mmStop(); toast('已停止'); return; }
      if (act === 'voice-play') {
        const ta = root.querySelector('[data-sys-text="voice.test"]');
        const text = ta && ta.value.trim() ? ta.value.trim() : '我在。今天也想和你说一会儿话。';
        note('正在合成…');
        YanioSystem.mmTest(text).then(function (r) {
          note(r.ok ? '正在播放。' : ('合成失败：' + r.msg));
        });
        return;
      }
      if (act === 'mm-voices') {
        note('正在读取音色名单…');
        mmVoices().then(function (list) {
          S.voice.voices = list.slice(0, 30);
          if (list.length && !S.voice.voice) S.voice.voice = list[0].id;
          saveNow();
          buildVoice(el);
          note('读到 ' + list.length + ' 个音色，点一枚就能填进 voice_id。');
        }, function (e) {
          note('读取失败：' + (e && e.message ? e.message : e));
        });
      }
    });
  }

  /* ---------------- 06 信息诊断 ---------------- */
  async function diagChecks() {
    const out = [];
    function add(name, ok, detail) { out.push({ name: name, ok: !!ok, detail: String(detail == null ? '' : detail) }); }
    try {
      localStorage.setItem('yanio.diag.probe', '1');
      const v = localStorage.getItem('yanio.diag.probe');
      localStorage.removeItem('yanio.diag.probe');
      add('本地存储', v === '1', v === '1' ? '可读写' : '写入后读不回来');
    } catch (e) { add('本地存储', false, '被浏览器禁用或已满'); }
    try {
      const M = media();
      const st = M && M.stats ? await M.stats() : null;
      add('IndexedDB 媒体', st && st.ok, st && st.ok ? (st.count + ' 个 / ' + fmtBytes(st.bytes)) : '不可用');
    } catch (e) { add('IndexedDB 媒体', false, '读取失败'); }
    add('通知权限', ('Notification' in window) && Notification.permission === 'granted', permText());
    add('音频上下文', !!acGet(), acGet() ? '可用' : '不可用');
    add('本机语音', 'speechSynthesis' in window, ('speechSynthesis' in window) ? '可用（MiniMax 之外的兜底）' : '不可用');
    add('全屏', !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen), '可由点击触发');
    add('剪贴板', !!(navigator.clipboard && navigator.clipboard.writeText), (navigator.clipboard && navigator.clipboard.writeText) ? '可写' : '只能手动选中复制');
    add('网络', navigator.onLine, navigator.onLine ? '在线' : '离线');
    add('屏幕常亮', 'wakeLock' in navigator, ('wakeLock' in navigator) ? '支持' : '不支持');
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        add('存储配额', true, fmtBytes(est.usage) + ' / ' + fmtBytes(est.quota));
      } catch (e) { add('存储配额', false, '读取失败'); }
    }
    return out;
  }
  async function diagText(checks) {
    const L = [];
    function add(k, v) { L.push(k + '：' + v); }
    add('应用', 'yanio · 控制中心信息诊断');
    add('时间', new Date().toLocaleString('zh-CN'));
    add('地址', location.href);
    add('UA', navigator.userAgent);
    add('视口', window.innerWidth + '×' + window.innerHeight + ' @' + (Math.round((window.devicePixelRatio || 1) * 100) / 100) + 'x');
    add('语言', navigator.language || '-');
    add('安全上下文', window.isSecureContext ? '是' : '否');
    add('运行时长', elapsedText(performance.now()));

    let total = 0;
    const rows = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || '';
        const b = (v.length + String(k).length) * 2;
        total += b;
        rows.push([k, b]);
      }
    } catch (e) {}
    rows.sort(function (a, b) { return b[1] - a[1]; });
    add('localStorage', rows.length + ' 项 / ' + fmtBytes(total));
    rows.slice(0, 10).forEach(function (r) { L.push('  · ' + r[0] + ' — ' + fmtBytes(r[1])); });

    L.push('');
    L.push('—— 自检 ——');
    (checks || []).forEach(function (c) {
      L.push((c.ok ? '✓ ' : '✗ ') + c.name + (c.detail ? '：' + c.detail : ''));
    });

    try {
      const d = Y.store ? Y.store.chat() : null;
      add('聊天消息', ((d && d.messages) || []).length + ' 条');
    } catch (e) { add('聊天消息', '读取失败'); }
    const HS = H.S || {};
    add('桌面数据', [(HS.cards || []).length + ' 字卡',
      (HS.photos || []).length + ' 照片',
      (HS.moments || []).length + ' 动态'].join(' / '));
    add('控制中心', '音效' + (S.sound.on ? '开' : '关') + ' · 音量' + S.sound.vol +
      ' · 铃声' + ringShort() + ' · 保活' + (S.keep.on ? '开' : '关') +
      ' · 弹窗' + (S.notify.on ? '开' : '关') + ' · MiniMax' + (S.voice.on ? '开' : '关'));
    add('错误记录', (S.diag.errors || []).length + ' 条');
    (S.diag.errors || []).slice(0, 5).forEach(function (e) {
      L.push('  · ' + new Date(e.at).toLocaleTimeString('zh-CN') + ' [' + e.kind + '] ' + e.msg);
    });
    return L.join('\n');
  }

  let diagCache = '';
  function buildDiag(el) {
    const root = page(el);
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('DIAG', '信息诊断', '本机的环境、存储、能力自检与最近错误。整段可以复制或导出留档。') +
      group('g-diag-check', '01', '自检',
        card('能力检查', { text: '读取中' }, null,
          '<div class="diag-checks" data-diag-checks>正在检查…</div>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="diag-run">重新自检</button></div>')) +
      group('g-diag', '02', '现场报告',
        card('现场报告', { text: '读取中' }, null,
          '<pre class="yg-report" data-diag-out>正在读取…</pre>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="diag-copy">复制报告</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="diag-save">导出 .txt</button>' +
          '<button class="id-btn ghost" type="button" data-sys-act="diag-clear">清空错误</button></div>' +
          '<p class="rp-hint">报告只在本机生成，不会自动上传。遇到异常时整段复制留档即可。</p>')) +
    '</div>';

    const out = root.querySelector('[data-diag-out]');
    const checksEl = root.querySelector('[data-diag-checks]');
    const badge = root.querySelector('.rp-badge');
    async function refresh() {
      let checks = [];
      try { checks = await diagChecks(); } catch (e) {}
      if (checksEl) {
        checksEl.innerHTML = checks.map(function (c) {
          return '<div class="diag-row"><span class="diag-dot' + (c.ok ? ' ok' : ' bad') + '"></span>' +
            '<b>' + esc(c.name) + '</b><em>' + esc(c.detail) + '</em></div>';
        }).join('') || '<p class="rp-hint">没有可检查的项目。</p>';
      }
      try {
        diagCache = await diagText(checks);
      } catch (e) {
        diagCache = '报告生成失败：' + (e && e.message ? e.message : e);
      }
      if (out) out.textContent = diagCache;
      if (badge) badge.textContent = (S.diag.errors || []).length ? ((S.diag.errors || []).length + ' 条错误') : '全部正常';
    }
    refresh();

    mount(root, function (act) {
      if (act === 'diag-run') { refresh(); toast('已重新自检'); }
      if (act === 'diag-copy') {
        copyText(diagCache).then(function () { toast('报告已复制'); }, function () { toast('复制失败，可以导出 .txt'); });
      }
      if (act === 'diag-save') {
        downloadText('yanio-诊断-' + new Date().toISOString().slice(0, 10) + '.txt', diagCache);
        toast('报告已导出');
      }
      if (act === 'diag-clear') {
        S.diag.errors = [];
        saveNow();
        paintGrid();
        refresh();
        toast('错误记录已清空');
      }
    });
  }

  function copyText(text) {
    text = String(text || '');
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        ok ? resolve() : reject(new Error('copy'));
      } catch (e) { reject(e); }
    });
  }
  function downloadText(name, text) {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    } catch (e) { toast('导出失败'); }
  }

  /* ---------------- 07 夜间模式 ---------------- */
  function buildNight(el) {
    const root = page(el);
    const lv = String(S.night.level);
    const levels = [['22', '轻'], ['34', '中'], ['48', '深']].map(function (x) {
      return '<button type="button" data-v="' + x[0] + '"' + (lv === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
    }).join('');
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('NIGHT', '夜间模式', '整站换成深色：桌面、纸卡、聊天与 TA 的手机一起变暗。三档深度，改了即时看到，刷新后保留。') +
      group('g-night', '01', '夜间',
        card('夜间模式', { key: 'night', text: nightLabel() }, 'night.on',
          '<div class="rp-seg" data-sys-seg="night.level">' + levels + '</div>' +
          '<p class="rp-hint">深色是真正换色，不是盖一层黑：白卡、输入框、聊天气泡都会跟着变。切到控制中心或任意页面也一起变；关掉立刻恢复。</p>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="night-preview">预览深色</button></div>')) +
    '</div>';
    mount(root, function (act) {
      if (act === 'night-preview') {
        S.night.on = !S.night.on;
        saveNow();
        applyNight();
        syncSys(root);
        paintGrid();
        buildNight(el);
      }
    });
  }

  /* ---------------- 08 全屏模式 ---------------- */
  async function toggleFullscreen() {
    try {
      if (isFull()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else { toast('这个浏览器不支持全屏'); return; }
      }
    } catch (e) { toast('全屏被浏览器拦住了'); }
    paintGrid();
  }
  function buildFullscreen(el) {
    const root = page(el);
    const full = isFull();
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('FULL', '全屏模式', '铺满整块屏幕，少一层浏览器边框。控制中心的「全屏模式」格子点一下就能直接开关。') +
      group('g-full', '01', '全屏',
        card('全屏模式', { text: full ? '已全屏' : '窗口' }, null,
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="fs-toggle">' +
          (full ? '退出全屏' : '进入全屏') + '</button></div>' +
          '<p class="rp-hint">浏览器要求点一下才能进入；按 Esc 或再点一次退出。</p>' +
          '<p class="rp-hint">把浏览器切到后台会<span style="color:#e5484d">自动退出全屏</span>。手机系统自带的顶部栏也会跟着回来——这是<span style="color:#e5484d">浏览器的限制</span>而非网站的问题。想长期全屏：把网页「添加到主屏幕」后从桌面图标打开。</p>')) +
    '</div>';
    mount(root, function (act) {
      if (act === 'fs-toggle') toggleFullscreen().then(function () { H.openApp('fullscreen'); });
    });
  }

  /* ---------------- 09 免打扰 ---------------- */
  function buildDnd(el) {
    const root = page(el);
    const modes = [['ask', '每晚问我'], ['auto', '到点自动开'], ['off', '不用了']].map(function (x) {
      return '<button type="button" data-v="' + x[0] + '"' + (S.dnd.mode === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
    }).join('');
    root.innerHTML = '<div class="rp-sec yg-sec">' +
      hero('DND', '免打扰', 'TA 主动发消息、发圈、来电会在这段时间让位；消息照收，只是不主动冒出来。手动开关立即生效，夜里那一档 23:00–07:00。') +
      group('g-dnd', '01', '现在',
        card('免打扰模式', { key: 'dnd', text: dndLabel() }, 'dnd.on',
          '<p class="rp-hint">手动打开会一直生效，直到你自己关掉；白天开也算。</p>')) +
      group('g-dnd-night', '02', '夜里那一档',
        card('每晚策略', { text: nightModeText() }, null,
          '<div class="rp-seg" data-sys-seg="dnd.mode">' + modes + '</div>' +
          '<p class="rp-hint">23:00–07:00 之间，TA 不会主动发消息、不会主动发动态。选「每晚问我」只在 23:00–01:00 问一次，答过 / 关掉都算问过，同一晚不再问；「到点自动开」早上 7 点自动解除。</p>' +
          '<div class="id-acts"><button class="id-btn" type="button" data-sys-act="dnd-ask">现在问一次</button></div>')) +
    '</div>';
    mount(root, function (act) {
      if (act === 'dnd-ask') showDndAsk();
    });
  }

  /* ---------------- 注册功能页 ---------------- */
  H.register('sound', { title: '音效设置', build: buildSound });
  H.register('ring', { title: '来电铃声', build: buildRing });
  H.register('keep', { title: '后台保活', build: buildKeep });
  H.register('notify', { title: '通知弹窗', build: buildNotify });
  H.register('voice', { title: 'MiniMax 语音', build: buildVoice });
  H.register('diag', { title: '信息诊断', build: buildDiag });
  H.register('night', { title: '夜间模式', build: buildNight });
  H.register('fullscreen', { title: '全屏模式', build: buildFullscreen });
  H.register('dnd', { title: '免打扰', build: buildDnd });

  /* 启动时恢复保活 / 免打扰 / 夜间 */
  if (S.keep.on) {
    if (!S.keep.at) { S.keep.at = Date.now(); save(); }
    setTimeout(function () { kaSync(); }, 1200);
  }
  applyNight();
  setTimeout(dndTick, 1500);

  window.YanioControl = {
    open: open,
    close: close,
    isOpen: function () { return openOn; },
    settings: function () { return S; },
    banner: showBanner
  };
})();
