/**
 * 模型配置存储：`~/.huanyu[-dev]/provider.json`
 *
 * 本期只有模型页读写这份文件，core 不消费它（core 仍读 config.json 注入的 env）。
 * 读时宽松：文件不存在 / JSON 坏 / 顶层形状不对 → 警告并回空结构；单个条目非法就丢掉那一条。
 * 写时整份原子写：临时文件 + rename（同 status.ts 的做法）；写盘成功才更新内存状态。
 * 写操作走串行队列，避免两次保存交错覆盖。
 */
import { mkdir, lstat, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomBytes, randomUUID } from 'node:crypto'
import type {
  ProviderEntry,
  ProviderEntryInput,
  ProviderKind,
  ProviderModel,
  ProviderProtocol,
  ProviderReasoningEffort,
  ProviderState
} from '@shared/types/config/provider'
import {
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_MAX_TOKENS,
  PROVIDER_KINDS,
  PROVIDER_PROTOCOLS
} from '@shared/types/config/provider'
import type { Result } from '@shared/types/result'
import { errorText } from '@main/utils/error'
import { paths } from '../paths'

export const PROVIDER_VERSION = 1
export const PROVIDER_PATH = join(paths.home, 'provider.json')
const MAX_PROVIDER_BYTES = 1024 * 1024
const WINDOWS_TRANSIENT_RENAME_ERRORS = new Set(['EACCES', 'EBUSY', 'EPERM'])
const WINDOWS_RENAME_RETRY_DELAYS_MS = [20, 40, 80]

export function emptyProvider(): ProviderState {
  return { version: PROVIDER_VERSION, llm: [], vision: [], audio: [] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isProviderProtocol(value: unknown): value is ProviderProtocol {
  return typeof value === 'string' && (PROVIDER_PROTOCOLS as readonly string[]).includes(value)
}

/** API 地址校验 | 通过返回 null，否则返回给用户看的一句话（保存与拉模型共用） */
export function validateProviderBaseUrl(baseUrl: string): string | null {
  const trimmed = baseUrl.trim()
  if (trimmed === '') return 'API 地址不能为空'
  if (!/^https?:\/\//.test(trimmed)) return 'API 地址必须以 http:// 或 https:// 开头'
  return null
}

function parseReasoningEfforts(value: unknown): ProviderReasoningEffort[] {
  if (!Array.isArray(value)) return []
  const efforts: ProviderReasoningEffort[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.label !== 'string' || item.label.trim() === '') continue
    if (item.value !== null && typeof item.value !== 'string') continue
    const rawValue = typeof item.value === 'string' ? item.value.trim() : null
    efforts.push({ label: item.label.trim(), value: rawValue === '' ? null : rawValue })
  }
  return efforts
}

function parseModel(value: unknown): ProviderModel | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id.trim() === '') return null
  const id = value.id.trim()
  const name = typeof value.name === 'string' && value.name.trim() !== '' ? value.name.trim() : id
  const model: ProviderModel = { id, name }
  if (typeof value.alias === 'string' && value.alias.trim() !== '') model.alias = value.alias.trim()
  if (isPositiveNumber(value.contextWindow)) model.contextWindow = value.contextWindow
  if (isPositiveNumber(value.maxTokens)) model.maxTokens = value.maxTokens
  const reasoningEfforts = parseReasoningEfforts(value.reasoningEfforts)
  if (reasoningEfforts.length > 0) model.reasoningEfforts = reasoningEfforts
  return model
}

function parseModels(value: unknown): ProviderModel[] {
  if (!Array.isArray(value)) return []
  const models: ProviderModel[] = []
  const seen = new Set<string>()
  for (const item of value) {
    const model = parseModel(item)
    if (model === null || seen.has(model.id)) continue
    seen.add(model.id)
    models.push(model)
  }
  return models
}

function parseEntry(value: unknown, seenIds: Set<string>): ProviderEntry | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id.trim() === '') return null
  const id = value.id.trim()
  // 整份文件内唯一：跨三个数组，重复 id 只留第一条
  if (seenIds.has(id)) return null
  if (typeof value.name !== 'string' || value.name.trim() === '') return null
  if (!isProviderProtocol(value.protocol)) return null
  if (typeof value.baseUrl !== 'string' || value.baseUrl.trim() === '') return null
  seenIds.add(id)
  return {
    id,
    name: value.name.trim(),
    protocol: value.protocol,
    baseUrl: value.baseUrl.trim(),
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : '',
    models: parseModels(value.models),
    defaultContextWindow: isPositiveNumber(value.defaultContextWindow)
      ? value.defaultContextWindow
      : DEFAULT_CONTEXT_WINDOW,
    defaultMaxTokens: isPositiveNumber(value.defaultMaxTokens)
      ? value.defaultMaxTokens
      : DEFAULT_MAX_TOKENS
  }
}

