import router from '@system.router';
import { getResult, clearResult } from '../../common/session';
import { vibrate } from '../../common/util';

export default {
    data: {
        acc: 0,
        correct: 0,
        total: 0,
        grade: '',
        accW: '0%',
        kpText: ''
    },

    onInit: function () {
        var r = getResult();
        if (!r) {
            this.kpText = '没有成绩数据，回首页重新开始';
            return;
        }
        this.acc = r.acc;
        this.accW = r.acc + '%';
        this.correct = r.correct;
        this.total = r.total;

        if (r.acc >= 90) {
            this.grade = '非常稳';
        } else if (r.acc >= 75) {
            this.grade = '不错';
        } else if (r.acc >= 60) {
            this.grade = '继续加油';
        } else {
            this.grade = '再练一轮';
        }

        var kps = [];
        var seen = {};
        var ws = r.wrongs || [];
        for (var i = 0; i < ws.length; i++) {
            var k = ws[i].kp;
            if (!k || seen[k]) { continue; }
            seen[k] = 1;
            kps.push(k);
            if (kps.length >= 4) { break; }
        }
        if (kps.length) {
            this.kpText = '错题考点：' + kps.join('、');
        }
        clearResult();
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
