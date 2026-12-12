/**
 * 会话数据：本局对战结果在页面间传递
 *
 * Lite Wearable 的 router 参数不适合传大对象（结算含全部答题记录），
 * 这里用一个模块级单例承载，play 页写入、result 页读取。
 */

let lastResult = null;

export function setResult(result) {
  lastResult = result;
}

export function getResult() {
  return lastResult;
}

export function clearResult() {
  lastResult = null;
}
