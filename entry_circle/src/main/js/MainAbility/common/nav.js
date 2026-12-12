/**
 * 手表导航辅助：统一的右滑退出策略
 *
 * 官方推荐「右滑退出应用」。但在多页应用里，直接退出会让用户
 * 一不小心丢失当前对战。因此这里采用分层策略：
 *   - 栈内还有上一页 → 返回上一页
 *   - 已在栈底（首页）→ app.terminate() 退出应用
 *
 * 任何页面右滑最终都能退出，不会卡死。
 */

import app from '@system.app';
import router from '@system.router';

/** 栈内是否还有上一页可返回 */
export function hasPrevious() {
  let has = false;
  try {
    router.getLength({
      success: (data) => {
        // 长度含当前页，>1 说明还有上一页
        has = (data.length || 1) > 1;
      },
      fail: () => { has = false; }
    });
  } catch (e) {
    has = false;
  }
  return has;
}

/**
 * 统一的右滑处理
 * @param {string} fallback 无上一页时的兜底路由（留空则直接退出应用）
 */
export function swipeExit(fallback) {
  if (hasPrevious()) {
    router.back();
    return;
  }
  if (fallback) {
    router.replace({ uri: fallback });
    app.terminate();
    return;
  }
  app.terminate();
}
