/**
 * 总设置：读写本地 storage、即时生效
 * 对应原版 js/settings.js 的手表端精简版
 */

import storage from '@system.storage';

const KEY = 'geo-pk-settings-v1';

const DEFAULTS = {
  rounds: 3,          // 比赛轮数 1 ~ 5
  players: ['玩家一', '玩家二'],
  time: { b: 15, a: 25, c: 35 },   // 各难度答题时间（秒）
  feedbackSeconds: 1,  // 答题反馈停留时长
  vibrateOnAnswer: true,
  autoNext: true
};

let state = null;

function clone(o) {
  const r = {};
  for (const k in o) {
    if (Object.prototype.hasOwnProperty.call(o, k)) {
      r[k] = typeof o[k] === 'object' ? clone(o[k]) : o[k];
    }
  }
  return r;
}

/** 读取设置（带默认值），首次调用走 storage */
export function get() {
  if (state) {
    return state;
  }
  return new Promise((resolve) => {
    storage.get({
      key: KEY,
      success: (data) => {
        try {
          const parsed = data.value ? JSON.parse(data.value) : {};
          state = merge(DEFAULTS, parsed);
        } catch (e) {
          state = clone(DEFAULTS);
        }
        resolve(state);
      },
      fail: () => {
        state = clone(DEFAULTS);
        resolve(state);
      }
    });
  });
}

/** 合并：已存值覆盖默认值 */
function merge(base, over) {
  const r = clone(base);
  if (!over || typeof over !== 'object') {
    return r;
  }
  for (const k in over) {
    if (!Object.prototype.hasOwnProperty.call(over, k)) {
      continue;
    }
    if (typeof r[k] === 'object' && r[k] !== null && typeof over[k] === 'object') {
      r[k] = merge(r[k], over[k]);
    } else if (over[k] !== undefined && over[k] !== null) {
      r[k] = over[k];
    }
  }
  return r;
}

/** 写入设置 */
export function save(patch) {
  return get().then((cur) => {
    const next = merge(cur, patch || {});
    state = next;
    storage.set({
      key: KEY,
      value: JSON.stringify(next),
      success: () => {},
      fail: () => {}
    });
    return next;
  });
}

/** 某难度的答题时间 */
export function timeFor(level) {
  const s = state || DEFAULTS;
  return s.time[level] || DEFAULTS.time[level] || 15;
}
