/**
 * token 数的解析与人类可读格式化 | 弹窗高级区与模型行共用
 *
 * 输入支持纯数字或带 K / M 单位（大小写不敏感，可带小数）：1K = 1024、1M = 1048576。
 * 留空 = 用默认 / 继承；非法（乱写、0、负数、结果不是整数）由调用方报错。
 */

/** 纯数字或带 K / M 单位 | 留空返回 null，非法输入返回 undefined */
export function parseTokenCount(text: string): number | null | undefined {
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
export function formatTokenCount(tokens: number): string {
  if (tokens % 1048576 === 0) return `${tokens / 1048576}M`
  if (tokens % 1024 === 0) return `${tokens / 1024}K`
  return String(tokens)
}
