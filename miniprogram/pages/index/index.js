// pages/index/index.js
Page({
  data: {
    weekData: [
      { day: '周一', value: 5 },
      { day: '周二', value: 3 },
      { day: '周三', value: 8 },
      { day: '周四', value: 6 },
      { day: '周五', value: 4 },
      { day: '周六', value: 10 },
      { day: '周日', value: 7 },
    ],
    stats: {
      totalTasks: 43,
      completedTasks: 32,
      totalPoints: 520,
      rank: 2,
    },
  },

  onLoad() {
    console.log("[Stats] 统计页面加载");
    console.log("[Stats] 统计数据:", this.data.stats);
  },
});
