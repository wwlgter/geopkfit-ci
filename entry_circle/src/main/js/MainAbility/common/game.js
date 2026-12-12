/**
 * 对战引擎（手表端 · 轮流对战模式）
 *
 * 原版是白板双人PK：两人同时作答、左右双赛道并排。
 * 手表是 408×480 单屏，戴在一个人手腕上，无法并排双人同时操作，
 * 因此改为「轮流对战」：同一道题，两人轮流抢答/依次作答，按累计得分决胜。
 *
 * 流程：
 *   start() → 选难度（双方可各选一档）→ 倒计时 → 轮流答题（每人同一批题）
 *   → 本轮小结 → 下一轮 / 结算
 *
 * 只管状态与规则，不碰 DOM；界面通过回调渲染。
 */

import { LEVELS, drawQuestions, shuffleOptions } from './bank';

/** 单个玩家的赛道 */
function makeLane(player) {
  return {
    player: player,
    level: null,
    cfg: null,
    questions: [],
    qIndex: 0,
    records: [],
    roundScore: 0,
    phase: 'idle',   // idle | answering | feedback | done
    timeLimit: 0,
    timeLeft: 0,
    tStart: 0,
    timer: null,
    fbTimer: null,
    lastSecond: null,
    record: null
  };
}

export function Game(callbacks) {
  this.cb = callbacks || {};
  this.active = false;
  this.phase = 'idle';   // idle | select | countdown | playing | turnSwitch | roundEnd | finished
  this.lanes = [makeLane(0), makeLane(1)];
  this.totalRounds = 1;
  this.round = 0;
  this.scores = [0, 0];
  this.used = [];
  this.rounds = [];
  this.turn = 0;         // 当前轮到谁作答
  this.roundQIndex = 0;  // 本轮正在作答的题号（两人共用）
  this.answeredThis = 0; // 本题已作答人数（0/1/2）
  this.lastWinner = -1;  // 上一轮胜者
}

Game.prototype.emit = function (name, payload) {
  const fn = this.cb[name];
  if (typeof fn === 'function') {
    fn(payload);
  }
};

Game.prototype.now = function () {
  return Date.now();
};

/* ---------- 定时器管理 ---------- */

Game.prototype.stopTimer = function (p) {
  const lane = this.lanes[p];
  if (lane.timer) {
    clearInterval(lane.timer);
    lane.timer = null;
  }
  if (lane.fbTimer) {
    clearTimeout(lane.fbTimer);
    lane.fbTimer = null;
  }
};

Game.prototype.stopAll = function () {
  this.stopTimer(0);
  this.stopTimer(1);
};

Game.prototype.quit = function () {
  this.stopAll();
  this.active = false;
  this.phase = 'idle';
};

/* ---------- 开局 ---------- */

Game.prototype.start = function (rounds) {
  this.totalRounds = rounds || 1;
  this.round = 0;
  this.scores = [0, 0];
  this.used = [];
  this.rounds = [];
  this.active = true;
  this.beginSelection();
};

/* ---------- 选难度阶段 ---------- */

Game.prototype.beginSelection = function () {
  this.stopAll();
  this.round++;
  this.phase = 'select';
  this.turn = 0;
  for (let p = 0; p < 2; p++) {
    const lane = this.lanes[p];
    this.stopTimer(p);
    lane.level = null;
    lane.cfg = null;
    lane.questions = [];
    lane.records = [];
    lane.roundScore = 0;
    lane.phase = 'idle';
    lane.record = null;
    lane.qIndex = 0;
  }
  this.emit('onSelectStart', { round: this.round, totalRounds: this.totalRounds });
};

/**
 * 玩家选择难度。双方都选完后开始抽题。
 * 轮流对战下：双方可以选不同难度，各自答自己的题组，题目按各自难度抽取。
 */
