/**
 * 题库加载器（全回调式，无 Promise）
 *
 * 体量控制：每档题库切成多个 ~19KB 分片。
 * 一局最多 15 题，而单个分片就有 40 题，所以**只读 1 个随机分片**即可抽够，
 * 不必把整档 1000 题读进内存（512KB heap 扛不住）。
 * "全覆盖"档各读 1 个分片混合。
 */
import { readRaw, readAll } from './file';

/** 四档难度（对齐原版 config.js） */
export var LEVELS = {
    b: { key: 'b', name: '基础', stars: 1, perRound: 15, score: 10, time: 15,
         desc: '课本主干概念与读图判读' },
    a: { key: 'a', name: '进阶', stars: 2, perRound: 10, score: 15, time: 25,
         desc: '对标高考真题 · 材料与推理' },
    c: { key: 'c', name: '竞赛', stars: 3, perRound: 5, score: 30, time: 35,
         desc: '地理奥赛 · 定量计算' },
    f: { key: 'f', name: '全覆盖', stars: 4, perRound: 11, score: 15, time: 18,
         desc: '三档混合 · 综合检验' }
};

export var PICK_ORDER = ['b', 'a', 'c', 'f'];

var manifest = null;

/**
 * 读文件并解析 JSON；分块拼接解析失败时改用整读重试
 * （4KB 按字节切块可能切断中文字符，导致拼出的 JSON 损坏）
 */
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

/** 读取 manifest（缓存） */
export function loadManifest(cb) {
    if (manifest) { cb(null, manifest); return; }
    readJson('shards/manifest.json', function (err, m) {
        if (err || !m) { cb(err || -1, null); return; }
        manifest = m;
        cb(null, m);
    });
}

/** 从某难度里随机挑一个分片文件名（排除已用） */
function pickShardFile(list, used) {
    var avail = [];
    for (var i = 0; i < list.length; i++) {
        var f = list[i].f;
        var dup = false;
        for (var j = 0; j < used.length; j++) { if (used[j] === f) { dup = true; break; } }
        if (!dup) { avail.push(f); }
    }
    if (!avail.length) { return null; }
    return avail[randInt(avail.length)];
}

/** 串行读取多个分片并解析 */
function readShards(files, cb) {
    var out = [];
    var i = 0;
    function next() {
        if (i >= files.length) { cb(null, out); return; }
        (function (f) {
            readJson('shards/' + f, function (err, arr) {
                if (!err && arr && arr.length) { out.push(arr); }
                i++;
                next();
            });
        })(files[i]);
    }
    next();
}

/** 把内部紧凑结构转成页面用的结构，并随机打乱选项 */
function normalize(q) {
    var opts = q.o.slice();
    var ans = q.a;
    // 打乱选项，同时记住正确答案新下标
    var order = [];
    for (var i = 0; i < opts.length; i++) { order.push(i); }
    order = shuffle(order);
    var newOpts = [];
    var newAns = 0;
    for (var j = 0; j < order.length; j++) {
        newOpts.push(opts[order[j]]);
        if (order[j] === ans) { newAns = j; }
    }
    return {
        id: q.i,
        stem: q.s,
        options: newOpts,
        answer: newAns,
        knowledge: q.k || '',
        material: q.m || '',
        explain: q.e || '',
        fig: q.g ? ('/common/img/fig_' + q.g + '.png') : ''
    };
}

/**
 * 抽取一局题目
 * @param {string} levelKey  b/a/c/f
 * @param {function} cb      cb(err, questions[])
 */
export function drawQuestions(levelKey, cb) {
    loadManifest(function (err, m) {
        if (err || !m) { cb(err || -1, null); return; }

        var lv = LEVELS[levelKey] || LEVELS.b;
        var need = lv.perRound;
        var files = [];
        var used = [];

        if (levelKey === 'f') {
            // 三档各取一个分片
            var keys = ['b', 'a', 'c'];
            for (var k = 0; k < keys.length; k++) {
                var list = m[keys[k]] || [];
                var f = pickShardFile(list, used);
                if (f) { files.push(f); used.push(f); }
            }
        } else {
            var lst = m[levelKey] || [];
            var f1 = pickShardFile(lst, used);
            if (f1) { files.push(f1); used.push(f1); }
            // 理论上一个分片 40 题足够；兜底再读一个
            if (lst.length > 1) {
                var f2 = pickShardFile(lst, used);
                if (f2) { files.push(f2); }
            }
        }

        if (!files.length) { cb(-2, null); return; }

        readShards(files, function (e2, shards) {
            if (e2 || !shards.length) { cb(e2 || -3, null); return; }
            var pool = [];
            for (var s = 0; s < shards.length; s++) {
                var arr = shards[s];
                for (var q = 0; q < arr.length; q++) { pool.push(arr[q]); }
            }
            shards = null;

            pool = shuffle(pool);
            var picked = [];
            var seen = {};
            for (var p = 0; p < pool.length && picked.length < need; p++) {
                var item = pool[p];
                if (!item || !item.o || !item.o.length || seen[item.i]) { continue; }
                seen[item.i] = 1;
                picked.push(normalize(item));
            }
            pool = null;
            cb(null, picked);
        });
    });
}
