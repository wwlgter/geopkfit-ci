import app from '@system.app';
import router from '@system.router';
import { hasPrevious } from '../../common/nav';
import { get } from '../../common/settings';
import { getResult } from '../../common/session';

export default {
  data: {
    verdict: '',
    verdictColor: '#FFFFFF',
    name0: '玩家一',
    name1: '玩家二',
    score0: '0',
    score1: '0',
    color0: '#FFFFFF',
    color1: '#FFFFFF',
    meta0: '',
    meta1: '',
    rate0: '',
    rate1: '',
    avg0: '',
    avg1: ''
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
    const result = getResult();
    get().then((s) => {
      const players = (result && result.players) || s.players || ['玩家一', '玩家二'];
      this.name0 = players[0];
      this.name1 = players[1];

      if (!result) {
        this.verdict = '本局结束';
        return;
      }

      const sc = result.scores || [0, 0];
      this.score0 = String(sc[0]);
      this.score1 = String(sc[1]);

      // 胜者配色
      if (result.tie) {
        this.verdict = '平局';
        this.verdictColor = '#F59E0B';
        this.color0 = '#FFFFFF';
        this.color1 = '#FFFFFF';
      } else if (result.winner === 0) {
        this.verdict = players[0] + ' 获胜';
        this.verdictColor = '#16A34A';
        this.color0 = '#16A34A';
        this.color1 = '#99FFFFFF';
      } else {
        this.verdict = players[1] + ' 获胜';
        this.verdictColor = '#16A34A';
        this.color0 = '#99FFFFFF';
        this.color1 = '#16A34A';
      }

      // 正确率与平均用时
      const st = result.stats || [];
      const m0 = this.metaOf(st[0]);
      const m1 = this.metaOf(st[1]);
      this.rate0 = m0.rate;
      this.avg0 = m0.avg;
      this.rate1 = m1.rate;
      this.avg1 = m1.avg;
    });
  },

  /** 正确率 + 平均用时 */
  metaOf(stat) {
    if (!stat || !stat.total) {
      return { rate: '无记录', avg: '' };
    }
    const rate = Math.round((stat.correct / stat.total) * 100);
    const sec = stat.avgMs ? (stat.avgMs / 1000).toFixed(1) : '0';
    return { rate: '正确率 ' + rate + '%', avg: '均用时 ' + sec + 's' };
  },

  /** 再来一局：回到设置页改轮数 */
  again() {
    router.replace({ uri: 'pages/setup/index' });
  },

  goHome() {
    router.replace({ uri: 'pages/index/index' });
  },

  /** 右滑返回首页 */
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
