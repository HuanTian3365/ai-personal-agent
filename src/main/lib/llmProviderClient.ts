/**
 * 大语言模型协议客户端：按协议拉模型列表、发极短请求测试模型
 *
 * 只跑在 main 进程：apiKey 不进 renderer 的请求逻辑。
 * 发请求 / 读 body / 解析 JSON / 取服务商原话都在 `@main/utils/http`（与模型类型无关），
 * 这里只留「每个协议怎么拼 URL、请求头、测试请求体」。
 * 协议依据（V7 §4.3）：
 * - openai-completions: GET {baseUrl}/models；POST {baseUrl}/chat/completions + Authorization: Bearer
 * - openai-responses: GET {baseUrl}/models；POST {baseUrl}/responses（input + max_output_tokens）+ Authorization: Bearer
 * - anthropic-messages: GET {baseUrl}/v1/models；POST {baseUrl}/v1/messages + x-api-key + anthropic-version: 2023-06-01
 *   （官方文档 https://platform.claude.com/docs/en/api/models/list 核实：返回 data[].id / display_name）
 */
import type { LlmProviderProtocol } from '@shared/types/config/provider'
import type { LlmModelCandidate } from '@shared/types/ipcContract'
import type { Result } from '@shared/types/result'
import { parseJsonText, providerHttpError, requestProviderText } from '@main/utils/http'
import { isRecord } from '@main/utils/input'

/** 拉模型列表超时（ms） */
const FETCH_MODELS_TIMEOUT_MS = 15000
/** 测试此模型超时（ms） */
const TEST_MODEL_TIMEOUT_MS = 30000
/** Anthropic 要求带版本头；固定用当前公开版本 */
const ANTHROPIC_VERSION = '2023-06-01'

export interface LlmFetchModelsInput {
  protocol: LlmProviderProtocol
  baseUrl: string
  apiKey: string
}

export interface LlmTestModelInput {
  protocol: LlmProviderProtocol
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
 * 新增协议时 Record<LlmProviderProtocol, ...> 会要求在这里补一份。
 */
interface LlmProtocolAdapter {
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

/** openai-completions 拉模型地址 | {baseUrl}/models */
function buildCompletionsModelsUrl(baseUrl: string): string {
  return `${normalizeBaseUrl(baseUrl)}/models`
}

/** openai-completions 测试请求 | POST {baseUrl}/chat/completions */
function buildCompletionsTestRequest(baseUrl: string, modelId: string): TestRequestSpec {
  return {
    url: `${normalizeBaseUrl(baseUrl)}/chat/completions`,
    body: { model: modelId, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }
  }
}

/** openai-responses 拉模型地址 | {baseUrl}/models */
function buildResponsesModelsUrl(baseUrl: string): string {
  return `${normalizeBaseUrl(baseUrl)}/models`
}

/** openai-responses 测试请求 | POST {baseUrl}/responses（input + max_output_tokens） */
function buildResponsesTestRequest(baseUrl: string, modelId: string): TestRequestSpec {
  return {
    url: `${normalizeBaseUrl(baseUrl)}/responses`,
    body: { model: modelId, input: 'hi', max_output_tokens: 16 }
  }
}

/** anthropic 的 API 根 | 用户已经写到 /v1 就不重复加 */
function anthropicApiBase(baseUrl: string): string {
  const base = normalizeBaseUrl(baseUrl)
  return /\/v1$/.test(base) ? base : `${base}/v1`
}

/** anthropic-messages 拉模型地址 | {baseUrl}/v1/models */
function buildAnthropicModelsUrl(baseUrl: string): string {
  return `${anthropicApiBase(baseUrl)}/models`
}

/** anthropic-messages 测试请求 | POST {baseUrl}/v1/messages（max_tokens 必填） */
function buildAnthropicTestRequest(baseUrl: string, modelId: string): TestRequestSpec {
  return {
    url: `${anthropicApiBase(baseUrl)}/messages`,
    body: { model: modelId, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
  }
}

/** anthropic-messages 鉴权头 | x-api-key + anthropic-version；apiKey 为空不带鉴权头 */
function buildAnthropicHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'anthropic-version': ANTHROPIC_VERSION
  }
  const key = apiKey.trim()
  if (key !== '') headers['x-api-key'] = key
  return headers
}

/** 协议适配表 | 新增协议时 typecheck 会要求在这里补一份 */
const LLM_PROTOCOL_ADAPTERS: Record<LlmProviderProtocol, LlmProtocolAdapter> = {
  'openai-completions': {
    buildModelsUrl: buildCompletionsModelsUrl,
    buildTestRequest: buildCompletionsTestRequest,
    buildHeaders: buildBearerHeaders
  },
  'openai-responses': {
    buildModelsUrl: buildResponsesModelsUrl,
    buildTestRequest: buildResponsesTestRequest,
    buildHeaders: buildBearerHeaders
  },
  'anthropic-messages': {
    buildModelsUrl: buildAnthropicModelsUrl,
    buildTestRequest: buildAnthropicTestRequest,
    buildHeaders: buildAnthropicHeaders
  }
}

/** 解析模型列表响应：取 data[].id，name 优先 display_name，没有用 id；按 id 去重 */
function parseModelsPayload(payload: unknown): LlmModelCandidate[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return null
  const models: LlmModelCandidate[] = []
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
export async function fetchLlmModels(
  input: LlmFetchModelsInput
): Promise<Result<LlmModelCandidate[]>> {
  const adapter = LLM_PROTOCOL_ADAPTERS[input.protocol]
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
export async function testLlmModel(
  input: LlmTestModelInput
): Promise<Result<{ latencyMs: number }>> {
  const adapter = LLM_PROTOCOL_ADAPTERS[input.protocol]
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
