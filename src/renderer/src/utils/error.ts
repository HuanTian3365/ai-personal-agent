/**
 * 错误文案 | 把 catch 到的异常转成一句能直接显示的话
 *
 * 只取异常自身的 message：IPC invoke reject 时，message 就是 main 侧带回来的原因。
 * 「哪一步失败」的前缀由调用方补；业务失败（`Result.success === false`）自己带文案，不走这里。
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
