import router from '@system.router';
import { LEVELS, drawQuestions } from '../../common/bank';
import { vibrate } from '../../common/util';
import { getLevel, setResult } from '../../common/session';

var FEEDBACK_MS = 1500;
var LETTERS = ['A', 'B', 'C', 'D'];

var OPT_NORMAL = '#16203a';
var OPT_RIGHT = '#14532d';
var OPT_WRONG = '#5c1a24';
var OPT_DIM = '#121a2e';
var T_NORMAL = '#6fd08c';
var T_WARN = '#ffb454';
var T_DANGER = '#ff5f6d';
var FB_OK = '#6fd08c';
var FB_BAD = '#ff6b7a';

export default {
    data: {
        stage: 'loading',
        loadText: '正在载入题库…',
        progText: '载入中',
        timeText: '',
        timerColor: '#6fd08c',
        progPct: 0,
        stem: '',
        material: '',
        fig: '',
        explain: '',
        o1: '', o2: '', o3: '', o4: '',
        bg1: '#16203a', bg2: '#16203a', bg3: '#16203a', bg4: '#16203a',
        fbText: '',
        fbColor: '#8fa0c4'
    },

    onInit: function () {
        this.qs = [];
        this.idx = 0;
        this.score = 0;
        this.correct = 0;
        this.wrongs = [];
        this.answered = false;
        this.timeLeft = 0;
        this.lv = LEVELS[getLevel()] || LEVELS.b;
        this.load();
    },

    onShow: function () {
        if (this.stage === 'play' && !this._tick) {
            this.startTick();
        }
    },

    onHide: function () {
        this.stopTick();
    },

    onDestroy: function () {
        this.stopTick();
    },

    /* ---------- 载入 ---------- */
    load: function () {
        var self = this;
        this.stage = 'loading';
        this.loadText = '正在载入「' + this.lv.name + '」题库…';

        drawQuestions(this.lv.key, function (err, list) {
            if (err || !list || !list.length) {
                self.loadText = '题库载入失败，请右滑返回重试';
                return;
            }
            self.qs = list;
            self.stage = 'play';
            self.render();
        });
    },

    /* ---------- 渲染当前题 ---------- */
    render: function () {
        var q = this.qs[this.idx];
        if (!q) { this.finish(); return; }

        this.answered = false;
        this.fbText = '';
        this.fbColor = '#8fa0c4';
        this.explain = '';

        this.stem = q.stem;
        this.material = q.material || '';
        this.fig = q.fig || '';

        this.o1 = q.options[0] || '';
        this.o2 = q.options[1] || '';
        this.o3 = q.options[2] || '';
        this.o4 = q.options[3] || '';

        this.bg1 = OPT_NORMAL;
        this.bg2 = OPT_NORMAL;
        this.bg3 = OPT_NORMAL;
        this.bg4 = OPT_NORMAL;

        this.progText = '第 ' + (this.idx + 1) + ' / ' + this.qs.length + ' 题';
        this.progPct = Math.round((this.idx) / this.qs.length * 100);

        this.timeLeft = this.lv.time;
        this.updateTimerText();
        this.startTick();
    },

    updateTimerText: function () {
        this.timeText = this.timeLeft + 's';
        if (this.timeLeft <= 3) {
            this.timerColor = T_DANGER;
        } else if (this.timeLeft <= 7) {
            this.timerColor = T_WARN;
        } else {
            this.timerColor = T_NORMAL;
        }
    },

    /* ---------- 计时 ---------- */
    startTick: function () {
        var self = this;
        this.stopTick();
        this._tick = setInterval(function () {
            if (self.answered) { return; }
            self.timeLeft--;
            if (self.timeLeft <= 0) {
                self.timeLeft = 0;
                self.updateTimerText();
                self.stopTick();
                self.submit(-1);
                return;
            }
            self.updateTimerText();
        }, 1000);
    },

    stopTick: function () {
        if (this._tick) {
            clearInterval(this._tick);
            this._tick = null;
        }
    },

    /* ---------- 作答 ---------- */
    choose: function (i) {
        if (this.answered || this.stage !== 'play') { return; }
        this.submit(i);
    },

    submit: function (picked) {
        if (this.answered) { return; }
        this.answered = true;
        this.stopTick();

        var q = this.qs[this.idx];
        var ans = q.answer;
        var ok = (picked === ans);

        /* 高亮 */
        if (ok) {
            this.bg1 = (ans === 0) ? OPT_RIGHT : OPT_DIM;
            this.bg2 = (ans === 1) ? OPT_RIGHT : OPT_DIM;
            this.bg3 = (ans === 2) ? OPT_RIGHT : OPT_DIM;
            this.bg4 = (ans === 3) ? OPT_RIGHT : OPT_DIM;
        } else {
            this.bg1 = (ans === 0) ? OPT_RIGHT : (picked === 0 ? OPT_WRONG : OPT_DIM);
            this.bg2 = (ans === 1) ? OPT_RIGHT : (picked === 1 ? OPT_WRONG : OPT_DIM);
            this.bg3 = (ans === 2) ? OPT_RIGHT : (picked === 2 ? OPT_WRONG : OPT_DIM);
            this.bg4 = (ans === 3) ? OPT_RIGHT : (picked === 3 ? OPT_WRONG : OPT_DIM);
        }

        /* 计分 */
        if (ok) {
            this.correct++;
            this.score += this.lv.score;
            this.fbText = '✓ 答对了  +' + this.lv.score;
            this.fbColor = FB_OK;
            vibrate('soft');
        } else {
            this.fbText = '✗ 答错了　正确答案 ' + LETTERS[ans]
                + (picked < 0 ? '（超时）' : '');
            this.fbColor = FB_BAD;
            vibrate('normal');
            this.wrongs.push({
                stem: q.stem,
                kp: q.knowledge || '',
                picked: picked < 0 ? '超时' : LETTERS[picked],
                answer: LETTERS[ans],
                answerText: q.options[ans]
            });
        }

        if (q.explain) { this.explain = q.explain; }

        var self = this;
        setTimeout(function () {
            self.next();
        }, FEEDBACK_MS);
    },

    next: function () {
        this.idx++;
        if (this.idx >= this.qs.length) {
            this.finish();
            return;
        }
        this.render();
    },

    /* ---------- 结算 ---------- */
    finish: function () {
        this.stopTick();
        var total = this.qs.length;
        var full = total * this.lv.score;
        setResult({
            levelName: this.lv.name,
            score: this.score,
            full: full,
            correct: this.correct,
            total: total,
            wrongs: this.wrongs
        });
        this.qs = null;
        router.replace({ uri: 'pages/result/index' });
    }
};
