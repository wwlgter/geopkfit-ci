import router from '@system.router';
import { drawQuestions } from '../../common/bank';
import { getCfg } from '../../common/store';
import { getQuestions, setQuestions, clearQuestions, setResult } from '../../common/session';
import { vibrate } from '../../common/util';

/* 不使用任何 setTimeout / setInterval：
   真机实测定时器在 Lite 运行时里不可靠，全部改成「点一下走一步」。 */
var LETTERS = ['A', 'B', 'C', 'D'];
var SP = '\u3000';

var OPT_NORMAL = '#18233d';
var OPT_RIGHT = '#17573a';
var OPT_WRONG = '#5c1a24';
var OPT_DIM = '#101828';
var FB_OK = '#35d07f';
var FB_BAD = '#ff6b7a';
var FB_IDLE = '#93a5c9';

export default {
    data: {
        stage: 'loading',
        loadText: '正在准备题目…',
        progText: '',
        barW: '0%',
        stem: '',
        material: '',
        explain: '',
        oa: '',
        ob: '',
        oc: '',
        od: '',
        bg1: '#18233d',
        bg2: '#18233d',
        bg3: '#18233d',
        bg4: '#18233d',
        fbText: '',
        fbColor: '#93a5c9',
        answered: false
    },

    onInit: function () {
        this.qs = [];
        this.idx = 0;
        this.correct = 0;
        this.wrongs = [];
        this.answered = false;

        var pre = getQuestions();
        if (pre && pre.length) {
            this.qs = pre;
            this.stage = 'play';
            this.render();
        } else {
            this.load();
        }
    },

    load: function () {
        var self = this;
        this.stage = 'loading';
        this.loadText = '正在准备题目…';
        drawQuestions(function (err, qs) {
            if (err || !qs || !qs.length) {
                self.loadText = '题库读取失败，请退出后重试';
                return;
            }
            setQuestions(qs);
            self.qs = qs;
            self.stage = 'play';
            self.render();
        });
    },

    render: function () {
        var q = this.qs[this.idx];
        if (!q) { this.finish(); return; }

        this.answered = false;
        this.fbText = '';
        this.fbColor = FB_IDLE;
        this.explain = '';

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

    choose: function (i) {
        if (this.answered || this.stage !== 'play') { return; }
        this.submit(i);
    },

    submit: function (picked) {
        var q = this.qs[this.idx];
        var ans = q.answer;
        var ok = (picked === ans);

        this.answered = true;
        this.barW = Math.round((this.idx + 1) / this.qs.length * 100) + '%';

        if (ok) {
            this.bg1 = (ans === 0) ? OPT_RIGHT : OPT_DIM;
            this.bg2 = (ans === 1) ? OPT_RIGHT : OPT_DIM;
            this.bg3 = (ans === 2) ? OPT_RIGHT : OPT_DIM;
            this.bg4 = (ans === 3) ? OPT_RIGHT : OPT_DIM;
            this.correct++;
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
            this.wrongs.push({
                stem: q.stem,
                kp: q.knowledge || '',
                picked: LETTERS[picked],
                answer: LETTERS[ans]
            });
        }

        if (getCfg().explain === 1 && q.explain) {
            this.explain = q.explain;
        }
    },

    next: function () {
        if (!this.answered) { return; }
        this.idx++;
        if (this.idx >= this.qs.length) {
            this.finish();
            return;
        }
        this.render();
    },

    quit: function () {
        clearQuestions();
        router.back();
    },

    finish: function () {
        var total = this.qs.length;
        setResult({
            correct: this.correct,
            total: total,
            acc: total ? Math.round(this.correct / total * 100) : 0,
            wrongs: this.wrongs
        });
        clearQuestions();
        this.qs = null;
        router.replace({ uri: 'pages/result/index' });
    }
};
