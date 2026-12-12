import router from '@system.router';
import { LEVELS, drawQuestions } from '../../common/bank';
import { vibrate } from '../../common/util';
import { getLevel, setResult } from '../../common/session';

var FEEDBACK_MS = 1500;
var LETTERS = ['A', 'B', 'C', 'D'];

export default {
    data: {
        stage: 'loading',
        loadText: '正在载入题库…',
        progText: '载入中',
        timeText: '',
        timerCls: '',
        progPct: 0,
        stem: '',
        material: '',
        fig: '',
        explain: '',
        o1: '', o2: '', o3: '', o4: '',
        c1: '', c2: '', c3: '', c4: '',
        fbText: '',
        fbCls: ''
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
        this.fbCls = '';
        this.explain = '';

        this.stem = q.stem;
        this.material = q.material || '';
        this.fig = q.fig || '';

        this.o1 = q.options[0] || '';
        this.o2 = q.options[1] || '';
        this.o3 = q.options[2] || '';
        this.o4 = q.options[3] || '';

        this.c1 = '';
        this.c2 = '';
        this.c3 = '';
        this.c4 = '';

        this.progText = '第 ' + (this.idx + 1) + ' / ' + this.qs.length + ' 题';
        this.progPct = Math.round((this.idx) / this.qs.length * 100);

        this.timeLeft = this.lv.time;
        this.updateTimerText();
        this.startTick();
    },

    updateTimerText: function () {
        this.timeText = this.timeLeft + 's';
        if (this.timeLeft <= 3) {
            this.timerCls = 'timerDanger';
        } else if (this.timeLeft <= 7) {
            this.timerCls = 'timerWarn';
        } else {
            this.timerCls = '';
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
            this.c1 = (ans === 0) ? 'optRight' : 'optDim';
            this.c2 = (ans === 1) ? 'optRight' : 'optDim';
            this.c3 = (ans === 2) ? 'optRight' : 'optDim';
            this.c4 = (ans === 3) ? 'optRight' : 'optDim';
        } else {
            this.c1 = (ans === 0) ? 'optRight' : (picked === 0 ? 'optWrong' : 'optDim');
            this.c2 = (ans === 1) ? 'optRight' : (picked === 1 ? 'optWrong' : 'optDim');
            this.c3 = (ans === 2) ? 'optRight' : (picked === 2 ? 'optWrong' : 'optDim');
            this.c4 = (ans === 3) ? 'optRight' : (picked === 3 ? 'optWrong' : 'optDim');
        }

        /* 计分 */
        if (ok) {
            this.correct++;
            this.score += this.lv.score;
            this.fbText = '✓ 答对了  +' + this.lv.score;
            this.fbCls = 'fbOk';
            vibrate('soft');
        } else {
            this.fbText = '✗ 答错了　正确答案 ' + LETTERS[ans]
                + (picked < 0 ? '（超时）' : '');
            this.fbCls = 'fbBad';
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