function parseEntryList(value: unknown, seenIds: Set<string>): ProviderEntry[] {
  if (!Array.isArray(value)) return []
  const entries: ProviderEntry[] = []
  for (const item of value) {
    const entry = parseEntry(item, seenIds)
    if (entry !== null) entries.push(entry)
  }
  return entries
}

/** 解析整份 provider.json；顶层坏或版本不认识直接抛，条目级非法丢那一条。 */
export function parseProvider(value: unknown): ProviderState {
  if (!isRecord(value)) throw new Error('provider.json 顶层必须是对象')
  if (value.version !== PROVIDER_VERSION) {
    throw new Error(`provider.json 版本不支持：${String(value.version)}`)
  }
  const seenIds = new Set<string>()
  return {
    version: PROVIDER_VERSION,
    llm: parseEntryList(value.llm, seenIds),
    vision: parseEntryList(value.vision, seenIds),
    audio: parseEntryList(value.audio, seenIds)
  }
}

/** 规范化的整份 JSON；写盘共用这一份。 */
export function serializeProvider(state: ProviderState): string {
  return `${JSON.stringify(
    {
      version: PROVIDER_VERSION,
      llm: state.llm,
      vision: state.vision,
      audio: state.audio
    },
    null,
    2
  )}\n`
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

function generateId(kind: ProviderKind, target: ProviderState): string {
  for (;;) {
    const id = `prv-${kind}-${randomBytes(3).toString('hex')}`
    if (findEntry(target, id) === null) return id
  }
}

function withEntries(
  target: ProviderState,
  kind: ProviderKind,
  entries: ProviderEntry[]
): ProviderState {
  return {
    version: PROVIDER_VERSION,
    llm: kind === 'llm' ? entries : target.llm,
    vision: kind === 'vision' ? entries : target.vision,
    audio: kind === 'audio' ? entries : target.audio
  }
}

/** 业务校验 | 通过返回 null，否则返回给用户看的一句话 */
function validateEntry(entry: ProviderEntryInput): string | null {
  if (entry.name.trim() === '') return '名称不能为空'
  if (!isProviderProtocol(entry.protocol)) return '协议不合法'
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

function normalizeModel(model: ProviderModel): ProviderModel {
  const id = model.id.trim()
  const name = model.name.trim() === '' ? id : model.name.trim()
  const normalized: ProviderModel = { id, name }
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

/**
 * 保存一条配置：按 id 替换或新增（id 为空 = 新增，生成 `prv-<kind>-<随机串>`）。
 * 校验失败不写盘；写盘成功才更新内存状态。
 */
export function providerSave(kind: ProviderKind, entry: ProviderEntryInput): Promise<Result> {
  const invalid = validateEntry(entry)
  if (invalid !== null) return Promise.resolve({ success: false, error: invalid })

  const result = writeChain.then(async (): Promise<Result> => {
    const id = entry.id === null || entry.id.trim() === '' ? null : entry.id.trim()
    const existing = id === null ? null : findEntry(state, id)
    // id 整份文件内唯一：撞上别的分类里的条目就拒绝
    if (existing !== null && existing.kind !== kind) {
      return { success: false, error: '配置id已存在' }
    }
    const savedId = id ?? generateId(kind, state)
    const saved: ProviderEntry = {
      id: savedId,
      name: entry.name.trim(),
      protocol: entry.protocol,
      baseUrl: entry.baseUrl.trim(),
      apiKey: entry.apiKey,
      models: entry.models.map(normalizeModel),
      defaultContextWindow: entry.defaultContextWindow,
      defaultMaxTokens: entry.defaultMaxTokens
    }
    let next: ProviderState
    if (existing !== null) {
      const entries = state[existing.kind].map((item, index) =>
        index === existing.index ? saved : item
      )
      next = withEntries(state, existing.kind, entries)
    } else {
      next = withEntries(state, kind, [...state[kind], saved])
    }
    try {
      await writeProviderFile(serializeProvider(next))
    } catch (error) {
      return { success: false, error: errorText('保存模型配置', error) }
    }
    state = next
    return { success: true, data: undefined }
  })
  writeChain = result.then(
    () => undefined,
    () => undefined
  )
  return result
}

/** 按 id 删除一条配置；id 不存在算业务失败，不静默成功。 */
export function providerDelete(id: string): Promise<Result> {
  const trimmed = id.trim()
  if (trimmed === '') return Promise.resolve({ success: false, error: '配置id不合法' })

  const result = writeChain.then(async (): Promise<Result> => {
    const existing = findEntry(state, trimmed)
    if (existing === null) return { success: false, error: '配置不存在' }
    const entries = state[existing.kind].filter((item) => item.id !== trimmed)
    const next = withEntries(state, existing.kind, entries)
    try {
      await writeProviderFile(serializeProvider(next))
    } catch (error) {
      return { success: false, error: errorText('删除模型配置', error) }
    }
    state = next
    return { success: true, data: undefined }
  })
  writeChain = result.then(
    () => undefined,
    () => undefined
  )
  return result
}
