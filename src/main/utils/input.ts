/**
 * 入参收口
 *
 * 跨进程传过来的东西一律当不可信 | 类型标注运行时不存在 只能自己判
 */

/** 取对象入参 | 不是对象返回null 由调用处给文案 */
export function objectInput(request: unknown): Record<string, unknown> | null {
  if (request === null || typeof request !== 'object') return null
  return request as Record<string, unknown>
}

/** 是不是普通对象 | null 与数组都不算 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
