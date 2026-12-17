/* yanio · 动态设置（桌面【设置】↔ 动态页共用）
   口径取自言字卡 v34.2.6 的 defaults.momentsSettings（【朋友圈设置】）：
   TA 发圈节奏、我发动态后的点赞/评论概率与间隔、字卡后带 emoji/颜文字的概率。
   言字卡「来评论」出厂是 0（关闭）；yanio 默认开在 70，让 TA 会回你的动态，可在设置里改回 0。
   只存参数，具体怎么发/怎么等由 src/home/social.js 执行。 */
window.Y = window.Y || {};
(function () {
  "use strict";

  const KEY = 'yanio.x.social.cfg.v1';

  const DEFAULTS = {
    postEnabled: true,
    publishProbability: 35,
    dailyMaxMoments: 2,
    minPublishIntervalMin: 90,
    maxPublishIntervalMin: 480,
    publishCooldownMin: 60,

    /* 联系人自己发的动态：有概率在过一阵后从「用户这边」隐藏 / 删除；
       联系人手机里仍然看得到（软隐藏，不丢内容） */
    hideProbability: 30,
    hideAfterMin: 10,
    hideAfterMax: 240,

    useKaomojiProb: 20,
    useEmojiProb: 20,

    /* 联系人正常发圈 / 截图配文的文字来源：
       依次按概率抽「发动态字卡」(moments.*) → 「聊天字卡」(reply.* + import.主字卡)；
       都没命中的部分，正常发圈用动态默认字卡兜底，截图配文用「动态 · 截图配文」
       （系统预设 + 自行添加，见字卡库 → 查手机 → 动态 → 截图配文）兜底。 */
    postMomentCardProb: 30,
    postChatCardProb: 70,
    postImageProb: 35,
    postImageMax: 3,
    shotMomentCardProb: 20,
    shotChatCardProb: 30,
    shotImageProb: 30,
    shotImageMax: 2,
    shotShotsMax: 2,

    likeProbability: 70,
    likeMinSec: 2,
    likeMaxSec: 120,

    /* 言字卡出厂 0；这里默认 70＝开箱就有 TA 回你的动态 */
    taCommentOnMyPostProbability: 70,
    commentMinSec: 1,
    commentMaxSec: 60,

    /* 我评论 / 回复后，TA 再回我一句（动态评论可来回聊） */
    taReplyToMyCommentProbability: 70,
    replyMinSec: 20,
    replyMaxSec: 240,

    /* TA 发完动态后，用自己的账号追加一条评论（不是偷拿手机） */
    selfCommentProbability: 55,
    selfCommentMinSec: 10,
    selfCommentMaxSec: 60,

    useKaomojiInComment: 15,
    useEmojiInComment: 15,

    /* 我的账号：私密账号默认只让联系人看；也可单独设默认可见范围 */
    privateAccount: false,
    defaultVisibility: 'all',

    /* TA 截图：你在聊天 / 短信 / 私信里说的话，按概率被 TA 截图发到动态 */
    shotEnabled: true,
    shotChatProb: 10,
    shotSmsProb: 8,
    shotDmProb: 8,
    shotCooldownMin: 45,
    shotDailyMax: 3,
    shotMinSec: 5,
    shotMaxSec: 60,

    /* 截图除了发动态，还可以再存一份进 TA 手机的「截图」相册 */
    shotAlbumEnabled: true,
    shotAlbumProb: 60
  };

  const RANGE = {
    publishProbability: [0, 100],
    dailyMaxMoments: [0, 99],
    minPublishIntervalMin: [1, 1440],
    maxPublishIntervalMin: [1, 1440],
    publishCooldownMin: [0, 1440],
    hideProbability: [0, 100],
    hideAfterMin: [1, 1440],
    hideAfterMax: [1, 1440],
    useKaomojiProb: [0, 100],
    useEmojiProb: [0, 100],
    postMomentCardProb: [0, 100],
    postChatCardProb: [0, 100],
    postImageProb: [0, 100],
    postImageMax: [1, 9],
    shotMomentCardProb: [0, 100],
    shotChatCardProb: [0, 100],
    shotImageProb: [0, 100],
    shotImageMax: [1, 9],
    shotShotsMax: [1, 6],
    likeProbability: [0, 100],
    likeMinSec: [1, 3600],
    likeMaxSec: [1, 3600],
    taCommentOnMyPostProbability: [0, 100],
    commentMinSec: [1, 3600],
    commentMaxSec: [1, 3600],
    taReplyToMyCommentProbability: [0, 100],
    replyMinSec: [1, 3600],
    replyMaxSec: [1, 3600],
    selfCommentProbability: [0, 100],
    selfCommentMinSec: [1, 3600],
    selfCommentMaxSec: [1, 3600],
    useKaomojiInComment: [0, 100],
    useEmojiInComment: [0, 100],
    shotChatProb: [0, 100],
    shotSmsProb: [0, 100],
    shotDmProb: [0, 100],
    shotCooldownMin: [0, 1440],
    shotDailyMax: [0, 99],
    shotMinSec: [1, 3600],
    shotMaxSec: [1, 3600],
    shotAlbumProb: [0, 100]
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function num(v, def, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) v = def;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  function normalize(raw) {
    const o = (raw && typeof raw === 'object') ? raw : {};
    const out = clone(DEFAULTS);
    out.postEnabled = o.postEnabled == null ? DEFAULTS.postEnabled : !!o.postEnabled;
    out.privateAccount = o.privateAccount == null ? DEFAULTS.privateAccount : !!o.privateAccount;
    out.shotEnabled = o.shotEnabled == null ? DEFAULTS.shotEnabled : !!o.shotEnabled;
    out.shotAlbumEnabled = o.shotAlbumEnabled == null ? DEFAULTS.shotAlbumEnabled : !!o.shotAlbumEnabled;
    out.defaultVisibility = o.defaultVisibility === 'contacts' ? 'contacts' : 'all';
    Object.keys(RANGE).forEach(function (k) {
      const r = RANGE[k];
      out[k] = num(o[k], DEFAULTS[k], r[0], r[1]);
    });
    if (out.shotMaxSec < out.shotMinSec) out.shotMaxSec = out.shotMinSec;
    if (out.maxPublishIntervalMin < out.minPublishIntervalMin) {
      out.maxPublishIntervalMin = out.minPublishIntervalMin;
    }
    if (out.hideAfterMax < out.hideAfterMin) out.hideAfterMax = out.hideAfterMin;
    if (out.likeMaxSec < out.likeMinSec) out.likeMaxSec = out.likeMinSec;
    if (out.commentMaxSec < out.commentMinSec) out.commentMaxSec = out.commentMinSec;
    if (out.replyMaxSec < out.replyMinSec) out.replyMaxSec = out.replyMinSec;
    if (out.selfCommentMaxSec < out.selfCommentMinSec) out.selfCommentMaxSec = out.selfCommentMinSec;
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
    try {
      if (window.Y && Y.store && Y.store.saveRaw) { if (!Y.store.saveRaw(KEY, out)) return out; }
      else localStorage.setItem(KEY, JSON.stringify(out));
    } catch (e) { if (window.Y && Y.util && Y.util.saveFail) Y.util.saveFail(); }
    return out;
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return clone(DEFAULTS);
  }

  Y.momentsConfig = {
    KEY: KEY,
    DEFAULTS: clone(DEFAULTS),
    RANGE: clone(RANGE),
    load: load,
    save: save,
    reset: reset,
    normalize: normalize
  };
})();
