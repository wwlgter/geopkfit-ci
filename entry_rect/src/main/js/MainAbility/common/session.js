/** 跨页传参（同一次运行内有效，纯内存）
 *  不用 router params：Lite 上取参方式不稳，直接内存传更可靠
 */
var levelKey = 'b';
var lastResult = null;

export function setLevel(k) { levelKey = k; }
export function getLevel() { return levelKey; }

export function setResult(r) { lastResult = r; }
export function getResult() { return lastResult; }
export function clearResult() { lastResult = null; }