Game.prototype.selectLevel = function (player, level) {
  if (!this.active || this.phase !== 'select') {
    return false;
  }
  if (!LEVELS[level]) {
    return false;
  }
  const self = this;
  const lane = this.lanes[player];
  lane.level = level;
  lane.cfg = LEVELS[level];
  const both = !!(this.lanes[0].level && this.lanes[1].level);
  this.emit('onSelect', { player: player, level: level, bothSelected: both });
  if (both) {
    // 先把题目抽好（异步），完成后再进入倒计时 —— 避免 beginRound 早于抽题完成
    this.phase = 'countdown';
    this.prepareRound().then(function () {
      self.emit('onCountdown', {
        round: self.round,
        totalRounds: self.totalRounds,
        seconds: 3,
        levels: [self.lanes[0].level, self.lanes[1].level]
      });
    });
  }
  return true;
};

/* ---------- 抽题 ---------- */

/**
 * 抽题：两名玩家串行抽取，共享已用集合 —— 保证两人拿到的是不同的题
 * （串行而非并发，否则双方会排除同一个旧集合而抽到同一道题）
 */
Game.prototype.prepareRound = function () {
  const self = this;
  this.used = this.used || [];

  const drawFor = function (p) {
    const lane = self.lanes[p];
    const cfg = lane.cfg;
    return drawQuestions(lane.level, cfg.perRound, self.used).then((qs) => {
      lane.questions = qs;
      for (let i = 0; i < qs.length; i++) {
        self.used.push(qs[i].i);
      }
    });
  };

  return drawFor(0)
    .then(function () { return drawFor(1); })
    .then(function () { return true; });
};

/* ---------- 本轮开始 ---------- */

Game.prototype.beginRound = function () {
  if (!this.active || this.phase !== 'countdown') {
    return;
  }
  this.phase = 'playing';
  this.turn = 0;
  this.roundQIndex = 0;   // 本轮题号（两人共用）
  this.answeredThis = 0;  // 本题已作答人数
  for (let p = 0; p < 2; p++) {
    const lane = this.lanes[p];
    lane.qIndex = 0;
    lane.records = [];
    lane.roundScore = 0;
    lane.phase = 'idle';
    lane.record = null;
  }
  this.showTurn();
};

/** 展示当前轮次玩家的当前题 */
Game.prototype.showTurn = function () {
  const lane = this.lanes[this.turn];
  // 两人题号始终同步：同一道题两人各答一次
  lane.qIndex = this.roundQIndex;
  lane.record = this.buildRecord(lane);
  lane.phase = 'answering';
  lane.lastSecond = null;
  lane.timeLimit = lane.record.timeLimit;
  lane.timeLeft = lane.timeLimit;
  this.emit('onTurnQuestion', {
    player: this.turn,
    turn: this.turn,
    record: lane.record,
    round: this.round,
    totalRounds: this.totalRounds,
    scores: this.scores.slice()
  });
  this.startTimer(this.turn, lane.timeLimit);
};

Game.prototype.buildRecord = function (lane) {
  const q = lane.questions[lane.qIndex];
  const cfg = lane.cfg;
  const shuffled = shuffleOptions(q);
  return {
    round: this.round,
    index: this.roundQIndex + 1,
    total: lane.questions.length,
    level: lane.level,
    levelName: cfg.name,
    scorePerQuestion: cfg.score,
    question: q,
    options: shuffled.options,
    answer: shuffled.answer,
    choice: null,
    correct: false,
    timeout: false,
    timeMs: null,
    points: 0,
    timeLimit: cfg.defaultTime
  };
};

/* ---------- 计时 ---------- */

