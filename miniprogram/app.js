// app.js
App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
      return;
    }

    this.globalData = {
      env: "cloud1-d2grgztka27853de5",
      userInfo: null,
      openId: '',
    };

    wx.cloud.init({
      env: this.globalData.env,
      traceUser: true,
    });
    console.log("[App] 云开发初始化完成，env:", this.globalData.env);

    // 登录获取用户openId
    this.login();
  },

  // 登录获取openId（不依赖已部署的云函数）
  login() {
    console.log("[App] 开始登录流程...");
    const db = wx.cloud.database();

    // 通过查询用户集合来触发获取openId（云数据库安全规则会自动注入openid）
    // 先尝试调用云函数，如果失败则回退到直接使用数据库
    wx.cloud.callFunction({
      name: 'quickstartFunctions',
      data: { type: 'getOpenId' },
    }).then(resp => {
      console.log("[App] 云函数获取openId成功:", resp.result);
      this.globalData.openId = resp.result.openid;
      this.loadOrCreateUser(resp.result.openid);
    }).catch(err => {
      console.warn("[App] 云函数不可用，使用数据库回退方案:", err.message);
      // 回退方案：通过云数据库的_getSecureValuet隐式获取openid
      // 使用 wx.cloud.database 查询时，安全规则会自动使用openid
      // 我们在用户集合中查找当前用户
      this.getUserByDb();
    });
  },

  // 通过数据库回退获取用户
  async getUserByDb() {
    try {
      const db = wx.cloud.database();
      // 查询当前用户（云数据库权限会自动按openid过滤）
      const res = await db.collection('users').limit(1).get();
      if (res.data && res.data.length > 0) {
        const user = res.data[0];
        this.globalData.openId = user._openid;
        this.globalData.userInfo = {
          nickName: user.nickName || '未设置',
          avatarUrl: user.avatarUrl || '',
        };
        console.log("[App] 数据库回退获取用户成功，openId:", user._openid);
      } else {
        console.log("[App] 数据库中暂无用户记录");
        // 尝试创建默认用户
        this.createDefaultUser();
      }
    } catch (e) {
      console.warn("[App] 数据库查询用户失败（集合可能不存在）:", e.message);
      // 集合不存在时创建集合并添加默认用户
      this.createDefaultUser();
    }
  },

  // 创建默认用户
  async createDefaultUser() {
    try {
      const db = wx.cloud.database();
      const res = await db.collection('users').add({
        data: {
          nickName: '新用户',
          avatarUrl: '',
          points: 0,
          createdAt: db.serverDate(),
        }
      });
      console.log("[App] 创建默认用户成功，_id:", res._id);
      // 重新查询获取完整用户信息（包含_openid）
      const queryRes = await db.collection('users').doc(res._id).get();
      this.globalData.openId = queryRes.data._openid;
      this.globalData.userInfo = {
        nickName: '新用户',
        avatarUrl: '',
      };
      console.log("[App] 新用户openId:", queryRes.data._openid);
    } catch (e) {
      console.error("[App] 创建用户失败:", e);
    }
  },

  // 通过云函数获取到openId后加载/创建用户
  async loadOrCreateUser(openId) {
    console.log("[App] 加载用户信息，openId:", openId);
    try {
      const db = wx.cloud.database();
      const res = await db.collection('users').where({ _openid: openId }).limit(1).get();
      if (res.data && res.data.length > 0) {
        const user = res.data[0];
        this.globalData.userInfo = {
          nickName: user.nickName || '未设置',
          avatarUrl: user.avatarUrl || '',
        };
        console.log("[App] 用户信息已加载:", this.globalData.userInfo);
      } else {
        // 新用户，创建记录
        await db.collection('users').add({
          data: {
            nickName: '新用户',
            avatarUrl: '',
            points: 0,
            createdAt: db.serverDate(),
          }
        });
        this.globalData.userInfo = { nickName: '新用户', avatarUrl: '' };
        console.log("[App] 新用户已创建");
      }
    } catch (e) {
      console.warn("[App] 加载用户失败（集合可能不存在）:", e.message);
    }
  },

  globalData: {
    env: "cloud1-d2grgztka27853de5",
    userInfo: null,
    openId: '',
  },
});
