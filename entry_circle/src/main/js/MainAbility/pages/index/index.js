import app from '@system.app';
import router from '@system.router';
import { get } from '../../common/settings';
import { loadManifest } from '../../common/bank';

export default {
  data: {
    ver: 'v1.4.0',
    bankDesc: '2400 题 · 基础 / 进阶 / 竞赛',
    rounds: 3
  },

  onInit() {
    this.load();
  },

  onShow() {
    this.load();
  },

  onHide() {},

  onDestroy() {},

  load() {
    get().then((s) => {
      this.rounds = s.rounds;
    });
    // 统计题库规模，展示给用户
    loadManifest().then((manifest) => {
      let total = 0;
      const keys = Object.keys(manifest);
      for (let i = 0; i < keys.length; i++) {
        const shards = manifest[keys[i]] || [];
        for (let j = 0; j < shards.length; j++) {
          total += shards[j].n;
        }
      }
      if (total > 0) {
        this.bankDesc = total + ' 题 · 基础 / 进阶 / 竞赛';
      }
    });
  },

  /** 进入对战设置页 */
  goSetup() {
    router.push({ uri: 'pages/setup/index' });
  },

  /** 右滑退出应用（官方推荐的手表退出方式） */
  touchMove(e) {
    if (e.direction === 'right') {
      app.terminate();
    }
  }
};