Game.prototype.startTimer = function (p, totalSeconds) {
  const self = this;
  const lane = this.lanes[p];
  this.stopTimer(p);
  const total = totalSeconds * 1000;
  lane.tStart = this.now();
  lane.timer = setInterval(function () {
    if (self.phase !== 'playing' || lane.phase !== 'answering') {
      return;
    }
    const left = total - (self.now() - lane.tStart);
    if (left <= 0) {
      lane.timeLeft = 0;
      self.emit('onTick', { player: p, timeLeft: 0, timeLimit: totalSeconds });
      self.timeout(p);
      return;
    }
    lane.timeLeft = Math.ceil(left / 1000);
    self.emit('onTick', { player: p, timeLeft: lane.timeLeft, timeLimit: totalSeconds });
  }, 200);
};

/* ---------- 作答 ---------- */

/**
 * 当前玩家作答
 * @param {number} displayIndex 选择了第几个选项（0-3）
 */
Game.prototype.answer = function (displayIndex) {
  if (this.phase !== 'playing') {
    return false;
  }
  const p = this.turn;
  const lane = this.lanes[p];
  if (lane.phase !== 'answering') {
    return false;
  }
  const rec = lane.record;
  if (rec.choice !== null) {
    return false;
  }
  if (displayIndex < 0 || displayIndex > 3) {
    return false;
  }

  const correct = displayIndex === rec.answer;
  rec.choice = displayIndex;
  rec.correct = correct;
  rec.timeout = false;
  rec.timeMs = Math.round(this.now() - lane.tStart);
  rec.points = correct ? rec.scorePerQuestion : 0;
  lane.roundScore += rec.points;
  this.scores[p] += rec.points;

  this.emit('onAnswer', {
    player: p, choice: displayIndex, correct: correct, points: rec.points,
    record: rec, scores: this.scores.slice()
  });

  this.reveal(p);
  return true;
};

/** 超时未答：记为错，进入反馈 */
Game.prototype.timeout = function (p) {
  const lane = this.lanes[p];
  if (lane.phase !== 'answering') {
    return;
  }
  this.stopTimer(p);
  lane.record.timeout = true;
  lane.record.correct = false;
  lane.record.points = 0;
  this.emit('onTimeout', { player: p, record: lane.record });
  this.reveal(p);
};

/* ---------- 公布答案 ----------
 * 手表端改为「手动继续」：轮流对战时两人都在场，读完解析再点继续，
 * 避免 1 秒自动翻页根本来不及看解析（原版白板场景才需要自动翻页防拖延）。 */
Game.prototype.reveal = function (p) {
  const lane = this.lanes[p];
  this.stopTimer(p);
  lane.phase = 'feedback';
  this.emit('onReveal', {
    player: p,
    record: lane.record,
    scores: this.scores.slice()
  });
};

/** 界面点击「继续」后调用：进入下一题或换人 */
Game.prototype.resumeAfterReveal = function (p) {
  if (this.phase !== 'playing') {
    return;
  }
  const lane = this.lanes[p];
  if (lane.phase !== 'feedback') {
    return;
  }
  this.advance(p);
};

/**
 * 推进：本题结束 → 换对方答同一题；两人都答完本题 → 进入下一题
 *
 * 轮流对战的核心状态机：
 *   roundQIndex  = 本轮正在作答的题号（两人共用，同一道题两人各答一次）
 *   answeredThis = 本题已作答的人数（0→1→2，满了就换题号）
 *   turn         = 当前轮到谁
 */
Game.prototype.advance = function (p) {
  if (!this.active || this.phase !== 'playing') {
    return;
  }
  const lane = this.lanes[p];
  this.stopTimer(p);
  lane.records.push(lane.record);

  this.answeredThis++;
  const other = 1 - p;
  const otherLane = this.lanes[other];

  // 本题两人都答完 → 进入下一题
  if (this.answeredThis >= 2) {
    this.answeredThis = 0;
    this.roundQIndex++;
    const maxQ = Math.min(lane.questions.length, otherLane.questions.length);

    if (this.roundQIndex >= maxQ) {
      // 本轮全部题号都答完 → 收尾
      this.finishLane(p, otherLane);
      return;
    }

    // 两人题号同步推进，下一题固定由玩家 0 先答（每题都从同一人开始，节奏清晰）
    lane.qIndex = this.roundQIndex;
    otherLane.qIndex = this.roundQIndex;
    this.turn = 0;
    this.showTurn();
    return;
  }

  // 本题只答完一方 → 换对方答同一题
  this.turn = other;
  this.phase = 'turnSwitch';
  this.emit('onTurnSwitch', {
    player: other,
    turn: other,
    round: this.round,
    totalRounds: this.totalRounds,
    scores: this.scores.slice()
  });
  this.phase = 'playing';
  this.showTurn();
};

