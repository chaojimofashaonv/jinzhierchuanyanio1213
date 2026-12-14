/* yanio · 可调参数
   改这里就能控制每日新增数量、稀有度、上限与彩蛋概率。 */
window.Y = window.Y || {};

Y.config = {
  version: 1,

  /* 各应用保存上限，防止长期使用后无限膨胀 */
  cap: {
    photos: 160,
    notes: 90,
    search: 140,
    webFavs: 40,
    sched: 90,
    music: 60,
    favs: 70,
    moments: 260,
    calls: 80,
    files: 80,
    whispers: 40,
    notifications: 8,
    chats: 6
  },

  /* 每日刷新数量 [最少, 最多]，0 表示这天可能完全不更新 */
  refresh: {
    photos: [0, 3],
    search: [0, 5],
    notes: [0, 2],
    favs: [0, 2],
    moments: [2, 6],
    music: [0, 1],
    calls: [0, 1],
    files: [0, 1],
    shopBrowsed: [0, 2]
  },

  /* 首次铺底数量 */
  seed: {
    photos: 14,
    search: 9,
    notes: 7,
    favs: 5,
    sched: 8,
    music: 9,
    shop: 12,
    favsApp: 5,
    moments: 9,
    calls: 7,
    files: 8,
    whispers: 6
  },

  /* 稀有度权重 */
  rarity: {
    common: 78,
    rare: 17,
    hidden: 5
  },

  /* 每日生活线（跨应用关联）出现概率 */
  threadChance: 0.25,

  /* 每日首次打开某应用时，发现额外内容的概率 */
  discoverChance: 0.05,

  /* 偷看彩蛋 */
  peek: {
    enabled: true,
    baseChance: 0.16,      // 每次解锁被察觉的基础概率
    perCatch: 0.07,        // 当天每被抓到一次再加
    perPeek: 0.008,        // 累计偷看次数加成
    maxChance: 0.55,
    requirePeeks: 2        // 至少解锁几次后才可能被察觉
  },

  /* 每天最多把多早以前的聊天算进手机 */
  chatLookbackDays: 30,

  /* 手机相册的默认分类 */
  albums: ['日常', '风景', '食物', '有趣的东西', '人物', '截图', '收藏', '隐藏'],

  /* 手机壁纸预设 */
  walls: [
    { id: 1, name: '纸白' },
    { id: 2, name: '暖砂' },
    { id: 3, name: '雾青' },
    { id: 4, name: '米杏' }
  ],

  /* 未读红点出现时，消息角标对应应用 */
  dotApps: ['chat']
};
