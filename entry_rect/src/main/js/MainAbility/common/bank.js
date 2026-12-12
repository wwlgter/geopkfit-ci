/**
 * 题库加载器：按分片按需读取，避免一次性载入全量题库撑爆手表内存
 *
 * 设计要点：
 *  - rawfile/shards/manifest.json 列出每个难度的分片清单
 *  - 每次只把「当前要抽题的难度」的分片读进来，读完即用，用完丢弃
 *  - 题目结构（紧凑键）：i=id l=难度 s=题干 o=选项 a=答案 k=知识点 m=材料 e=解析 u=出处 g=配图指纹
 */

import systemFile from '@system.file';

/** 难度键：b=基础 a=进阶 c=竞赛（fullcover 为混合档，无独立分片） */
export const LEVEL_KEYS = ['b', 'a', 'c'];

/** 难度元信息：与原版 config.js 对齐 */
export const LEVELS = {
  b: {
    key: 'b', name: '基础', desc: '课本主干概念与读图判读',
    perRound: 15, score: 10, defaultTime: 15, stars: 1
  },
  a: {
    key: 'a', name: '进阶', desc: '对标近年高考真题，材料+多步推理',
    perRound: 10, score: 15, defaultTime: 25, stars: 2
  },
  c: {
    key: 'c', name: '竞赛', desc: '地理奥林匹克竞赛，定量计算与综合推理',
    perRound: 5, score: 30, defaultTime: 35, stars: 3
  },
  f: {
    key: 'f', name: '全覆盖', desc: '三档题库混合抽取，固定 11 题',
    perRound: 11, score: 15, defaultTime: 18, stars: 4, fixed: true
  }
};

/** 选星界面展示的四档 */
export const PICK_LEVELS = ['b', 'a', 'c', 'f'];

const MANIFEST_PATH = 'shards/manifest.json';

/** 读取 rawfile 下的文本资源（Lite 实测：file.get 取长度 + 4096 字节串行分块） */
function readRaw(path) {
  return new Promise((resolve, reject) => {
    const uri = 'internal://app/rawfile/' + path;
    const CHUNK = 4096;
    systemFile.get({
      uri: uri,
      success: (meta) => {
        const len = Number(meta && meta.length) || 0;
        const count = Math.ceil(len / CHUNK);
        if (count <= 0) { resolve(''); return; }
        let text = '';
        let idx = 0;
        const step = () => {
          if (idx >= count) { resolve(text); return; }
          systemFile.readText({
            uri: uri,
            position: idx * CHUNK,
            length: CHUNK,
            success: (d) => {
              text += (d && d.text) ? d.text : '';
              idx++;
              step();
            },
            fail: (_d, code) => {
              if (idx === 0) {
                reject(new Error('读取失败 ' + uri + ' code=' + code));
              } else {
                idx++;
                step();
              }
            }
          });
        };
        step();
      },
      fail: (_meta, code) => {
        reject(new Error('文件不存在 ' + uri + ' code=' + code));
      }
    });
  });
}

/** manifest 缓存，避免重复 IO */
let manifestCache = null;

export function loadManifest() {
  if (manifestCache) {
    return Promise.resolve(manifestCache);
  }
  return readRaw(MANIFEST_PATH)
    .then((text) => {
      manifestCache = JSON.parse(text);
      return manifestCache;
    })
    .catch(() => {
      // 兜底：manifest 丢失时给一个空清单，界面会提示题库不可用
      manifestCache = {};
      return manifestCache;
    });
}

/**
 * 读取某个难度的全部分片题目
 * @param {string} level 难度键 b/a/c
 * @returns {Promise<Array>} 题目数组
 */
export function loadLevel(level) {
  return loadManifest()
    .then((manifest) => {
      const shards = manifest[level] || [];
      if (!shards.length) {
        return [];
      }
      return Promise.all(shards.map((s) => readRaw('shards/' + s.f)))
        .then((texts) => {
          const all = [];
          for (let i = 0; i < texts.length; i++) {
            try {
              const arr = JSON.parse(texts[i]);
              for (let j = 0; j < arr.length; j++) {
                all.push(arr[j]);
              }
            } catch (e) {
              console.warn('[bank] 分片解析失败: ' + shards[i].f);
            }
          }
          return all;
        });
    })
    .catch((err) => {
      console.warn('[bank] 载入失败: ' + err.message);
      return [];
    });
}

/**
 * 读取全部分片（用于「全覆盖」混合档）
 */
export function loadAll() {
  return Promise.all(LEVEL_KEYS.map(loadLevel)).then((lists) => {
    const all = [];
    for (let i = 0; i < lists.length; i++) {
      for (let j = 0; j < lists[i].length; j++) {
        all.push(lists[i][j]);
      }
    }
    return all;
  });
}

/**
 * 按难度抽取题目
 * @param {string} level 难度键，f = 全覆盖（混合三档）
 * @param {number} count 需要抽多少题
 * @param {Array} excludeIds 本局已用过的题目 id，避免重复
 */
export function drawQuestions(level, count, excludeIds) {
  const loader = (level === 'f') ? loadAll : () => loadLevel(level);
  return loader().then((pool) => {
    const used = {};
    if (excludeIds) {
      for (let i = 0; i < excludeIds.length; i++) {
        used[excludeIds[i]] = true;
      }
    }
    const fresh = [];
    for (let i = 0; i < pool.length; i++) {
      if (!used[pool[i].i]) {
        fresh.push(pool[i]);
      }
    }
    const src = fresh.length >= count ? fresh : pool.slice();
    shuffle(src);
    return src.slice(0, Math.min(count, src.length));
  });
}

/** Fisher-Yates 洗牌 */
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

/** 打乱选项顺序，返回 { options, answer } */
export function shuffleOptions(question) {
  const order = [0, 1, 2, 3];
  shuffle(order);
  const options = [];
  for (let i = 0; i < order.length; i++) {
    options.push(question.o[order[i]]);
  }
  return { options: options, answer: order.indexOf(question.a) };
}

/**
 * 配图资源名：题目 g 字段是内容指纹，common/img/fig_<指纹>.png
 *
 * Lite Wearable 的 $media: 引用只支持「文件名」，不支持子目录路径，
 * 因此配图统一放在 common/img/ 目录，引用形式为 /common/img/fig_xxxx.png
 */
export function figureResource(question) {
  if (!question || !question.g) {
    return '';
  }
  return '/common/img/fig_' + question.g + '.png';
}