/** 本轮收尾：把双方标记为完成，必要时结算本轮 */
Game.prototype.finishLane = function (p, otherLane) {
  const lane = this.lanes[p];
  lane.phase = 'done';
  this.emit('onLaneDone', {
    player: p,
    round: this.round,
    roundScore: lane.roundScore,
    questionCount: lane.records.length,
    level: lane.level,
    levelName: lane.cfg.name
  });

  if (otherLane.phase === 'done') {
    this.endRound();
    return;
  }

  // 对方题量更多（不同难度题数不同），把对方剩余题答完
  otherLane.phase = 'done';
  this.emit('onLaneDone', {
    player: 1 - p,
    round: this.round,
    roundScore: otherLane.roundScore,
    questionCount: otherLane.records.length,
    level: otherLane.level,
    levelName: otherLane.cfg.name
  });
  this.endRound();
};

/* ---------- 轮次结束 ---------- */

Game.prototype.endRound = function () {
  const lanes = this.lanes;
  const roundScores = [lanes[0].roundScore, lanes[1].roundScore];
  let winner = -1;
  if (roundScores[0] > roundScores[1]) {
    winner = 0;
  } else if (roundScores[1] > roundScores[0]) {
    winner = 1;
  }
  this.lastWinner = winner;

  this.rounds.push({
    round: this.round,
    lanes: [0, 1].map(function (p) {
      return {
        player: p,
        level: lanes[p].level,
        levelName: lanes[p].cfg.name,
        scorePerQuestion: lanes[p].cfg.score,
        records: lanes[p].records,
        score: lanes[p].roundScore
      };
    }),
    scores: roundScores,
    winner: winner
  });

  if (this.round < this.totalRounds) {
    this.phase = 'roundEnd';
    this.emit('onRoundEnd', {
      round: this.round,
      totalRounds: this.totalRounds,
      roundScores: roundScores,
      scores: this.scores.slice(),
      winner: winner,
      nextRound: this.round + 1
    });
  } else {
    this.finish();
  }
};

/** 轮间小结后进入下一轮的选难度阶段 */
Game.prototype.startNextRound = function () {
  if (!this.active || this.phase !== 'roundEnd') {
    return;
  }
  this.beginSelection();
};

/* ---------- 结算 ---------- */

Game.prototype.finish = function () {
  this.stopAll();
  this.phase = 'finished';
  this.active = false;
  const stats = [
    { correct: 0, total: 0, timeMs: 0, answered: 0 },
    { correct: 0, total: 0, timeMs: 0, answered: 0 }
  ];
  this.rounds.forEach(function (r) {
    r.lanes.forEach(function (l) {
      const s = stats[l.player];
      l.records.forEach(function (rec) {
        s.total++;
        if (rec.correct) {
          s.correct++;
        }
        if (rec.timeMs !== null) {
          s.timeMs += rec.timeMs;
          s.answered++;
        }
      });
    });
  });
  stats.forEach(function (s) {
    s.avgMs = s.answered ? Math.round(s.timeMs / s.answered) : 0;
  });
  const tie = this.scores[0] === this.scores[1];
  this.emit('onFinish', {
    scores: this.scores.slice(),
    rounds: this.rounds,
    totalRounds: this.rounds.length,
    stats: stats,
    winner: tie ? -1 : (this.scores[0] > this.scores[1] ? 0 : 1),
    tie: tie
  });
};
