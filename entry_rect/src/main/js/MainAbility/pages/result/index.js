import router from '@system.router';
import { getResult, getLevel } from '../../common/session';
import { vibrate } from '../../common/util';

export default {
    data: {
        levelName: '',
        score: 0,
        full: 0,
        correct: 0,
        total: 0,
        acc: 0,
        kpText: ''
    },

    onInit: function () {
        var r = getResult();
        if (!r) {
            this.levelName = '暂无成绩';
            return;
        }
        this.levelName = r.levelName;
        this.score = r.score;
        this.full = r.full;
        this.correct = r.correct;
        this.total = r.total;
        this.acc = r.total ? Math.round(r.correct * 100 / r.total) : 0;

        /* 错题考点汇总（去重，最多 8 个） */
        var seen = {};
        var parts = [];
        var ws = r.wrongs || [];
        for (var i = 0; i < ws.length && parts.length < 8; i++) {
            var k = ws[i].kp || '';
            if (k && !seen[k]) {
                seen[k] = 1;
                parts.push(k);
            }
        }
        this.kpText = parts.join(' · ');
    },

    again: function () {
        vibrate('soft');
        router.replace({ uri: 'pages/play/index' });
    },

    home: function () {
        vibrate('soft');
        router.replace({ uri: 'pages/index/index' });
    }
};
