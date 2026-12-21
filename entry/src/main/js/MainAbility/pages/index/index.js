import { drawQuestions } from '../../common/bank';
import { loadCfg, getCfg, setPerRound, setDifficulty, bankTotal } from '../../common/store';
import { vibrate } from '../../common/util';

/* 单页应用：不用 @system.router（真机上跳转无效）、不用定时器。
   五个界面靠 vHome / vQuiz / vDone / vRev / vSet 切换。
   布局铁律：每个容器都写死高度，只有 <text> 自适应。 */

var LETTERS = ['A', 'B', 'C', 'D'];
var SP = '\u3000';

var OPT_NORMAL = '#18233d';
var OPT_HL = '#24406f';
var OPT_RIGHT = '#17573a';
var OPT_WRONG = '#5c1a24';
var OPT_DIM = '#101828';

var FB_OK = '#3ddc84';
var FB_BAD = '#ff6b7a';
var FB_IDLE = '#93a5c9';

var SEL_BG = '#2b4a8f';
var IDLE_BG = '#15203a';
/* 表冠灵敏度：每 1.25 个事件走一步（原来是 1.0），即降低 20% */
var CROWN_STEP = 1.25;

var SEL_T = '#ffffff';
var IDLE_T = '#9fb0d4';

export default {
    data: {
        vHome: true,
        vQuiz: false,
        vDone: false,
        vRev: false,
        vSet: false,

        crownVal: 0,
        sel: 0,

        tip: '',
        subTitle: '离线题库 · 高考 2000 题',
        perRound: 10,
        bankText: '',
        modeHint: '',

        progText: '',
        tag: '自然',
        barW: '0%',
        material: '',
        hasMat: false,
        stem: '',
        oa: '',
        ob: '',
        oc: '',
        od: '',
        bg1: '#18233d',
        bg2: '#18233d',
        bg3: '#18233d',
        bg4: '#18233d',
        answered: false,
        notAnswered: true,
        fbText: '',
        fbColor: '#93a5c9',
        explain: '',
        nextLabel: '下一题',

        acc: 0,
        accW: '0%',
        correct: 0,
        total: 0,
        grade: '',
        hasWrong: false,
        wrongN: 0,

        rProg: '',
        rStem: '',
        rAns: '',
        rExp: '',

        c10: '#15203a',
        c15: '#15203a',
        c20: '#15203a',
        t10: '#9fb0d4',
        t15: '#9fb0d4',
        t20: '#9fb0d4',
        cZk: '#15203a',
        cGk: '#15203a',
        tZk: '#9fb0d4',
        tGk: '#9fb0d4'
    },

    onInit: function () {
        this.qs = null;
        this.qsMode = '';
        this.idx = 0;
        this.correct = 0;
        this.wrongs = [];
        this.rIdx = 0;
        this.answeredNow = false;
        this._crownLast = 0;
        this._crownAcc = 0;
        this._ans = -1;
        this._picked = -1;

        this.tip = '题库载入中…';
        this.bankText = '题库共 ' + bankTotal() + ' 题 · 全部离线';

        this.refreshCfg();
        this.preload();
    },

    /* ---------- 表冠 ---------- */
    onShow: function () {
        this.focusCrown(true);
    },

    onHide: function () {
        this.focusCrown(false);
    },

    focusCrown: function (on) {
        try {
            if (this.$refs && this.$refs.crown && this.$refs.crown.rotation) {
                this.$refs.crown.rotation({ focus: on });
            }
        } catch (e) {}
    },

    onCrown: function (evt) {
        var v = Number(evt && evt.value) || 0;
        var d = v - this._crownLast;
        this._crownLast = v;
        if (!d) { return; }
        if (!this.vQuiz || this.answeredNow) {
            this._crownAcc = 0;
            return;
        }

        /* 累计够 1.25 格才走一步：转同样的角度，移动次数比原来少 20% */
        this._crownAcc = this._crownAcc + (d > 0 ? 1 : -1);

        if (this._crownAcc >= CROWN_STEP) {
            this._crownAcc = this._crownAcc - CROWN_STEP;
            this.sel = (this.sel + 1) % 4;
            this.paintOpts();
        } else if (this._crownAcc <= -CROWN_STEP) {
            this._crownAcc = this._crownAcc + CROWN_STEP;
            this.sel = (this.sel + 3) % 4;
            this.paintOpts();
        }
    },

    /* 选项底色：答完 → 对/错/置灰；未答 → 旋钮高亮 */
    paintOpts: function () {
        var me = this;
        function bg(i) {
            if (me.answeredNow) {
                if (i === me._ans) { return OPT_RIGHT; }
                if (i === me._picked) { return OPT_WRONG; }
                return OPT_DIM;
            }
            return (i === me.sel) ? OPT_HL : OPT_NORMAL;
        }
        this.bg1 = bg(0);
        this.bg2 = bg(1);
        this.bg3 = bg(2);
        this.bg4 = bg(3);
    },

    /* ---------- 配置 ---------- */
    refreshCfg: function () {
        var cfg = getCfg();
        this.perRound = cfg.perRound;
        this.c10 = (cfg.perRound === 10) ? SEL_BG : IDLE_BG;
        this.c15 = (cfg.perRound === 15) ? SEL_BG : IDLE_BG;
        this.c20 = (cfg.perRound === 20) ? SEL_BG : IDLE_BG;
        this.t10 = (cfg.perRound === 10) ? SEL_T : IDLE_T;
        this.t15 = (cfg.perRound === 15) ? SEL_T : IDLE_T;
        this.t20 = (cfg.perRound === 20) ? SEL_T : IDLE_T;

        var mode = (cfg.difficulty === 'zk') ? 'zk' : 'gk';
        var modeName = (mode === 'zk') ? '中考' : '高考';
        this.cZk = (mode === 'zk') ? SEL_BG : IDLE_BG;
        this.cGk = (mode === 'gk') ? SEL_BG : IDLE_BG;
        this.tZk = (mode === 'zk') ? SEL_T : IDLE_T;
        this.tGk = (mode === 'gk') ? SEL_T : IDLE_T;
        this.subTitle = '离线题库 · ' + modeName + ' ' + bankTotal(mode) + ' 题';
        this.bankText = '题库共 ' + bankTotal(mode) + ' 题 · 全部离线';
        this.modeHint = (mode === 'zk')
            ? '初中地理 · 自然 / 人文 各一半'
            : '高中地理 · 自然 / 人文 各一半';
    },

    /* ---------- 预取一局 ---------- */
    preload: function () {
        var self = this;
        loadCfg(function () {
            self.refreshCfg();
            drawQuestions(function (err, qs) {
                if (!err && qs && qs.length) {
                    self.qs = qs;
                    self.qsMode = getCfg().difficulty;
                    self.tip = '题库 ' + bankTotal() + ' 题 · 随机出题';
                } else {
                    self.qs = null;
                    self.qsMode = '';
                    self.tip = '题库读取失败，点开始重试';
                }
            });
        });
    },

    /* ---------- 首页 ---------- */
    tapStart: function () {
        vibrate('soft');

        /* 预取的题数/难度必须等于当前设置，否则重新抽（改过设置后旧的一批要作废） */
        var cfg = getCfg();
        if (this.qs && this.qs.length && this.qs.length === cfg.perRound && this.qsMode === cfg.difficulty) {
            this.beginRound();
            return;
        }
        this.qs = null;
        this.qsMode = '';
        var self = this;
        this.tip = '正在准备题目…';
        drawQuestions(function (err, qs) {
            if (err || !qs || !qs.length) {
                self.qs = null;
                self.tip = '题库读取失败，再点一次';
                return;
            }
            self.qs = qs;
            self.qsMode = getCfg().difficulty;
            self.beginRound();
        });
    },

    tapSet: function () {
        vibrate('soft');
        this.refreshCfg();
        this.vHome = false;
        this.vQuiz = false;
        this.vDone = false;
        this.vRev = false;
        this.vSet = true;
    },

    /* ---------- 一轮 ---------- */
    beginRound: function () {
        this.idx = 0;
        this.correct = 0;
        this.wrongs = [];
        this.rIdx = 0;
        this.vHome = false;
        this.vQuiz = true;
        this.vDone = false;
        this.vRev = false;
        this.vSet = false;
        this.renderQ();
    },

    renderQ: function () {
        var q = this.qs[this.idx];
        if (!q) { this.finishRound(); return; }

        this.answeredNow = false;
        this._crownLast = 0;
        this._crownAcc = 0;
        this.answered = false;
        this.notAnswered = true;
        this.fbText = '';
        this.fbColor = FB_IDLE;
        this.explain = '';

        this.material = q.material || '';
        this.hasMat = !!this.material;
        this.stem = q.stem;
        this.tag = (q.tag === '人文') ? '人文' : '自然';

        this.oa = LETTERS[0] + SP + q.options[0];
        this.ob = LETTERS[1] + SP + q.options[1];
        this.oc = LETTERS[2] + SP + q.options[2];
        this.od = LETTERS[3] + SP + q.options[3];

        this.sel = 0;
        this._ans = q.answer;
        this._picked = -1;
        this.paintOpts();

        this.progText = (this.idx + 1) + ' / ' + this.qs.length;
        this.nextLabel = (this.idx + 1 >= this.qs.length) ? '查看成绩' : '下一题';
        this.barW = Math.round(this.idx / this.qs.length * 100) + '%';
    },

    /* ---------- 作答 ---------- */
    tapA: function () { this.answer(0); },
    tapB: function () { this.answer(1); },
    tapC: function () { this.answer(2); },
    tapD: function () { this.answer(3); },

    answer: function (picked) {
        if (!this.vQuiz || this.answeredNow) { return; }
        var q = this.qs[this.idx];
        if (!q) { return; }

        var ans = q.answer;
        var ok = (picked === ans);

        this.answeredNow = true;
        this.answered = true;
        this.notAnswered = false;
        this.barW = Math.round((this.idx + 1) / this.qs.length * 100) + '%';

        this._picked = ok ? -1 : picked;
        this.paintOpts();

        this.explain = q.explain ? q.explain : '暂无解析。';

        if (ok) {
            this.correct = this.correct + 1;
            this.fbText = '回答正确';
            this.fbColor = FB_OK;
            vibrate('soft');
        } else {
            this.fbText = '回答错误 · 正确答案 ' + LETTERS[ans];
            this.fbColor = FB_BAD;
            vibrate('normal');
            this.wrongs.push({ q: q, picked: picked });
        }
    },

    tapNext: function () {
        if (!this.answeredNow) { return; }
        vibrate('soft');
        this.idx = this.idx + 1;
        if (this.idx >= this.qs.length) { this.finishRound(); return; }
        this.renderQ();
    },

    tapQuit: function () {
        vibrate('soft');
        this.qs = null;
        this.vQuiz = false;
        this.vHome = true;
        this.preload();
    },

    /* ---------- 结算 ---------- */
    finishRound: function () {
        var total = this.qs ? this.qs.length : 0;
        var acc = total ? Math.round(this.correct / total * 100) : 0;

        this.acc = acc;
        this.accW = acc + '%';
        this.total = total;

        if (acc >= 90) { this.grade = '非常稳'; }
        else if (acc >= 75) { this.grade = '不错'; }
        else if (acc >= 60) { this.grade = '继续加油'; }
        else { this.grade = '再练一轮'; }

        this.wrongN = this.wrongs.length;
        this.hasWrong = this.wrongs.length > 0;

        this.vQuiz = false;
        this.vDone = true;
        this.vRev = false;

        /* 这一局已经结束：清掉题池，回首页后「开始刷题」必须重新抽题，
           不能把刚答完的同一套题再答一遍。错题回顾用的是 wrongs 里的快照。 */
        this.qs = null;
        this.qsMode = '';
    },

    tapAgain: function () {
        vibrate('soft');
        var self = this;
        this.vDone = false;
        drawQuestions(function (err, qs) {
            if (err || !qs || !qs.length) {
                self.vHome = true;
                self.tip = '题库读取失败';
                return;
            }
            self.qs = qs;
            self.qsMode = getCfg().difficulty;
            self.beginRound();
        });
    },

    tapHome: function () {
        var wasSet = this.vSet;
        var wasResult = this.vDone;
        this.vDone = false;
        this.vSet = false;
        this.vQuiz = false;
        this.vRev = false;
        this.vHome = true;
        this.refreshCfg();
        if (wasSet || wasResult || !this.qs) {
            this.tip = '题库载入中…';
            this.preload();
        }
    },

    /* ---------- 错题回顾 ---------- */
    tapReview: function () {
        vibrate('soft');
        if (!this.wrongs.length) { return; }
        this.rIdx = 0;
        this.renderRev();
        this.vDone = false;
        this.vRev = true;
    },

    renderRev: function () {
        var w = this.wrongs[this.rIdx];
        if (!w) { return; }
        var q = w.q;
        this.rProg = '错题 ' + (this.rIdx + 1) + ' / ' + this.wrongs.length;
        this.rStem = q.stem;
        this.rAns = '你选 ' + LETTERS[w.picked] + ' · 正确 ' + LETTERS[q.answer];
        this.rExp = q.explain ? q.explain : '暂无解析。';
    },

    tapRevPrev: function () {
        vibrate('soft');
        if (this.rIdx <= 0) { return; }
        this.rIdx = this.rIdx - 1;
        this.renderRev();
    },

    tapRevNext: function () {
        vibrate('soft');
        if (this.rIdx + 1 >= this.wrongs.length) { return; }
        this.rIdx = this.rIdx + 1;
        this.renderRev();
    },

    tapRevExit: function () {
        vibrate('soft');
        this.vRev = false;
        this.vDone = true;
    },

    /* ---------- 设置 ---------- */
    setN: function (n) {
        setPerRound(n);
        vibrate('soft');
        this.refreshCfg();
        /* 旧的那批题按老题数抽的，直接作废，回首页会按新题数重抽 */
        this.qs = null;
        this.qsMode = '';
        this.tip = '已设为每局 ' + n + ' 题';
    },

    tapN10: function () { this.setN(10); },
    tapN15: function () { this.setN(15); },
    tapN20: function () { this.setN(20); },

    /* 切换考试类型：默认高考；只影响下一局，已预取的一批作废 */
    switchDifficulty: function (mode) {
        setDifficulty(mode);
        vibrate('soft');
        this.refreshCfg();
        this.qs = null;
        this.qsMode = '';
        this.tip = (mode === 'zk') ? '已切换为中考 · 1500 题' : '已切换为高考 · 2000 题';
    },

    tapZk: function () { this.switchDifficulty('zk'); },
    tapGk: function () { this.switchDifficulty('gk'); }
};
