/**
 * 模型协议客户端：按协议拉模型列表（D 步再加「测试此模型」）
 *
 * 只跑在 main 进程：apiKey 不进 renderer 的请求逻辑。
 * 协议依据（V4 §4.3）：
 * - openai-completions / openai-responses: GET {baseUrl}/models + Authorization: Bearer
 * - anthropic-messages: GET {baseUrl}/v1/models + x-api-key + anthropic-version: 2023-06-01
 *   （官方文档 https://platform.claude.com/docs/en/api/models/list 核实：返回 data[].id / display_name）
 */
import type { ProviderProtocol } from '@shared/types/config/provider'
import type { ProviderModelCandidate } from '@shared/types/ipcContract'
import type { Result } from '@shared/types/result'

/** 拉模型列表超时（ms） */
const FETCH_MODELS_TIMEOUT_MS = 15000
/** Anthropic 要求带版本头；固定用当前公开版本 */
const ANTHROPIC_VERSION = '2023-06-01'

export interface FetchModelsInput {
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 拼拉模型列表的 URL | 去尾部斜杠；Anthropic 已带 /v1 结尾就不重复加 */
function buildModelsUrl(protocol: ProviderProtocol, baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (protocol === 'anthropic-messages') {
    return /\/v1$/.test(base) ? `${base}/models` : `${base}/v1/models`
  }
  return `${base}/models`
}

function buildHeaders(protocol: ProviderProtocol, apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const key = apiKey.trim()
  if (protocol === 'anthropic-messages') {
    // apiKey 为空时不带鉴权头；版本头仍然要带
    headers['anthropic-version'] = ANTHROPIC_VERSION
    if (key !== '') headers['x-api-key'] = key
  } else if (key !== '') {
    headers.Authorization = `Bearer ${key}`
  }
  return headers
}

/**
 * 服务商返回的错误原话（V5 §4.4）| 原样展示：不改写、不加前缀、不截断
 *
 * 优先取响应 JSON 里的 error.message（或 error 字符串 / message）——那是服务商的原话；
 * 没有 JSON 就直接用原始响应体全文。返回 null 表示响应体为空、没有可展示的原话。
 */
function extractProviderError(text: string): string | null {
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

/** 解析模型列表响应：取 data[].id，name 优先 display_name，没有用 id；按 id 去重 */
function parseModelsPayload(payload: unknown): ProviderModelCandidate[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return null
  const models: ProviderModelCandidate[] = []
  const seen = new Set<string>()
  for (const item of payload.data) {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.trim() === '') continue
    const id = item.id.trim()
    if (seen.has(id)) continue
    seen.add(id)
    const displayName =
      typeof item.display_name === 'string' && item.display_name.trim() !== ''
        ? item.display_name.trim()
        : id
    models.push({ id, name: displayName })
  }
  return models
}

/** 按协议拉模型列表 | 不落盘；失败带原因给界面 */
export async function fetchProviderModels(
  input: FetchModelsInput
): Promise<Result<ProviderModelCandidate[]>> {
  const url = buildModelsUrl(input.protocol, input.baseUrl)
  const headers = buildHeaders(input.protocol, input.apiKey)

  let response: Response
  let text: string
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(FETCH_MODELS_TIMEOUT_MS)
    })
    text = await response.text()
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return {
        success: false,
        error: `获取模型超时（${FETCH_MODELS_TIMEOUT_MS / 1000} 秒）`
      }
    }
    const message = error instanceof Error ? error.message : String(error)
    return { success: false, error: `获取模型失败：${message}` }
  }

  if (!response.ok) {
    // 服务商错误原样展示：不改写、不加前缀、不截断
    const providerError = extractProviderError(text)
    if (providerError !== null) return { success: false, error: providerError }
    // 响应体为空：服务商没给任何原话，只能报状态码
    return { success: false, error: `获取模型失败：HTTP ${response.status}` }
  }

  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    return { success: false, error: '获取模型失败：响应不是合法 JSON' }
  }

  const models = parseModelsPayload(payload)
  if (models === null) {
    return { success: false, error: '获取模型失败：响应缺少 data 列表' }
  }
  return { success: true, data: models }
}
