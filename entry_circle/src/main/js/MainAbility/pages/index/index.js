import router from '@system.router';
import { LEVELS } from '../../common/bank';
import { vibrate } from '../../common/util';
import { setLevel } from '../../common/session';

export default {
    data: {
        n1: '基础', n2: '进阶', n3: '竞赛', n4: '全覆盖',
        s1: '★', s2: '★★', s3: '★★★', s4: '★★★★',
        m1: '', m2: '', m3: '', m4: '',
        sel1: '', sel2: '', sel3: '', sel4: '',
        hint: '选择一个难度开始',
        blink: 0
    },

    onInit: function () {
        this.fillMeta();
    },

    onShow: function () {
        this.clearSel();
        this.startBlink();
    },

    onHide: function () {
        this.stopBlink();
    },

    onDestroy: function () {
        this.stopBlink();
    },

    fillMeta: function () {
        var b = LEVELS.b, a = LEVELS.a, c = LEVELS.c, f = LEVELS.f;
        this.m1 = b.perRound + ' 题 · ' + b.time + ' 秒/题';
        this.m2 = a.perRound + ' 题 · ' + a.time + ' 秒/题';
        this.m3 = c.perRound + ' 题 · ' + c.time + ' 秒/题';
        this.m4 = f.perRound + ' 题 · ' + f.time + ' 秒/题';
    },

    /* 星星闪烁：纯改变文字（★/☆），不依赖 CSS 动画，最稳 */
    startBlink: function () {
        var self = this;
        if (this._t) { return; }
        this._t = setInterval(function () {
            self.blink = self.blink ? 0 : 1;
            var on = self.blink === 1;
            self.s1 = on ? '★' : '☆';
            self.s2 = on ? '★★' : '☆★';
            self.s3 = on ? '★★★' : '☆★★';
            self.s4 = on ? '★★★★' : '☆★★★';
        }, 650);
    },

    stopBlink: function () {
        if (this._t) {
            clearInterval(this._t);
            this._t = null;
        }
    },

    clearSel: function () {
        this.sel1 = '';
        this.sel2 = '';
        this.sel3 = '';
        this.sel4 = '';
        this.hint = '选择一个难度开始';
    },

    pick: function (key) {
        if (this._busy) { return; }
        this._busy = true;
        this.stopBlink();

        this.sel1 = '';
        this.sel2 = '';
        this.sel3 = '';
        this.sel4 = '';
        if (key === 'b') { this.sel1 = 'sel'; }
        if (key === 'a') { this.sel2 = 'sel'; }
        if (key === 'c') { this.sel3 = 'sel'; }
        if (key === 'f') { this.sel4 = 'sel'; }

        var lv = LEVELS[key] || LEVELS.b;
        this.hint = '正在载入「' + lv.name + '」题库…';
        vibrate('soft');

        setLevel(key);
        setTimeout(function () {
            router.push({ uri: 'pages/play/index' });
        }, 200);
    }
};
