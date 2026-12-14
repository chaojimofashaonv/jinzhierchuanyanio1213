/* yanio · 回复设置（桌面设置 ↔ 聊天页共用）
   参考序字卡的回复设置：节奏、继续、已读不回、拼句、拍一拍、整条媒体、
   颜文字、引用、撤回补发。只存参数，具体怎么回在聊天页里执行。 */
window.Y = window.Y || {};
(function () {
  "use strict";

  const KEY = 'yanio.reply.v1';
  const SYMS = ['，', '。', '！', '？', '……', '——', ' ', '\n'];

  const DEFAULTS = {
    pace: { min: 2, max: 10, bubbles: 3 },
    name: { on: true, mode: 'fast' },
    rn: { on: true, pct: 20, tipOn: true, tipPct: 35 },
    multi: { on: true, pct: 38, min: 2, max: 5, rand: true, syms: ['，', '。', '！', '？', '……', '——'] },
    poke: { on: true, pct: 10 },
    media: { on: true, sticker: 10, image: 5, voice: 5, emoji: 8 },
    kao: { on: true, pct: 5 },
    quote: { on: true, pct: 30, selfPct: 15 },
    recall: { on: true, pct: 25, refixPct: 35 }
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function num(v, def, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) v = def;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }
  function bool(v, def) { return v == null ? !!def : !!v; }

  function normalize(raw) {
    const d = DEFAULTS;
    const o = (raw && typeof raw === 'object') ? raw : {};
    const out = clone(d);
    const p = o.pace || {};
    out.pace.min = num(p.min, d.pace.min, 1, 600);
    out.pace.max = num(p.max, d.pace.max, out.pace.min, 600);
    out.pace.bubbles = num(p.bubbles, d.pace.bubbles, 1, 5);

    const n = o.name || {};
    out.name.on = bool(n.on, d.name.on);
    out.name.mode = n.mode === 'normal' ? 'normal' : 'fast';

    const rn = o.rn || {};
    out.rn.on = bool(rn.on, d.rn.on);
    out.rn.pct = num(rn.pct, d.rn.pct, 0, 100);
    out.rn.tipOn = bool(rn.tipOn, d.rn.tipOn);
    out.rn.tipPct = num(rn.tipPct, d.rn.tipPct, 0, 100);

    const mc = o.multi || {};
    out.multi.on = bool(mc.on, d.multi.on);
    out.multi.pct = num(mc.pct, d.multi.pct, 0, 100);
    out.multi.min = num(mc.min, d.multi.min, 2, 10);
    out.multi.max = num(mc.max, d.multi.max, out.multi.min, 10);
    out.multi.rand = bool(mc.rand, d.multi.rand);
    const syms = Array.isArray(mc.syms)
      ? mc.syms.filter((s) => SYMS.indexOf(s) >= 0)
      : d.multi.syms.slice();
    out.multi.syms = syms.length ? syms : [' '];

    const pk = o.poke || {};
    out.poke.on = bool(pk.on, d.poke.on);
    out.poke.pct = num(pk.pct, d.poke.pct, 0, 100);

    const md = o.media || {};
    out.media.on = bool(md.on, d.media.on);
    out.media.sticker = num(md.sticker, d.media.sticker, 0, 100);
    out.media.image = num(md.image, d.media.image, 0, 100);
    out.media.voice = num(md.voice, d.media.voice, 0, 100);
    out.media.emoji = num(md.emoji, d.media.emoji, 0, 100);

    const k = o.kao || {};
    out.kao.on = bool(k.on, d.kao.on);
    out.kao.pct = num(k.pct, d.kao.pct, 0, 100);

    const q = o.quote || {};
    out.quote.on = bool(q.on, d.quote.on);
    out.quote.pct = num(q.pct, d.quote.pct, 0, 100);
    out.quote.selfPct = num(q.selfPct, d.quote.selfPct, 0, 100);

    const rc = o.recall || {};
    out.recall.on = bool(rc.on, d.recall.on);
    out.recall.pct = num(rc.pct, d.recall.pct, 0, 100);
    out.recall.refixPct = num(rc.refixPct, d.recall.refixPct, 0, 100);

    return out;
  }

  function readRaw() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function load() { return normalize(readRaw()); }

  function save(next) {
    const out = normalize(next);
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}
    return out;
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return clone(DEFAULTS);
  }

  Y.reply = {
    KEY: KEY,
    SYMS: SYMS.slice(),
    DEFAULTS: clone(DEFAULTS),
    load: load,
    save: save,
    reset: reset,
    normalize: normalize
  };
})();
