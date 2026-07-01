// pages/message/index.js
const db = wx.cloud.database();

Page({
  data: {
    categories: ['全部', '日常', '深度', '临时'],
    currentCategory: '全部',
    taskPool: [],
    filteredPool: [],
    loading: true,
  },

  onLoad() {
    console.log("[TaskPool] 任务池页面加载");
  },

  onShow() {
    this.loadTaskPool();
  },

  // 从云数据库加载任务池
  async loadTaskPool() {
    console.log("[TaskPool] 加载任务池数据...");
    this.setData({ loading: true });
    try {
      const res = await db.collection('tasks')
        .where({ status: db.command.in(['待领取', '进行中']) })
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();
      console.log("[TaskPool] 任务池数据:", res.data);
      this.setData({
        taskPool: res.data,
        filteredPool: this.filterByCategory(res.data, this.data.currentCategory),
        loading: false,
      });
    } catch (e) {
      console.warn("[TaskPool] 加载失败:", e.message);
      this.setData({ loading: false, taskPool: [], filteredPool: [] });
    }
  },

  // 按分类筛选
  filterByCategory(tasks, category) {
    if (category === '全部') return tasks;
    return tasks.filter(t => t.category === category);
  },

  // 切换分类
  onCategoryTap(e) {
    const category = e.currentTarget.dataset.category;
    console.log("[TaskPool] 切换分类:", category);
    this.setData({
      currentCategory: category,
      filteredPool: this.filterByCategory(this.data.taskPool, category),
    });
  },

  // 领取任务
  onClaimTask(e) {
    const task = e.currentTarget.dataset.task;
    console.log("[TaskPool] 领取任务:", task);

    if (task.status !== '待领取') {
      wx.showToast({ title: '该任务不可领取', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认领取',
      content: `是否领取「${task.name}」？\n积分：+${task.points}`,
      confirmText: '领取',
      confirmColor: '#4caf50',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '领取中...' });
            const app = getApp();
            await db.collection('tasks').doc(task._id).update({
              data: {
                status: '进行中',
                assignee: app.globalData.userInfo?.nickName || '我',
              }
            });
            wx.hideLoading();
            wx.showToast({ title: '领取成功', icon: 'success' });
            console.log("[TaskPool] 任务已领取:", task.name);
            this.loadTaskPool();
          } catch (e) {
            wx.hideLoading();
            console.error("[TaskPool] 领取失败:", e);
            wx.showToast({ title: '领取失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 查看任务详情
  onTaskDetail(e) {
    const task = e.currentTarget.dataset.task;
    console.log("[TaskPool] 查看任务详情:", task);
    wx.showModal({
      title: task.name,
      content: `分类：${task.category || '未分类'}\n优先级：${task.priority}\n积分：${task.points}\n状态：${task.status}\n执行人：${task.assignee || '无'}`,
      showCancel: false,
      confirmColor: '#4caf50',
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log("[TaskPool] 下拉刷新");
    this.loadTaskPool();
    wx.stopPullDownRefresh();
  },
});
