import app from '@system.app';
import router from '@system.router';
import { hasPrevious } from '../../common/nav';
import { get, save } from '../../common/settings';
import { vibrate } from '../../common/util';

/** 选手名候选：点击循环切换，避免引入输入法（手表上输入不便） */
const NAME_POOL = ['玩家一', '玩家二', '小明', '小红', '甲', '乙', '地理组', '挑战者'];

export default {
  data: {
    rounds: 3,
    p1: '玩家一',
    p2: '玩家二',
    nameIdx1: 0,
    nameIdx2: 1
  },

  onInit() {
    get().then((s) => {
      this.rounds = s.rounds;
      this.p1 = s.players[0];
      this.p2 = s.players[1];
      // 还原名字索引
      this.nameIdx1 = Math.max(0, NAME_POOL.indexOf(this.p1));
      this.nameIdx2 = Math.max(0, NAME_POOL.indexOf(this.p2));
    });
  },

  onShow() {},

  onHide() {},

  onDestroy() {},

  incRounds() {
    if (this.rounds < 5) {
      this.rounds = this.rounds + 1;
      vibrate('soft');
    }
  },

  decRounds() {
    if (this.rounds > 1) {
      this.rounds = this.rounds - 1;
      vibrate('soft');
    }
  },

  toggleName1() {
    this.nameIdx1 = (this.nameIdx1 + 1) % NAME_POOL.length;
    this.p1 = NAME_POOL[this.nameIdx1];
    vibrate('soft');
  },

  toggleName2() {
    this.nameIdx2 = (this.nameIdx2 + 1) % NAME_POOL.length;
    this.p2 = NAME_POOL[this.nameIdx2];
    vibrate('soft');
  },

  /** 保存设置并进入答题页 */
  startGame() {
    save({
      rounds: this.rounds,
      players: [this.p1, this.p2]
    }).then(() => {
      router.push({ uri: 'pages/play/index' });
    });
  },

  goBack() {
    router.back();
  },

  /** 右滑：先返回上一页；在首页才退出应用 */
  touchMove(e) {
    if (e.direction === 'right') {
      // 右滑：有上一页则返回；已在栈底（首页）则退出应用
      if (hasPrevious()) {
        router.back();
      } else {
        router.replace({ uri: 'pages/index/index' });
        app.terminate();
      }
    }
  }
};
