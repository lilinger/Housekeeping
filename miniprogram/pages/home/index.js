// pages/home/index.js
const db = wx.cloud.database();

Page({
  data: {
    userInfo: null,
    bannerList: [],
    currentBanner: 0,
    realtimeInfo: {
      todayTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      myPoints: 0,
    },
    taskList: [],
    isRotating: false,
  },

  onLoad() {
    console.log("[Home] 首页加载");
    this.loadUserInfo();
    this.loadBanners();
    this.loadRealtimeData();
    this.loadTaskList();
  },

  onShow() {
    console.log("[Home] 首页显示");
  },

  // 加载用户信息
  loadUserInfo() {
    const app = getApp();
    if (app.globalData.userInfo) {
      console.log("[Home] 用户信息:", app.globalData.userInfo);
      this.setData({ userInfo: app.globalData.userInfo });
    } else {
      console.log("[Home] 用户尚未授权，等待中...");
      this._watchUserInfo();
    }
    console.log("[Home] openId:", app.globalData.openId);
  },

  // 监听用户信息更新
  _watchUserInfo() {
    const app = getApp();
    let count = 0;
    const checkInterval = setInterval(() => {
      count++;
      if (app.globalData.userInfo) {
        console.log("[Home] 用户信息已获取:", app.globalData.userInfo);
        this.setData({ userInfo: app.globalData.userInfo });
        clearInterval(checkInterval);
      }
      if (count > 20) {
        console.log("[Home] 等待用户信息超时");
        clearInterval(checkInterval);
      }
    }, 500);
  },

  // 从云数据库加载Banner
  async loadBanners() {
    console.log("[Home] 加载Banner数据...");
    try {
      const res = await db.collection('banners')
        .where({ enabled: true })
        .orderBy('order', 'asc')
        .limit(5)
        .get();
      console.log("[Home] Banner数据:", res.data);
      if (res.data.length > 0) {
        this.setData({ bannerList: res.data });
      } else {
        // 集合为空时使用默认数据并初始化
        this.initDefaultBanners();
      }
    } catch (e) {
      console.warn("[Home] 加载Banner失败:", e.message);
      this.initDefaultBanners();
    }
  },

  // 初始化默认Banner数据
  async initDefaultBanners() {
    console.log("[Home] 初始化默认Banner数据...");
    const defaultBanners = [
      { title: '今日任务完成可获双倍积分', type: '活动', order: 1, enabled: true },
      { title: '本周家务之星评选开始啦', type: '公告', order: 2, enabled: true },
      { title: '新增厨房深度清洁任务', type: '上新', order: 3, enabled: true },
    ];
    try {
      for (const banner of defaultBanners) {
        await db.collection('banners').add({ data: banner });
      }
      this.setData({ bannerList: defaultBanners });
      console.log("[Home] 默认Banner已写入数据库");
    } catch (e) {
      console.warn("[Home] 初始化Banner失败:", e.message);
      this.setData({ bannerList: defaultBanners });
    }
  },

  // 从云数据库加载实时信息
  async loadRealtimeData() {
    console.log("[Home] 加载实时数据...");
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 查询今日任务总数
      const todayTasksRes = await db.collection('tasks')
        .where({
          createdAt: db.command.gte(today)
        })
        .count();

      // 查询已完成任务数
      const completedRes = await db.collection('tasks')
        .where({ status: '已完成' })
        .count();

      // 查询待领取任务数
      const pendingRes = await db.collection('tasks')
        .where({ status: '待领取' })
        .count();

      // 查询当前用户积分
      const app = getApp();
      let myPoints = 0;
      if (app.globalData.openId) {
        try {
          const userRes = await db.collection('users')
            .where({ _openid: app.globalData.openId })
            .limit(1)
            .get();
          if (userRes.data.length > 0) {
            myPoints = userRes.data[0].points || 0;
          }
        } catch (e) {
          console.warn("[Home] 查询用户积分失败:", e.message);
        }
      }

      const realtimeInfo = {
        todayTasks: todayTasksRes.total,
        completedTasks: completedRes.total,
        pendingTasks: pendingRes.total,
        myPoints: myPoints,
      };
      console.log("[Home] 实时数据:", realtimeInfo);
      this.setData({ realtimeInfo });

    } catch (e) {
      console.warn("[Home] 加载实时数据失败（集合可能不存在）:", e.message);
      // 初始化默认任务数据
      this.initDefaultTasks();
    }
  },

  // 从云数据库加载任务列表
  async loadTaskList() {
    console.log("[Home] 加载任务列表...");
    try {
      const res = await db.collection('tasks')
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get();
      console.log("[Home] 任务列表:", res.data);
      if (res.data.length > 0) {
        this.setData({ taskList: res.data });
      } else {
        // 集合为空，初始化默认数据
        this.initDefaultTasks();
      }
    } catch (e) {
      console.warn("[Home] 加载任务列表失败:", e.message);
      this.initDefaultTasks();
    }
  },

  // 初始化默认任务数据
  async initDefaultTasks() {
    console.log("[Home] 初始化默认任务数据...");
    const defaultTasks = [
      { name: '客厅打扫', assignee: '妈妈', points: 10, status: '进行中', priority: '高', createdAt: db.serverDate() },
      { name: '厨房清洁', assignee: '爸爸', points: 15, status: '待领取', priority: '中', createdAt: db.serverDate() },
      { name: '卧室整理', assignee: '小明', points: 8, status: '已完成', priority: '低', createdAt: db.serverDate() },
      { name: '卫生间消毒', assignee: '未分配', points: 20, status: '待领取', priority: '高', createdAt: db.serverDate() },
      { name: '阳台收拾', assignee: '小红', points: 12, status: '进行中', priority: '中', createdAt: db.serverDate() },
    ];
    try {
      for (const task of defaultTasks) {
        await db.collection('tasks').add({ data: task });
      }
      this.setData({ taskList: defaultTasks });
      // 刷新实时数据
      this.loadRealtimeData();
      console.log("[Home] 默认任务已写入数据库");
    } catch (e) {
      console.warn("[Home] 初始化任务失败:", e.message);
      this.setData({ taskList: defaultTasks });
    }
  },

  // 轮播图变化
  onBannerChange(e) {
    this.setData({ currentBanner: e.detail.current });
  },

  // 抽取任务按钮
  async onDrawTask() {
    console.log("[Home] 点击抽取任务按钮");
    this.setData({ isRotating: true });
    wx.showLoading({ title: '抽取中...' });

    try {
      // 从云数据库查询待领取任务
      const res = await db.collection('tasks')
        .where({ status: '待领取' })
        .get();

      this.setData({ isRotating: false });
      wx.hideLoading();

      if (res.data.length > 0) {
        const randomTask = res.data[Math.floor(Math.random() * res.data.length)];
        console.log("[Home] 抽取到任务:", randomTask);
        wx.showModal({
          title: '抽取任务',
          content: `恭喜抽到：${randomTask.name}（${randomTask.points}积分）`,
          confirmText: '接受任务',
          cancelText: '放弃',
          confirmColor: '#4caf50',
          success: async (modalRes) => {
            if (modalRes.confirm) {
              console.log("[Home] 用户接受任务:", randomTask.name);
              try {
                // 更新任务状态为进行中
                const app = getApp();
                await db.collection('tasks').doc(randomTask._id).update({
                  data: {
                    status: '进行中',
                    assignee: app.globalData.userInfo?.nickName || '我',
                  }
                });
                console.log("[Home] 任务状态已更新");
                wx.showToast({ title: '任务已接受', icon: 'success' });
                // 刷新列表
                this.loadTaskList();
                this.loadRealtimeData();
              } catch (e) {
                console.error("[Home] 更新任务状态失败:", e);
                wx.showToast({ title: '操作失败', icon: 'none' });
              }
            } else {
              console.log("[Home] 用户放弃任务:", randomTask.name);
            }
          }
        });
      } else {
        wx.showToast({ title: '暂无可领取的任务', icon: 'none' });
      }
    } catch (e) {
      this.setData({ isRotating: false });
      wx.hideLoading();
      console.error("[Home] 抽取任务失败:", e);
      wx.showToast({ title: '抽取失败', icon: 'none' });
    }
  },

  // 点击任务卡片
  onTaskTap(e) {
    const task = e.currentTarget.dataset.task;
    console.log("[Home] 点击任务:", task);
    wx.showModal({
      title: task.name,
      content: `执行人：${task.assignee}\n积分：${task.points}\n优先级：${task.priority}\n状态：${task.status}`,
      showCancel: false,
      confirmColor: '#4caf50',
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log("[Home] 下拉刷新");
    this.loadBanners();
    this.loadRealtimeData();
    this.loadTaskList();
    wx.stopPullDownRefresh();
  },
});
