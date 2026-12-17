/**
 * 模型配置存储：`~/.huanyu[-dev]/provider.json`
 *
 * 本期只有模型页读写这份文件，core 不消费它（core 仍读 config.json 注入的 env）。
 * 读时宽松：文件不存在 / JSON 坏 / 顶层形状不对 → 警告并回空结构；单个条目非法就丢掉那一条。
 * 写时整份原子写：临时文件 + rename（同 status.ts 的做法）；写盘成功才更新内存状态。
 * 写操作走串行队列，避免两次保存交错覆盖。
 *
 * 文件内按模型类型分组：共用部分在上（顶层形状、内存态、原子写、排队、按 id 找 / 生成 id / 换整组），
 * 每种类型在下面各成一组，管自己的解析、校验与落盘形状。现在只有大语言模型。
 */
import { mkdir, lstat, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomBytes, randomUUID } from 'node:crypto'
import type {
  LlmProviderEntry,
  LlmProviderEntryInput,
  LlmProviderModel,
  LlmProviderProtocol,
  LlmProviderReasoningEffort,
  ProviderKind,
  ProviderState
} from '@shared/types/config/provider'
import {
  DEFAULT_LLM_CONTEXT_WINDOW,
  DEFAULT_LLM_MAX_TOKENS,
  LLM_PROTOCOLS,
  PROVIDER_KINDS
} from '@shared/types/config/provider'
import type { Result } from '@shared/types/result'
import { errorText } from '@main/utils/error'
import { isRecord } from '@main/utils/input'
import { paths } from '../paths'

export const PROVIDER_VERSION = 1
export const PROVIDER_PATH = join(paths.home, 'provider.json')
const MAX_PROVIDER_BYTES = 1024 * 1024
const WINDOWS_TRANSIENT_RENAME_ERRORS = new Set(['EACCES', 'EBUSY', 'EPERM'])
const WINDOWS_RENAME_RETRY_DELAYS_MS = [20, 40, 80]

/** ====================  共用  ==================== */

