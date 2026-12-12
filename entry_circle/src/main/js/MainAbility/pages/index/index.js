import router from '@system.router';
import { drawQuestions } from '../../common/bank';
import { loadCfg, getCfg, bankTotal } from '../../common/store';
import { setQuestions, getQuestions } from '../../common/session';
import { vibrate } from '../../common/util';

var BLUE = '#3f7dff';
var BLUE_DIM = '#2a4a8c';

export default {
    data: {
        startT: '开始刷题',
        startBg: '#3f7dff',
        setT: '设置',
        tip: '题库载入中…',
        ready: 0
    },

    onInit: function () {
        this.fillSet();
        this.preload();
    },

    onShow: function () {
        this.fillSet();
        /* 上一局结束后题目已清空，回到首页时重新预取一局 */
        if (!getQuestions()) {
            this.preload();
        }
    },

    fillSet: function () {
        this.setT = '设置 · 每局 ' + getCfg().perRound + ' 题';
    },

    preload: function () {
        var self = this;
        loadCfg(function () {
            self.fillSet();
            drawQuestions(function (err, qs) {
                if (!err && qs && qs.length) {
                    setQuestions(qs);
                    self.ready = 1;
                    self.tip = '题库 ' + bankTotal() + ' 题 · 离线可用';
                    self.startBg = BLUE;
                } else {
                    self.ready = 0;
                    self.tip = '题库读取失败，点开始重试';
                }
            });
        });
    },

    start: function () {
        if (this._busy) { return; }
        vibrate('soft');

        if (this.ready && getQuestions()) {
            router.push({ uri: 'pages/play/index' });
            return;
        }

        var self = this;
        this._busy = true;
        this.startT = '准备题目…';
        this.startBg = BLUE_DIM;

        drawQuestions(function (err, qs) {
            self._busy = false;
            self.startT = '开始刷题';
            self.startBg = BLUE;
            if (err || !qs || !qs.length) {
                self.tip = '题库读取失败，再点一次试试';
                return;
            }
            setQuestions(qs);
            self.ready = 1;
            router.push({ uri: 'pages/play/index' });
        });
    },

    openSet: function () {
        vibrate('soft');
        router.push({ uri: 'pages/settings/index' });
    }
};
