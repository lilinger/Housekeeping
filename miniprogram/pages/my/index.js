// pages/my/index.js
const db = wx.cloud.database();

Page({
  data: {
    userInfo: null,
    openId: '',
    userStats: {
      points: 0,
      totalTasks: 0,
      completedTasks: 0,
      rank: 0,
    },
    myTasks: [],
    menuList: [
      { icon: '📋', title: '我的任务', desc: '查看已领取和完成的任务', key: 'myTasks' },
      { icon: '🏆', title: '积分商城', desc: '用积分兑换奖励', key: 'shop' },
      { icon: '📊', title: '家庭排行', desc: '查看家庭成员排名', key: 'rank' },
      { icon: '⚙️', title: '设置', desc: '通知、隐私等设置', key: 'settings' },
    ],
    editModalVisible: false,
    editNickName: '',
  },

  onLoad() {
    console.log("[My] 我的页面加载");
  },

  onShow() {
    this.loadUserInfo();
    this.loadUserStats();
    this.loadMyTasks();
  },

  // 加载用户信息
  loadUserInfo() {
    const app = getApp();
    if (app.globalData.userInfo) {
      console.log("[My] 用户信息:", app.globalData.userInfo);
      this.setData({ userInfo: app.globalData.userInfo });
    } else {
      this._watchUserInfo();
    }
    this.setData({ openId: app.globalData.openId });
    console.log("[My] openId:", app.globalData.openId);
  },

  _watchUserInfo() {
    const app = getApp();
    let count = 0;
    const checkInterval = setInterval(() => {
      count++;
      if (app.globalData.userInfo) {
        this.setData({ userInfo: app.globalData.userInfo });
        clearInterval(checkInterval);
      }
      if (count > 20) clearInterval(checkInterval);
    }, 500);
  },

  // 从云数据库加载用户统计
  async loadUserStats() {
    console.log("[My] 加载用户统计...");
    const app = getApp();
    if (!app.globalData.openId) {
      console.log("[My] openId未获取，延迟加载");
      setTimeout(() => this.loadUserStats(), 1000);
      return;
    }

    try {
      // 查询用户积分
      const userRes = await db.collection('users')
        .where({ _openid: app.globalData.openId })
        .limit(1)
        .get();

      let points = 0;
      if (userRes.data.length > 0) {
        points = userRes.data[0].points || 0;
      }

      // 查询我的任务统计
      const totalRes = await db.collection('tasks')
        .where({ assignee: app.globalData.userInfo?.nickName || '我' })
        .count();

      const completedRes = await db.collection('tasks')
        .where({
          assignee: app.globalData.userInfo?.nickName || '我',
          status: '已完成',
        })
        .count();

      // 查询排名（按积分排名）
      const allUsersRes = await db.collection('users')
        .orderBy('points', 'desc')
        .limit(20)
        .get();

      let rank = 0;
      if (allUsersRes.data.length > 0) {
        const idx = allUsersRes.data.findIndex(u => u._openid === app.globalData.openId);
        rank = idx >= 0 ? idx + 1 : allUsersRes.data.length + 1;
      }

      const userStats = {
        points,
        totalTasks: totalRes.total,
        completedTasks: completedRes.total,
        rank,
      };
      console.log("[My] 用户统计:", userStats);
      this.setData({ userStats });
    } catch (e) {
      console.warn("[My] 加载统计失败:", e.message);
    }
  },

  // 从云数据库加载我的任务
  async loadMyTasks() {
    console.log("[My] 加载我的任务...");
    const app = getApp();
    try {
      const res = await db.collection('tasks')
        .where({
          assignee: app.globalData.userInfo?.nickName || '我',
          status: db.command.in(['进行中', '待领取']),
        })
        .orderBy('createdAt', 'desc')
        .limit(10)
        .get();
      console.log("[My] 我的任务:", res.data);
      this.setData({ myTasks: res.data });
    } catch (e) {
      console.warn("[My] 加载任务失败:", e.message);
    }
  },

  // 点击头像登录/编辑资料
  onAvatarTap() {
    const app = getApp();
    if (!app.globalData.userInfo || !app.globalData.userInfo.nickName || app.globalData.userInfo.nickName === '新用户') {
      this.showEditModal();
    } else {
      this.showEditModal();
    }
  },

  // 显示编辑弹窗
  showEditModal() {
    const app = getApp();
    this.setData({
      editModalVisible: true,
      editNickName: app.globalData.userInfo?.nickName || '',
    });
  },

  // 隐藏编辑弹窗
  hideEditModal() {
    this.setData({ editModalVisible: false });
  },

  // 输入昵称
  onNickNameInput(e) {
    this.setData({ editNickName: e.detail.value });
  },

  // 保存昵称
  async onSaveNickName() {
    const nickName = this.data.editNickName.trim();
    if (!nickName) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }

    console.log("[My] 保存昵称:", nickName);
    try {
      wx.showLoading({ title: '保存中...' });
      const app = getApp();
      const db = wx.cloud.database();

      // 查找当前用户记录
      const userRes = await db.collection('users')
        .where({ _openid: app.globalData.openId })
        .limit(1)
        .get();

      if (userRes.data.length > 0) {
        await db.collection('users').doc(userRes.data[0]._id).update({
          data: { nickName }
        });
      }

      app.globalData.userInfo = {
        ...app.globalData.userInfo,
        nickName,
      };
      this.setData({
        userInfo: app.globalData.userInfo,
        editModalVisible: false,
      });
      wx.hideLoading();
      wx.showToast({ title: '保存成功', icon: 'success' });
      console.log("[My] 昵称已更新:", nickName);
      // 刷新统计数据
      this.loadUserStats();
      this.loadMyTasks();
    } catch (e) {
      wx.hideLoading();
      console.error("[My] 保存昵称失败:", e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  // 完成任务
  onCompleteTask(e) {
    const task = e.currentTarget.dataset.task;
    console.log("[My] 完成任务:", task);

    wx.showModal({
      title: '完成任务',
      content: `确认完成「${task.name}」？\n将获得 ${task.points} 积分`,
      confirmText: '确认完成',
      confirmColor: '#4caf50',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '提交中...' });
            // 更新任务状态
            await db.collection('tasks').doc(task._id).update({
              data: { status: '已完成' }
            });
            // 更新用户积分
            const app = getApp();
            const userRes = await db.collection('users')
              .where({ _openid: app.globalData.openId })
              .limit(1).get();
            if (userRes.data.length > 0) {
              const currentPoints = userRes.data[0].points || 0;
              await db.collection('users').doc(userRes.data[0]._id).update({
                data: { points: currentPoints + task.points }
              });
            }
            wx.hideLoading();
            wx.showToast({ title: '任务完成！', icon: 'success' });
            console.log("[My] 任务已完成:", task.name);
            this.loadUserStats();
            this.loadMyTasks();
          } catch (e) {
            wx.hideLoading();
            console.error("[My] 完成任务失败:", e);
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 菜单点击
  onMenuTap(e) {
    const key = e.currentTarget.dataset.key;
    console.log("[My] 点击菜单:", key);

    switch (key) {
      case 'myTasks':
        // 跳转到任务池（我的任务筛选）
        wx.switchTab({ url: '/pages/message/index' });
        break;
      case 'shop':
        wx.showToast({ title: '积分商城开发中', icon: 'none' });
        break;
      case 'rank':
        this.showRankModal();
        break;
      case 'settings':
        wx.showToast({ title: '设置功能开发中', icon: 'none' });
        break;
    }
  },

  // 显示排名弹窗
  async showRankModal() {
    console.log("[My] 查看排名");
    try {
      const res = await db.collection('users')
        .orderBy('points', 'desc')
        .limit(10)
        .get();

      if (res.data.length === 0) {
        wx.showToast({ title: '暂无排名数据', icon: 'none' });
        return;
      }

      const rankList = res.data.map((u, i) => `${i + 1}. ${u.nickName || '匿名'} - ${u.points || 0}积分`).join('\n');
      wx.showModal({
        title: '家庭排行榜',
        content: rankList,
        showCancel: false,
        confirmColor: '#4caf50',
      });
    } catch (e) {
      console.warn("[My] 查询排名失败:", e.message);
      wx.showToast({ title: '查询失败', icon: 'none' });
    }
  },
});