export function emptyProvider(): ProviderState {
  return { version: PROVIDER_VERSION, llm: [] }
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** API 地址校验 | 通过返回 null，否则返回给用户看的一句话（保存与拉模型共用） */
export function validateProviderBaseUrl(baseUrl: string): string | null {
  const trimmed = baseUrl.trim()
  if (trimmed === '') return 'API 地址不能为空'
  if (!/^https?:\/\//.test(trimmed)) return 'API 地址必须以 http:// 或 https:// 开头'
  return null
}

async function renameWithRetry(temp: string, target: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await rename(temp, target)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      const delay = WINDOWS_RENAME_RETRY_DELAYS_MS[attempt]
      if (
        process.platform !== 'win32' ||
        !WINDOWS_TRANSIENT_RENAME_ERRORS.has(code) ||
        delay === undefined
      ) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
}

async function writeProviderFile(text: string): Promise<void> {
  await mkdir(dirname(PROVIDER_PATH), { recursive: true })
  const temp = `${PROVIDER_PATH}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, text, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    await renameWithRetry(temp, PROVIDER_PATH)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

let state: ProviderState = emptyProvider()
let loaded = false
let writeChain: Promise<void> = Promise.resolve()

/** 启动时读一次；必须在 `ensureDirs()` 之后调用。无文件 / 读失败都用空结构，不阻塞启动。 */
export async function initProvider(): Promise<void> {
  if (loaded) return
  loaded = true
  try {
    const info = await lstat(PROVIDER_PATH)
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('provider.json 必须是普通文件')
    if (info.size > MAX_PROVIDER_BYTES)
      throw new Error(`provider.json 超过 ${MAX_PROVIDER_BYTES} 字节`)
    const text = await readFile(PROVIDER_PATH, 'utf8')
    state = parseProvider(JSON.parse(text.replace(/^\uFEFF/, '')))
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'ENOENT') console.warn('[provider] 读取失败，使用空配置：', error)
    state = emptyProvider()
  }
}

/** 读全部模型配置（含明文 apiKey，供编辑回填）。 */
export function providerList(): ProviderState {
  return state
}

function findEntry(
  target: ProviderState,
  id: string
): { kind: ProviderKind; index: number } | null {
  for (const kind of PROVIDER_KINDS) {
    const index = target[kind].findIndex((entry) => entry.id === id)
    if (index !== -1) return { kind, index }
  }
  return null
}

function generateId(kind: ProviderKind): string {
  for (;;) {
    const id = `prv-${kind}-${randomBytes(3).toString('hex')}`
    if (findEntry(state, id) === null) return id
  }
}

/** 换掉 kind 那一组，其余类型原样保留 */
function withEntries(
  target: ProviderState,
  kind: ProviderKind,
  entries: ProviderState[ProviderKind]
): ProviderState {
  return {
    version: PROVIDER_VERSION,
    llm: kind === 'llm' ? entries : target.llm
  }
}

/** 整份写盘；写盘成功才更新内存状态。失败返回给用户看的一句话（带动作前缀）。 */
async function commitProviderState(next: ProviderState, actionLabel: string): Promise<Result> {
  try {
    await writeProviderFile(serializeProvider(next))
  } catch (error) {
    return { success: false, error: errorText(actionLabel, error) }
  }
  state = next
  return { success: true, data: undefined }
}

/** 写操作串行排队 | 前一次失败不挡后一次 */
function enqueueWrite(task: () => Promise<Result>): Promise<Result> {
  const result = writeChain.then(task)
  writeChain = result.then(
    () => undefined,
    () => undefined
  )
  return result
}

/** 解析整份 provider.json；顶层坏或版本不认识直接抛，条目级非法丢那一条。 */
export function parseProvider(value: unknown): ProviderState {
  if (!isRecord(value)) throw new Error('provider.json 顶层必须是对象')
  if (value.version !== PROVIDER_VERSION) {
    throw new Error(`provider.json 版本不支持：${String(value.version)}`)
  }
  return {
    version: PROVIDER_VERSION,
    llm: parseLlmEntryList(value.llm, new Set<string>())
  }
}

/** 规范化的整份 JSON；写盘共用这一份。只写已实现的类型，视觉 / 音频不落盘。 */
export function serializeProvider(state: ProviderState): string {
  return `${JSON.stringify({ version: PROVIDER_VERSION, llm: state.llm }, null, 2)}\n`
}

/** ====================  大语言模型  ==================== */

function isLlmProtocol(value: unknown): value is LlmProviderProtocol {
  return typeof value === 'string' && (LLM_PROTOCOLS as readonly string[]).includes(value)
}

function parseLlmReasoningEfforts(value: unknown): LlmProviderReasoningEffort[] {
  if (!Array.isArray(value)) return []
  const efforts: LlmProviderReasoningEffort[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.label !== 'string' || item.label.trim() === '') continue
    if (item.value !== null && typeof item.value !== 'string') continue
    const rawValue = typeof item.value === 'string' ? item.value.trim() : null
    efforts.push({ label: item.label.trim(), value: rawValue === '' ? null : rawValue })
  }
  return efforts
}

function parseLlmModel(value: unknown): LlmProviderModel | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id.trim() === '') return null
  const id = value.id.trim()
  const name = typeof value.name === 'string' && value.name.trim() !== '' ? value.name.trim() : id
  const model: LlmProviderModel = { id, name }
  if (typeof value.alias === 'string' && value.alias.trim() !== '') model.alias = value.alias.trim()
  if (isPositiveNumber(value.contextWindow)) model.contextWindow = value.contextWindow
  if (isPositiveNumber(value.maxTokens)) model.maxTokens = value.maxTokens
  const reasoningEfforts = parseLlmReasoningEfforts(value.reasoningEfforts)
  if (reasoningEfforts.length > 0) model.reasoningEfforts = reasoningEfforts
  return model
}

function parseLlmModels(value: unknown): LlmProviderModel[] {
  if (!Array.isArray(value)) return []
  const models: LlmProviderModel[] = []
  const seen = new Set<string>()
  for (const item of value) {
    const model = parseLlmModel(item)
    if (model === null || seen.has(model.id)) continue
    seen.add(model.id)
    models.push(model)
  }
  return models
}

function parseLlmEntry(value: unknown, seenIds: Set<string>): LlmProviderEntry | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id.trim() === '') return null
  const id = value.id.trim()
  // id 整份文件内唯一：重复的只留第一条
  if (seenIds.has(id)) return null
  if (typeof value.name !== 'string' || value.name.trim() === '') return null
  if (!isLlmProtocol(value.protocol)) return null
  if (typeof value.baseUrl !== 'string' || value.baseUrl.trim() === '') return null
  seenIds.add(id)
  return {
    id,
    name: value.name.trim(),
    protocol: value.protocol,
    baseUrl: value.baseUrl.trim(),
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : '',
    models: parseLlmModels(value.models),
    defaultContextWindow: isPositiveNumber(value.defaultContextWindow)
      ? value.defaultContextWindow
      : DEFAULT_LLM_CONTEXT_WINDOW,
    defaultMaxTokens: isPositiveNumber(value.defaultMaxTokens)
      ? value.defaultMaxTokens
      : DEFAULT_LLM_MAX_TOKENS
  }
}

function parseLlmEntryList(value: unknown, seenIds: Set<string>): LlmProviderEntry[] {
  if (!Array.isArray(value)) return []
  const entries: LlmProviderEntry[] = []
  for (const item of value) {
    const entry = parseLlmEntry(item, seenIds)
    if (entry !== null) entries.push(entry)
  }
  return entries
}

/** 业务校验 | 通过返回 null，否则返回给用户看的一句话 */
function validateLlmEntry(entry: LlmProviderEntryInput): string | null {
  if (entry.name.trim() === '') return '名称不能为空'
  if (!isLlmProtocol(entry.protocol)) return '协议不合法'
  const baseUrlError = validateProviderBaseUrl(entry.baseUrl)
  if (baseUrlError !== null) return baseUrlError
  for (const model of entry.models) {
    if (model.id.trim() === '') return '模型id不合法'
    if (model.contextWindow !== undefined && !isPositiveNumber(model.contextWindow)) {
      return '模型上下文窗口不合法'
    }
    if (model.maxTokens !== undefined && !isPositiveNumber(model.maxTokens)) {
      return '模型最大输出不合法'
    }
    if (model.reasoningEfforts !== undefined) {
      if (!Array.isArray(model.reasoningEfforts)) return '思考强度不合法'
      for (const effort of model.reasoningEfforts) {
        if (typeof effort.label !== 'string' || effort.label.trim() === '') {
          return '思考强度显示名不能为空'
        }
        if (effort.value !== null && typeof effort.value !== 'string') {
          return '思考强度发送值不合法'
        }
      }
    }
  }
  if (!isPositiveNumber(entry.defaultContextWindow)) return '默认上下文窗口不合法'
  if (!isPositiveNumber(entry.defaultMaxTokens)) return '默认最大输出不合法'
  return null
}

function normalizeLlmModel(model: LlmProviderModel): LlmProviderModel {
  const id = model.id.trim()
  const name = model.name.trim() === '' ? id : model.name.trim()
  const normalized: LlmProviderModel = { id, name }
  if (model.alias !== undefined && model.alias.trim() !== '') normalized.alias = model.alias.trim()
  if (model.contextWindow !== undefined) normalized.contextWindow = model.contextWindow
  if (model.maxTokens !== undefined) normalized.maxTokens = model.maxTokens
  if (model.reasoningEfforts !== undefined) {
    const efforts = model.reasoningEfforts.map((effort) => {
      const value = effort.value === null ? null : effort.value.trim()
      return { label: effort.label.trim(), value: value === '' ? null : value }
    })
    // 空列表 = 不支持思考强度，不写字段
    if (efforts.length > 0) normalized.reasoningEfforts = efforts
  }
  return normalized
}

/** 把保存入参落成一条（字段齐全、已去掉首尾空白）| id 由调用方先定好 */
function toLlmEntry(id: string, entry: LlmProviderEntryInput): LlmProviderEntry {
  return {
    id,
    name: entry.name.trim(),
    protocol: entry.protocol,
    baseUrl: entry.baseUrl.trim(),
    apiKey: entry.apiKey,
    models: entry.models.map(normalizeLlmModel),
    defaultContextWindow: entry.defaultContextWindow,
    defaultMaxTokens: entry.defaultMaxTokens
  }
}

/**
 * 保存一条配置：按 id 替换或新增（id 为空 = 新增，生成 `prv-<kind>-<随机串>`）。
 * 校验失败不写盘；写盘成功才更新内存状态。
 */
export function providerSave(kind: ProviderKind, entry: LlmProviderEntryInput): Promise<Result> {
  const invalid = validateLlmEntry(entry)
  if (invalid !== null) return Promise.resolve({ success: false, error: invalid })

  return enqueueWrite(async (): Promise<Result> => {
    const id = entry.id === null || entry.id.trim() === '' ? null : entry.id.trim()
    const existing = id === null ? null : findEntry(state, id)
    // id 整份文件内唯一：撞上别的分类里的条目就拒绝
    if (existing !== null && existing.kind !== kind) {
      return { success: false, error: '配置id已存在' }
    }
    const savedId = id ?? generateId(kind)
    const saved = toLlmEntry(savedId, entry)
    const next =
      existing === null
        ? withEntries(state, kind, [...state[kind], saved])
        : withEntries(
            state,
            existing.kind,
            state[existing.kind].map((item, index) => (index === existing.index ? saved : item))
          )
    return commitProviderState(next, '保存模型配置')
  })
}

/** 按 id 删除一条配置；id 不存在算业务失败，不静默成功。 */
export function providerDelete(id: string): Promise<Result> {
  const trimmed = id.trim()
  if (trimmed === '') return Promise.resolve({ success: false, error: '配置id不合法' })

  return enqueueWrite(async (): Promise<Result> => {
    const existing = findEntry(state, trimmed)
    if (existing === null) return { success: false, error: '配置不存在' }
    const entries = state[existing.kind].filter((item) => item.id !== trimmed)
    return commitProviderState(withEntries(state, existing.kind, entries), '删除模型配置')
  })
}
