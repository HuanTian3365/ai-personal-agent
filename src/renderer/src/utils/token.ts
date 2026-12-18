/**
 * token 的格式化与解析 | 两套进位，别互相替用
 *
 * - 用量 `formatTokenCount`：按 1000 进位、带 ` tok` 后缀（1.5K tok），给聊天页显示这轮花了多少
 * - 限额 `parseTokenLimit` / `formatTokenLimit`：按 1024 进位、不带后缀（1K = 1024、1M = 1048576），
 *   给模型配置的上下文窗口 / 最大输出
 *
 * 限额输入支持纯数字或带 K / M 单位（大小写不敏感，可带小数）；留空 = 用默认 / 继承；
 * 非法（乱写、0、负数、结果不是整数）由调用方报错。
 */

// 用量格式化 -> convert为true时自动进位到K/M 否则原样千分位输出 | 不足1000一律用原数
// 例: (1496,true) -> 1.5K tok | (1234567,true) -> 1.2M tok | (1496,false) -> 1,496 tok
export function formatTokenCount(count: number, convert = false): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.round(count) : 0
  // 不自动进位或者不足1000 直接用原数
  if (!convert || safe < 1000) return ` ${withThousands(safe)} tok`
  // 千位取整后会顶到1000K的 直接升到M 免得出现1,000K
  if (Math.round(safe / 1000) >= 1000) return ` ${scale(safe, 1000000, 'M')} tok`
  return ` ${scale(safe, 1000, 'K')} tok`

  // 按单位换算 | 100以下保留一位小数 再大取整
  function scale(value: number, unit: number, suffix: string): string {
    const n = value / unit
    const text = n < 100 ? n.toFixed(1).replace(/\.0$/, '') : withThousands(Math.round(n))
    return text + suffix
  }

  // 整数加千分位 | 1235 -> 1,235
  function withThousands(n: number): string {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }
}

/** 纯数字或带 K / M 单位 | 留空返回 null，非法输入返回 undefined */
export function parseTokenLimit(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const match = /^(\d+(?:\.\d+)?)([km]?)$/i.exec(trimmed)
  if (match === null) return undefined
  const value = Number(match[1])
  const unit = match[2].toLowerCase()
  const multiplier = unit === 'k' ? 1024 : unit === 'm' ? 1048576 : 1
  const tokens = value * multiplier
  if (!Number.isFinite(tokens) || !Number.isSafeInteger(tokens) || tokens <= 0) return undefined
  return tokens
}

/** 数字 → 人类可读 | 能整除 M 显示 xM，能整除 K 显示 xK，否则原数字 */
export function formatTokenLimit(tokens: number): string {
  if (tokens % 1048576 === 0) return `${tokens / 1048576}M`
  if (tokens % 1024 === 0) return `${tokens / 1024}K`
  return String(tokens)
}
