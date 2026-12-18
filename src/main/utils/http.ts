/**
 * 服务商 HTTP 收口：发请求、读完整响应体、解析 JSON、取服务商原话
 *
 * 与模型类型无关：大语言模型 / 视觉 / 音频的客户端都走这里，各自只负责拼 URL、请求头和请求体。
 * 失败文案分两类：服务商错误（HTTP 非 2xx）原样展示服务商原话（V5 §4.4）；
 * 超时 / 网络不通是我们自己的错误，这里给「动作 + 超时（N 秒）」或「动作 + 失败 + 原始 message」。
 */
import { errorText } from './error'
import { isRecord } from './input'

/** 发请求并读完整响应体 | 非 2xx 也算 ok，交给调用方原样展示服务商错误 */
export interface ProviderTextResponse {
  ok: true
  status: number
  text: string
}

/** 请求本身没成功（超时 / 网络不通）| error 已经是能直接显示的一句话 */
export interface ProviderTextError {
  ok: false
  error: string
}

/**
 * 发请求并读完响应体 | 非 2xx 也算 ok（交给调用方原样展示服务商错误）
 *
 * 超时与网络不通用我们自己的文案，文案 = 动作 + 超时（N 秒）/ 动作 + 失败 + 原始 message。
 */
export async function requestProviderText(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  actionLabel: string
): Promise<ProviderTextResponse | ProviderTextError> {
  let response: Response
  let text: string
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
    text = await response.text()
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return { ok: false, error: `${actionLabel}超时（${timeoutMs / 1000} 秒）` }
    }
    return { ok: false, error: errorText(actionLabel, error) }
  }
  return { ok: true, status: response.status, text }
}

/** 把响应体当 JSON 解析 | 不合法返回 ok: false */
export function parseJsonText(text: string): { ok: true; payload: unknown } | { ok: false } {
  try {
    return { ok: true, payload: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
}

/**
 * 服务商返回的错误原话（V5 §4.4）| 原样展示：不改写、不加前缀、不截断
 *
 * 优先取响应 JSON 里的 error.message（或 error 字符串 / message）——那是服务商的原话；
 * 没有 JSON 就直接用原始响应体全文。返回 null 表示响应体为空、没有可展示的原话。
 */
export function extractProviderError(text: string): string | null {
  if (text.trim() === '') return null
  try {
    const parsed: unknown = JSON.parse(text)
    if (isRecord(parsed)) {
      const error = parsed.error
      if (isRecord(error) && typeof error.message === 'string' && error.message !== '') {
        return error.message
      }
      if (typeof error === 'string' && error !== '') {
        return error
      }
      if (typeof parsed.message === 'string' && parsed.message !== '') {
        return parsed.message
      }
    }
  } catch {
    // 不是 JSON 就用原始响应体全文
  }
  return text
}

/** 服务商错误（HTTP 非 2xx）原样取出；响应体为空时只报状态码 */
export function providerHttpError(status: number, text: string, actionLabel: string): string {
  const providerError = extractProviderError(text)
  if (providerError !== null) return providerError
  return `${actionLabel}失败：HTTP ${status}`
}
