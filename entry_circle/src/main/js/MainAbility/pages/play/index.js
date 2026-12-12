import app from '@system.app';
import router from '@system.router';
import { hasPrevious } from '../../common/nav';
import { Game } from '../../common/game';
import { get } from '../../common/settings';
import { vibrate } from '../../common/util';
import { setResult } from '../../common/session';

const LETTERS = ['A', 'B', 'C', 'D'];

export default {
  data: {
    // 阶段：select / countdown / play / feedback / roundEnd
    stage: 'select',
    turnLabel: '',
    scoreText: '0 : 0',
    timerText: '',
    timerColor: '#4DFFFFFF',
    progress: '0',

    // 选难度
    selectTitle: '',
    selectSub: '',
    countdown: '3',

    // 题目
    material: '',
    stem: '',
    figureSrc: '',
    hasMore: false,
    opt0: '', opt1: '', opt2: '', opt3: '',
    key0: 'A', key1: 'B', key2: 'C', key3: 'D',
    k0Color: '#2E6BE6', k1Color: '#2E6BE6', k2Color: '#2E6BE6', k3Color: '#2E6BE6',
    t0Color: '#FFFFFF', t1Color: '#FFFFFF', t2Color: '#FFFFFF', t3Color: '#FFFFFF',

    // 反馈
    fbTitle: '',
    fbColor: '#16A34A',
    fbAnswer: '',
    fbExplain: '',
    nextLabel: '继续',

    // 轮间
    round: 1,
    roundScoreText: '',
    roundHint: ''
  },

  onInit() {
    this.game = null;
    this.players = ['玩家一', '玩家二'];
    this.currentRecord = null;
    this.feedbackPlayer = 0;

    get().then((s) => {
      this.players = s.players || ['玩家一', '玩家二'];
      this.rounds = s.rounds || 3;
      this.startGame();
    });
  },

  onShow() {},

  onHide() {
    if (this.game) {
      this.game.quit();
    }
  },

  onDestroy() {
    if (this.game) {
      this.game.quit();
    }
  },

  /** 启动一局对战 */
  startGame() {
    const self = this;
    const cb = {
      onSelectStart: function (info) {
        self.stage = 'select';
        self.round = info.round;
        self.selectTitle = '第 ' + info.round + ' 轮 · 选难度';
        self.selectSub = '两位选手各选一档难度';
        self.scoreText = self.scores[0] + ' : ' + self.scores[1];
      },
      onSelect: function (info) {
        self.scoreText = self.scores[0] + ' : ' + self.scores[1];
        if (!info.bothSelected) {
          self.selectSub = '等待 ' + self.players[1 - info.player] + ' 选择难度';
        }
      },
      onCountdown: function (info) {
        self.stage = 'countdown';
        self.countdown = String(info.seconds);
        self.selectSub = '';
        self.startCountdown(info.seconds);
      },
      onTurnQuestion: function (info) {
        self.stage = 'play';
        self.renderQuestion(info);
      },
      onTick: function (info) {
        self.timerText = String(info.timeLeft);
        // 剩余 5 秒内变红提醒
        self.timerColor = info.timeLeft <= 5 ? '#EF4444' : '#99FFFFFF';
      },
      onAnswer: function (info) {
        vibrate(info.correct ? 'normal' : 'soft');
      },
      onTimeout: function (info) {
        vibrate('strong');
      },
      onReveal: function (info) {
        self.stage = 'feedback';
        self.feedbackPlayer = info.player;
        self.renderFeedback(info);
      },
      onTurnSwitch: function (info) {
        self.stage = 'play';
        self.turnLabel = '轮到 ' + self.players[info.player];
      },
      onLaneDone: function (info) {
        // 单方答完，等对方
      },
      onRoundEnd: function (info) {
        self.stage = 'roundEnd';
        self.round = info.round;
        self.roundScoreText = self.players[0] + ' ' + info.roundScores[0] + '  :  ' +
          info.roundScores[1] + ' ' + self.players[1];
        self.roundHint = info.winner < 0 ? '本轮平局' :
          (self.players[info.winner] + ' 拿下本轮（总分 ' + info.scores[0] + ' : ' + info.scores[1] + '）');
        vibrate('normal');
      },
      onFinish: function (info) {
        self.gameResult = info;
        setResult({
          scores: info.scores,
          stats: info.stats,
          winner: info.winner,
          tie: info.tie,
          rounds: info.rounds,
          totalRounds: info.totalRounds,
          players: self.players
        });
        router.replace({ uri: 'pages/result/index' });
      }
    };

    this.game = new Game(cb);
    this.game.start(this.rounds);
  },

  /** 3 秒倒计时 */
  startCountdown(seconds) {
    const self = this;
    let n = seconds;
    this.countdown = String(n);
    this.cdTimer = setInterval(function () {
      n--;
      self.countdown = String(n > 0 ? n : '');
      if (n <= 0) {
        clearInterval(self.cdTimer);
        self.cdTimer = null;
        self.game.beginRound();
      }
    }, 1000);
  },

  /** 渲染题目 */
  renderQuestion(info) {
    const rec = info.record;
    this.currentRecord = rec;
    const q = rec.question;

    this.turnLabel = '轮到 ' + this.players[info.player];
    this.scoreText = info.scores[0] + ' : ' + info.scores[1];
    this.timerText = String(rec.timeLimit);
    this.timerColor = '#99FFFFFF';
    this.progress = String(Math.round((rec.index / rec.total) * 100));

    // 材料是解题情境，不能截断（截断会导致题目无法作答）。
    // 整个题干区在可滚动 list 内，长材料通过滑动查看。
    this.material = q.m ? q.m : '';

    // 题干
    this.stem = q.s;

    // 配图
    this.figureSrc = q.g ? '/common/img/fig_' + q.g + '.png' : '';

    // 内容较长时提示上滑（材料 + 题干 + 配图 会把选项推到屏幕外）
    const longContent = (q.m ? q.m.length : 0) > 40 || q.s.length > 26 || !!q.g;
    this.hasMore = longContent;

    // 选项
    this.opt0 = rec.options[0];
    this.opt1 = rec.options[1];
    this.opt2 = rec.options[2];
    this.opt3 = rec.options[3];
    this.key0 = LETTERS[0];
    this.key1 = LETTERS[1];
    this.key2 = LETTERS[2];
    this.key3 = LETTERS[3];
    this.resetOptionColors();
  },

  resetOptionColors() {
    this.k0Color = '#2E6BE6';
    this.k1Color = '#2E6BE6';
    this.k2Color = '#2E6BE6';
    this.k3Color = '#2E6BE6';
    this.t0Color = '#FFFFFF';
    this.t1Color = '#FFFFFF';
    this.t2Color = '#FFFFFF';
    this.t3Color = '#FFFFFF';
  },

  /** 渲染答案反馈 */
  renderFeedback(info) {
    const rec = info.record;
    const q = rec.question;
    if (rec.timeout) {
      this.fbTitle = '超时未答';
      this.fbColor = '#F59E0B';
    } else if (rec.correct) {
      this.fbTitle = '答对了 +' + rec.points;
      this.fbColor = '#16A34A';
    } else {
      this.fbTitle = '答错了';
      this.fbColor = '#EF4444';
    }
    this.fbAnswer = '正确答案 ' + LETTERS[rec.answer] + '. ' + rec.options[rec.answer];
    this.fbExplain = q.e ? q.e : '';
    this.nextLabel = '继续';

    // 高亮：正确项绿，错选项红
    this.resetOptionColors();
    const ansKey = 'k' + rec.answer + 'Color';
    this[ansKey] = '#16A34A';
    if (rec.choice !== null && rec.choice !== rec.answer) {
      this['k' + rec.choice + 'Color'] = '#EF4444';
    }
  },

  /** 选择难度 */
  pickLevel(level) {
    if (!this.game || this.game.phase !== 'select') {
      return;
    }
    // 本轮由还没选的一方来选
    const lane0 = this.game.lanes[0];
    const lane1 = this.game.lanes[1];
    const player = lane0.level ? 1 : 0;
    this.game.selectLevel(player, level);
  },

  /** 作答 */
  choose(index) {
    if (!this.game || this.stage !== 'play') {
      return;
    }
    this.game.answer(index);
  },

  /** 反馈页点击继续 */
  nextStep() {
    if (!this.game) {
      return;
    }
    this.game.resumeAfterReveal(this.feedbackPlayer);
  },

  /** 进入下一轮 */
  nextRound() {
    if (this.game) {
      this.game.startNextRound();
    }
  },

  /** 截断长文本 */
  truncate(text, max) {
    const t = String(text || '');
    if (t.length <= max) {
      return t;
    }
    return t.slice(0, max) + '…';
  },

  /** 右滑：回到设置页 */
  touchMove(e) {
    if (e.direction === 'right') {
      if (this.game) {
        this.game.quit();
      }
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
