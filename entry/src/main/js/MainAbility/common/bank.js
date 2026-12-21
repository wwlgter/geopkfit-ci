/**
 * 题库加载器（全回调式，无 Promise）
 *
 * 题库按「每片 30 题」切成若干分片，每片约 13KB。
 * 一局最多 20 题 → 每片里自然/人文各约 15 题，读 1~2 片就够。
 * 大文件不进 JS 堆（512KB 限制），每次只把需要的几十题拉进来。
 */
import { readRaw, readAll } from './file';
import { getCfg } from './store';

var manifests = {};

/** 读文件并解析 JSON；分块拼接失败时改用整读重试（4KB 切块可能切断中文） */
function readJson(path, cb) {
    readRaw(path, function (err, text) {
        if (!err && text) {
            var v = null;
            try { v = JSON.parse(text); } catch (e) { v = null; }
            if (v !== null) { cb(null, v); return; }
        }
        readAll(path, function (err2, text2) {
            if (err2 || !text2) { cb(err2 || -1, null); return; }
            var v2 = null;
            try { v2 = JSON.parse(text2); } catch (e2) { v2 = null; }
            if (v2 === null) { cb(-2, null); return; }
            cb(null, v2);
        });
    });
}

function randInt(n) {
    return Math.floor(Math.random() * n);
}

function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
        var j = randInt(i + 1);
        var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

/** 表盘屏幕小：超长文字先截断，避免撑破固定高度而重叠 */
function clip(s, n) {
    s = (s === null || s === undefined) ? '' : ('' + s);
    if (s.length <= n) { return s; }
    return s.substring(0, n - 1) + '…';
}

/** 选项随机重排，并同步正确答案下标 */
function normalize(q) {
    var opts = q.o;
    var ans = q.a;
    var order = [];
    var i;
    for (i = 0; i < opts.length; i++) { order.push(i); }
    order = shuffle(order);

    var newOpts = [];
    var newAns = 0;
    for (i = 0; i < order.length; i++) {
        newOpts.push(clip(opts[order[i]], 20));
        if (order[i] === ans) { newAns = i; }
    }
    return {
        stem: clip(q.s, 66),
        options: newOpts,
        answer: newAns,
        material: clip(q.m || '', 40),
        explain: clip(q.e || '', 120),
        knowledge: clip(q.k || '', 8),
        tag: (q.g === '人文') ? '人文' : '自然'
    };
}

/**
 * 从题池里挑一局：自然 / 人文各一半，某一类不够时用另一类补
 */
function pickBalanced(pool, need) {
    var nat = [];
    var hum = [];
    var i;
    for (i = 0; i < pool.length; i++) {
        var q = pool[i];
        if (!q || !q.o || q.o.length < 4) { continue; }
        if (q.g === '人文') { hum.push(q); } else { nat.push(q); }
    }
    nat = shuffle(nat);
    hum = shuffle(hum);

    var half = Math.floor(need / 2);
    var out = [];
    for (i = 0; i < half && i < nat.length; i++) { out.push(nat[i]); }
    for (i = 0; i < (need - half) && i < hum.length; i++) { out.push(hum[i]); }
    for (i = half; i < nat.length && out.length < need; i++) { out.push(nat[i]); }
    for (i = (need - half); i < hum.length && out.length < need; i++) { out.push(hum[i]); }
    return shuffle(out);
}

function loadManifest(mode, cb) {
    if (manifests[mode]) { cb(null, manifests[mode]); return; }
    readJson('shards/' + mode + '/manifest.json', function (err, m) {
        if (!err && m && m.files && m.files.length) {
            manifests[mode] = m;
            cb(null, m);
        } else {
            cb(err || -1, null);
        }
    });
}

/**
 * 抽一局题目
 * @param {function} cb cb(errCode, questions[])
 */
export function drawQuestions(cb) {
    var mode = (getCfg().difficulty === 'zk') ? 'zk' : 'gk';
    var need = getCfg().perRound || 10;
    if (need > 30) { need = 30; }

    loadManifest(mode, function (err, m) {
        if (err || !m) { cb(-1, null); return; }

        var files = m.files;
        var start = randInt(files.length);
        var pool = [];
        var i = 0;
        var guard = 0;

        function finish() {
            if (!pool.length) { cb(-2, null); return; }
            var picked = pickBalanced(pool, need);
            pool = null;
            if (!picked.length) { cb(-3, null); return; }
            var out = [];
            for (var k = 0; k < picked.length; k++) {
                out.push(normalize(picked[k]));
            }
            cb(null, out);
        }

        function step() {
            if (pool.length >= need || i >= files.length || guard > 3) {
                finish();
                return;
            }
            guard++;
            var f = files[(start + i) % files.length].f;
            i++;
            readJson('shards/' + mode + '/' + f, function (e, arr) {
                if (!e && arr && arr.length) {
                    for (var k = 0; k < arr.length; k++) { pool.push(arr[k]); }
                }
                step();
            });
        }

        step();
    });
}
