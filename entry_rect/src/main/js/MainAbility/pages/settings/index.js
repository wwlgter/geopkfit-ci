import router from '@system.router';
import { getCfg, setPerRound, setExplain, bankTotal } from '../../common/store';
import { vibrate } from '../../common/util';

var SEL_BG = '#2b4a8f';
var IDLE_BG = '#15203a';
var SEL_T = '#ffffff';
var IDLE_T = '#9fb0d4';

export default {
    data: {
        c10: '#15203a',
        c15: '#15203a',
        c20: '#15203a',
        t10: '#9fb0d4',
        t15: '#9fb0d4',
        t20: '#9fb0d4',
        exT: '',
        note: ''
    },

    onInit: function () {
        this.note = '题库共 ' + bankTotal() + ' 题 · 离线可用 · 不含读图题';
    },

    onShow: function () {
        this.paint();
    },

    paint: function () {
        var cfg = getCfg();
        var n = cfg.perRound;

        this.c10 = (n === 10) ? SEL_BG : IDLE_BG;
        this.c15 = (n === 15) ? SEL_BG : IDLE_BG;
        this.c20 = (n === 20) ? SEL_BG : IDLE_BG;

        this.t10 = (n === 10) ? SEL_T : IDLE_T;
        this.t15 = (n === 15) ? SEL_T : IDLE_T;
        this.t20 = (n === 20) ? SEL_T : IDLE_T;

        this.exT = '答完显示解析：' + (cfg.explain === 1 ? '开' : '关');
    },

    setN: function (n) {
        setPerRound(n);
        vibrate('soft');
        this.paint();
    },

    toggleEx: function () {
        setExplain(getCfg().explain === 1 ? 0 : 1);
        vibrate('soft');
        this.paint();
    },

    back: function () {
        vibrate('soft');
        router.back();
    }
};
