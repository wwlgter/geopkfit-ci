import { drawQuestions } from '../../common/bank';
import { loadCfg, getCfg, setPerRound, setExplain, bankTotal } from '../../common/store';
import { vibrate } from '../../common/util';

/* 单页应用：不用 @system.router、不用定时器。
   实测本项目在真机上 router.push 无法跳转，改用 view 切换（if 渲染），
   点击、文本更新、dynamicStyle 都能正常工作。 */

var LETTERS = ['A', 'B', 'C', 'D'];
var SP = '\u3000';

var OPT_NORMAL = '#18233d';
var OPT_RIGHT = '#17573a';
var OPT_WRONG = '#5c1a24';
var OPT_DIM = '#101828';
var FB_OK = '#35d07f';
var FB_BAD = '#ff6b7a';
var FB_IDLE = '#93a5c9';

var SEL_BG = '#2b4a8f';
var IDLE_BG = '#15203a';
var SEL_T = '#ffffff';
var IDLE_T = '#9fb0d4';

export default {
    data: {
        vHome: true,
        vQuiz: false,
        vDone: false,
        vSet: false,

        taps: 0,
        tip: '题库载入中…',
        perRound: 10,

        progText: '',
        barW: '0%',
        stem: '',
        material: '',
        explain: '',
        hasExplain: false,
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

        acc: 0,
        accW: '0%',
        correct: 0,
        total: 0,
        grade: '',
        kpText: '',

        c10: '#15203a',
        c15: '#15203a',
        c20: '#15203a',
        t10: '#9fb0d4',
        t15: '#9fb0d4',
        t20: '#9fb0d4',
        exT: '答完显示解析：开',
        note: ''
    },

    onInit: function () {
        this.qs = null;
        this.idx = 0;
        this.correct = 0;
        this.wrongs = [];
        this.answeredNow = false;

        this.note = '题库共 ' + bankTotal() + ' 题 · 离线可用';
        this.refreshCfg();
        this.preload();
    },

    /* ---------- 配置 ---------- */
    refreshCfg: function () {
        var cfg = getCfg();
        this.perRound = cfg.perRound;
        this.exT = '答完显示解析：' + (cfg.explain === 1 ? '开' : '关');

        this.c10 = (cfg.perRound === 10) ? SEL_BG : IDLE_BG;
        this.c15 = (cfg.perRound === 15) ? SEL_BG : IDLE_BG;
        this.c20 = (cfg.perRound === 20) ? SEL_BG : IDLE_BG;
        this.t10 = (cfg.perRound === 10) ? SEL_T : IDLE_T;
        this.t15 = (cfg.perRound === 15) ? SEL_T : IDLE_T;
        this.t20 = (cfg.perRound === 20) ? SEL_T : IDLE_T;
    },

    /* ---------- 预取一局 ---------- */
    preload: function () {
        var self = this;
        loadCfg(function () {
            self.refreshCfg();
            drawQuestions(function (err, qs) {
                if (!err && qs && qs.length) {
                    self.qs = qs;
                    self.tip = '题库 ' + bankTotal() + ' 题 · 随机出题';
                } else {
                    self.qs = null;
                    self.tip = '题库读取失败，点开始重试';
                }
            });
        });
    },

    /* ---------- 首页 ---------- */
    tapStart: function () {
        this.taps = this.taps + 1;
        vibrate('soft');

        if (this.qs && this.qs.length) {
            this.beginRound();
            return;
        }

        var self = this;
        this.tip = '正在准备题目…';
        drawQuestions(function (err, qs) {
            if (err || !qs || !qs.length) {
                self.qs = null;
                self.tip = '题库读取失败，再点一次';
                return;
            }
            self.qs = qs;
            self.beginRound();
        });
    },

    tapSet: function () {
        this.taps = this.taps + 1;
        vibrate('soft');
        this.refreshCfg();
        this.vHome = false;
        this.vQuiz = false;
        this.vDone = false;
        this.vSet = true;
    },

    /* ---------- 一轮开始 ---------- */
    beginRound: function () {
        this.idx = 0;
        this.correct = 0;
        this.wrongs = [];
        this.vHome = false;
        this.vQuiz = true;
        this.vDone = false;
        this.vSet = false;
        this.renderQ();
    },

    renderQ: function () {
        var q = this.qs[this.idx];
        if (!q) { this.finishRound(); return; }

        this.answeredNow = false;
        this.answered = false;
        this.notAnswered = true;
        this.fbText = '';
        this.fbColor = FB_IDLE;
        this.explain = '';
        this.hasExplain = false;

        this.material = q.material || '';
        this.stem = q.stem;

        this.oa = LETTERS[0] + SP + q.options[0];
        this.ob = LETTERS[1] + SP + q.options[1];
        this.oc = LETTERS[2] + SP + q.options[2];
        this.od = LETTERS[3] + SP + q.options[3];

        this.bg1 = OPT_NORMAL;
        this.bg2 = OPT_NORMAL;
        this.bg3 = OPT_NORMAL;
        this.bg4 = OPT_NORMAL;

        this.progText = '第 ' + (this.idx + 1) + ' / ' + this.qs.length + ' 题';
        this.barW = Math.round(this.idx / this.qs.length * 100) + '%';
    },

    /* ---------- 作答 ---------- */
    tapA: function () { this.answer(0); },
    tapB: function () { this.answer(1); },
    tapC: function () { this.answer(2); },
    tapD: function () { this.answer(3); },

    answer: function (picked) {
        if (!this.vQuiz || this.answeredNow) { return; }
        this.taps = this.taps + 1;

        var q = this.qs[this.idx];
        if (!q) { return; }

        var ans = q.answer;
        var ok = (picked === ans);

        this.answeredNow = true;
        this.answered = true;
        this.notAnswered = false;
        this.barW = Math.round((this.idx + 1) / this.qs.length * 100) + '%';

        if (ok) {
            this.bg1 = (ans === 0) ? OPT_RIGHT : OPT_DIM;
            this.bg2 = (ans === 1) ? OPT_RIGHT : OPT_DIM;
            this.bg3 = (ans === 2) ? OPT_RIGHT : OPT_DIM;
            this.bg4 = (ans === 3) ? OPT_RIGHT : OPT_DIM;
            this.correct = this.correct + 1;
            this.fbText = '回答正确';
            this.fbColor = FB_OK;
            vibrate('soft');
        } else {
            this.bg1 = (ans === 0) ? OPT_RIGHT : (picked === 0 ? OPT_WRONG : OPT_DIM);
            this.bg2 = (ans === 1) ? OPT_RIGHT : (picked === 1 ? OPT_WRONG : OPT_DIM);
            this.bg3 = (ans === 2) ? OPT_RIGHT : (picked === 2 ? OPT_WRONG : OPT_DIM);
            this.bg4 = (ans === 3) ? OPT_RIGHT : (picked === 3 ? OPT_WRONG : OPT_DIM);
            this.fbText = '回答错误　答案 ' + LETTERS[ans];
            this.fbColor = FB_BAD;
            vibrate('normal');
            this.wrongs.push({ kp: q.knowledge || '' });
        }

        if (getCfg().explain === 1 && q.explain) {
            this.explain = q.explain;
            this.hasExplain = true;
        }
    },

    tapNext: function () {
        this.taps = this.taps + 1;
        if (!this.answeredNow) { return; }
        this.idx = this.idx + 1;
        if (this.idx >= this.qs.length) { this.finishRound(); return; }
        this.renderQ();
    },

    tapQuit: function () {
        this.taps = this.taps + 1;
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
        this.correct = this.correct;
        this.total = total;

        if (acc >= 90) { this.grade = '非常稳'; }
        else if (acc >= 75) { this.grade = '不错'; }
        else if (acc >= 60) { this.grade = '继续加油'; }
        else { this.grade = '再练一轮'; }

        var kps = [];
        var seen = {};
        for (var i = 0; i < this.wrongs.length; i++) {
            var k = this.wrongs[i].kp;
            if (!k || seen[k]) { continue; }
            seen[k] = 1;
            kps.push(k);
            if (kps.length >= 4) { break; }
        }
        this.kpText = kps.length ? ('错题考点：' + kps.join('、')) : '';

        this.qs = null;
        this.vQuiz = false;
        this.vDone = true;
    },

    tapAgain: function () {
        this.taps = this.taps + 1;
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
            self.beginRound();
        });
    },

    tapHome: function () {
        this.taps = this.taps + 1;
        this.vDone = false;
        this.vSet = false;
        this.vQuiz = false;
        this.vHome = true;
        this.refreshCfg();
        if (!this.qs) { this.preload(); }
    },

    /* ---------- 设置 ---------- */
    tapN10: function () { this.taps = this.taps + 1; setPerRound(10); vibrate('soft'); this.refreshCfg(); },
    tapN15: function () { this.taps = this.taps + 1; setPerRound(15); vibrate('soft'); this.refreshCfg(); },
    tapN20: function () { this.taps = this.taps + 1; setPerRound(20); vibrate('soft'); this.refreshCfg(); },

    tapEx: function () {
        this.taps = this.taps + 1;
        setExplain(getCfg().explain === 1 ? 0 : 1);
        vibrate('soft');
        this.refreshCfg();
    }
};
