/**
 * 模型协议客户端：按协议拉模型列表、发极短请求测试模型
 *
 * 只跑在 main 进程：apiKey 不进 renderer 的请求逻辑。
 * 协议依据（V7 §4.3）：
 * - openai-completions: GET {baseUrl}/models；POST {baseUrl}/chat/completions + Authorization: Bearer
 * - openai-responses: GET {baseUrl}/models；POST {baseUrl}/responses（input + max_output_tokens）+ Authorization: Bearer
 * - anthropic-messages: GET {baseUrl}/v1/models；POST {baseUrl}/v1/messages + x-api-key + anthropic-version: 2023-06-01
 *   （官方文档 https://platform.claude.com/docs/en/api/models/list 核实：返回 data[].id / display_name）
 */
import type { ProviderProtocol } from '@shared/types/config/provider'
import type { ProviderModelCandidate } from '@shared/types/ipcContract'
import type { Result } from '@shared/types/result'
import { isRecord } from '@main/utils/input'

/** 拉模型列表超时（ms） */
const FETCH_MODELS_TIMEOUT_MS = 15000
/** 测试此模型超时（ms） */
const TEST_MODEL_TIMEOUT_MS = 30000
/** Anthropic 要求带版本头；固定用当前公开版本 */
const ANTHROPIC_VERSION = '2023-06-01'

export interface FetchModelsInput {
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
}

export interface TestModelInput {
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
  modelId: string
}

/** 去尾部斜杠 */
function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
}

/** 测试请求的构造结果 */
interface TestRequestSpec {
  /** 请求 URL */
  url: string
  /** JSON 请求体 */
  body: Record<string, unknown>
}

/**
 * 协议适配 | 每个协议一份 URL / 请求头 / 测试请求构造
 *
 * 新增协议时 Record<ProviderProtocol, ...> 会要求在这里补一份。
 */
interface ProtocolAdapter {
  /** 拉模型列表的 URL */
  buildModelsUrl: (baseUrl: string) => string
  /** 测试此模型的极短请求 */
  buildTestRequest: (baseUrl: string, modelId: string) => TestRequestSpec
  /** 请求头（含鉴权与协议版本头）| apiKey 为空时不带鉴权头 */
  buildHeaders: (apiKey: string) => Record<string, string>
}

/** OpenAI 系鉴权头 | Bearer；apiKey 为空不带鉴权头 */
function buildBearerHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const key = apiKey.trim()
  if (key !== '') headers.Authorization = `Bearer ${key}`
  return headers
}

/** openai-completions | 拉模型 {baseUrl}/models；测试 POST {baseUrl}/chat/completions */
function createOpenAiChatAdapter(): ProtocolAdapter {
  return {
    buildModelsUrl: (baseUrl) => `${normalizeBaseUrl(baseUrl)}/models`,
    buildTestRequest: (baseUrl, modelId) => ({
      url: `${normalizeBaseUrl(baseUrl)}/chat/completions`,
      body: { model: modelId, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }
    }),
    buildHeaders: buildBearerHeaders
  }
}

/** openai-responses | 拉模型 {baseUrl}/models；测试 POST {baseUrl}/responses（input + max_output_tokens） */
function createOpenAiResponsesAdapter(): ProtocolAdapter {
  return {
    buildModelsUrl: (baseUrl) => `${normalizeBaseUrl(baseUrl)}/models`,
    buildTestRequest: (baseUrl, modelId) => ({
      url: `${normalizeBaseUrl(baseUrl)}/responses`,
      body: { model: modelId, input: 'hi', max_output_tokens: 16 }
    }),
    buildHeaders: buildBearerHeaders
  }
}

/** anthropic-messages | 拉模型 {baseUrl}/v1/models；测试 POST {baseUrl}/v1/messages（max_tokens 必填） */
function createAnthropicAdapter(): ProtocolAdapter {
  return {
    buildModelsUrl: (baseUrl) => {
      const base = normalizeBaseUrl(baseUrl)
      return /\/v1$/.test(base) ? `${base}/models` : `${base}/v1/models`
    },
    buildTestRequest: (baseUrl, modelId) => {
      const base = normalizeBaseUrl(baseUrl)
      const apiBase = /\/v1$/.test(base) ? base : `${base}/v1`
      return {
        url: `${apiBase}/messages`,
        body: { model: modelId, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
      }
    },
    buildHeaders: (apiKey) => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'anthropic-version': ANTHROPIC_VERSION
      }
      const key = apiKey.trim()
      if (key !== '') headers['x-api-key'] = key
      return headers
    }
  }
}

