/* yanio · 心率
   聊天里联系人消息旁的小心跳，和 TA 手机「健康」应用共用同一套区间与状态文案。
   恒定区间 / 权重 / 文案，别在两处各写一份，不然同一条消息两边数字会打架。 */
(function () {
  const Y = window.Y;
  const U = Y.util || {};
  const H = {};

  H.ranges = [
    [60, 75, .15, '平静、放松'],
    [76, 90, .25, '日常陪伴、轻微心动'],
    [91, 105, .25, '害羞、紧张、心动'],
    [106, 120, .20, '明显激动、亲密互动'],
    [121, 135, .09, '强烈心动、情绪兴奋'],
    [136, 150, .05, '非常激动、强烈情绪波动'],
    [151, 160, .01, '短暂的高峰状态']
  ];

  /* 按 bpm 找状态文案（健康页事件峰值也走这一份） */
  H.statusOf = function (bpm) {
    const n = Math.max(40, Math.min(180, Math.round(Number(bpm) || 68)));
    for (let i = 0; i < H.ranges.length; i++) {
      if (n <= H.ranges[i][1]) return H.ranges[i][3];
    }
    return H.ranges[H.ranges.length - 1][3];
  };

  /* 聊天消息旁的心跳：按区间权重随机抽一个；rnd 可注入稳定随机源 */
  H.draw = function (rnd) {
    const rf = typeof rnd === 'function' ? rnd : Math.random;
    let r = rf();
    for (let i = 0; i < H.ranges.length; i++) {
      const row = H.ranges[i];
      if (r < row[2]) {
        const bpm = row[0] + Math.floor(rf() * (row[1] - row[0] + 1));
        return { bpm: bpm, status: row[3] };
      }
      r -= row[2];
    }
    return { bpm: 68, status: H.ranges[0][3] };
  };

  H.seed = function (str) {
    return U.hash ? U.hash(String(str)) : 1;
  };

  Y.heart = H;
})();
