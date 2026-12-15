/**
 * 相对时间
 *
 * 放: 「距现在多久」算成中文文案 一步到位
 * 不放: 时区/绝对时间格式化 | 任何跟会话/数据库有关的东西
 *
 * 只有中文一种 不做 unit+数值的结构化返回 —— 没有第二个语言要渲染 拆开再拼是多余的
 */

/**
 * 把时间算成侧栏行上那句中文
 *
 * @param at - 被比较的时间点 Unix 毫秒
 * @param now - 现在 Unix 毫秒 由调用方传入 便于纯渲染
 * @returns 刚刚 / N分钟 / N小时 / N天
 */
export function relativeTime(at: number, now: number): string {
  const MINUTE = 60_000
  const HOUR = 3_600_000
  const DAY = 86_400_000
  // 时钟被改过或数据来自未来时差值为负 按 0 处理 显示「刚刚」
  const diff = Math.max(0, now - at)
  if (diff < MINUTE) return '刚刚'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}分钟`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}小时`
  return `${Math.floor(diff / DAY)}天`
}