/** 协议适配表 | 新增协议时 typecheck 会要求在这里补一份 */
const PROTOCOL_ADAPTERS: Record<ProviderProtocol, ProtocolAdapter> = {
  'openai-completions': createOpenAiChatAdapter(),
  'openai-responses': createOpenAiResponsesAdapter(),
  'anthropic-messages': createAnthropicAdapter()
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

/** 发请求并读完整响应体 | 超时 / 网络不通用我们自己的文案（带动作前缀） */
interface ProviderTextResponse {
  ok: true
  status: number
  text: string
}
interface ProviderTextError {
  ok: false
  error: string
}

/**
 * 发请求并读完响应体 | 非 2xx 也算 ok（交给调用方原样展示服务商错误）
 *
 * 超时与网络不通是我们自己的错误，文案 = 动作 + 超时（N 秒）/ 动作 + 失败 + 原始 message。
 */
async function requestProviderText(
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
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: `${actionLabel}失败：${message}` }
  }
  return { ok: true, status: response.status, text }
}

/** 服务商错误（HTTP 非 2xx）原样取出；响应体为空时只报状态码 */
function providerHttpError(status: number, text: string, actionLabel: string): string {
  const providerError = extractProviderError(text)
  if (providerError !== null) return providerError
  return `${actionLabel}失败：HTTP ${status}`
}

/** 把响应体当 JSON 解析 | 不合法返回 null */
function parseJsonText(text: string): { ok: true; payload: unknown } | { ok: false } {
  try {
    return { ok: true, payload: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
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
  const adapter = PROTOCOL_ADAPTERS[input.protocol]
  const request = await requestProviderText(
    adapter.buildModelsUrl(input.baseUrl),
    { method: 'GET', headers: adapter.buildHeaders(input.apiKey) },
    FETCH_MODELS_TIMEOUT_MS,
    '获取模型'
  )
  if (!request.ok) return { success: false, error: request.error }
  if (request.status < 200 || request.status >= 300) {
    return { success: false, error: providerHttpError(request.status, request.text, '获取模型') }
  }

  const parsed = parseJsonText(request.text)
  if (!parsed.ok) return { success: false, error: '获取模型失败：响应不是合法 JSON' }
  const models = parseModelsPayload(parsed.payload)
  if (models === null) {
    return { success: false, error: '获取模型失败：响应缺少 data 列表' }
  }
  return { success: true, data: models }
}

/**
 * 按协议发一条极短请求测试模型 | 成功返回延迟（ms）
 *
 * 延迟 = 发起请求 → 读完响应体的毫秒数，取整；
 * 服务商错误原样返回（V5 §4.4），超时 / 网络不通 / 响应不是合法 JSON 用我们自己的文案。
 */
export async function testProviderModel(
  input: TestModelInput
): Promise<Result<{ latencyMs: number }>> {
  const adapter = PROTOCOL_ADAPTERS[input.protocol]
  const { url, body } = adapter.buildTestRequest(input.baseUrl, input.modelId)
  const headers = { ...adapter.buildHeaders(input.apiKey), 'content-type': 'application/json' }

  const startedAt = performance.now()
  const request = await requestProviderText(
    url,
    { method: 'POST', headers, body: JSON.stringify(body) },
    TEST_MODEL_TIMEOUT_MS,
    '测试'
  )
  if (!request.ok) return { success: false, error: request.error }
  const latencyMs = Math.round(performance.now() - startedAt)

  if (request.status < 200 || request.status >= 300) {
    return { success: false, error: providerHttpError(request.status, request.text, '测试') }
  }
  if (!parseJsonText(request.text).ok) {
    return { success: false, error: '测试失败：响应不是合法 JSON' }
  }
  return { success: true, data: { latencyMs } }
}
