import device from '@system.device';
import storage from '@system.storage';

/** 轻震动反馈 */
export function vibrate(type = 'soft') {
  device.vibrate({ type: type, success: () => {}, fail: () => {} });
}

/** 读取本地存储（带默认值） */
export function readValue(key, fallback = '') {
  return new Promise((resolve) => {
    storage.get({
      key: key,
      success: (data) => resolve(data.value === undefined || data.value === '' ? fallback : data.value),
      fail: () => resolve(fallback)
    });
  });
}

/** 写入本地存储 */
export function writeValue(key, value) {
  storage.set({ key: key, value: String(value), success: () => {}, fail: () => {} });
}
