/**
 * 模型配置的 IPC 入口
 *
 * 这里只做「入参是不是这个形状」的收窄；业务规则（协议取值、地址格式、模型字段范围）
 * 由存储层 `main/config/file/provider.ts` 维护，拉模型 / 测试模型交给 `main/lib/providerClient.ts`。
 */
import { IPC } from '../../../shared/ipc'
import { providerDelete, providerList, providerSave, validateProviderBaseUrl } from '../../config'
import { fetchProviderModels, testProviderModel } from '@main/lib/providerClient'
import { objectInput } from '@main/utils/input'
import { LLM_PROTOCOLS, PROVIDER_KINDS } from '@shared/types/config/provider'
import type {
  LlmProviderEntryInput,
  LlmProviderModel,
  LlmProviderProtocol,
  LlmProviderReasoningEffort,
  ProviderKind
} from '@shared/types/config/provider'
import type { Result } from '@shared/types/result'

function readLlmModels(value: unknown): LlmProviderModel[] | null {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) return null
  const models: LlmProviderModel[] = []
  for (const item of value) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return null
    const raw = item as Record<string, unknown>
    if (typeof raw.id !== 'string') return null
    if (raw.name !== undefined && typeof raw.name !== 'string') return null
    if (raw.alias !== undefined && typeof raw.alias !== 'string') return null
    if (
      raw.contextWindow !== undefined &&
      (typeof raw.contextWindow !== 'number' || !Number.isFinite(raw.contextWindow))
    ) {
      return null
    }
    if (
      raw.maxTokens !== undefined &&
      (typeof raw.maxTokens !== 'number' || !Number.isFinite(raw.maxTokens))
    ) {
      return null
    }
    let reasoningEfforts: LlmProviderReasoningEffort[] | undefined
    if (raw.reasoningEfforts !== undefined) {
      if (!Array.isArray(raw.reasoningEfforts)) return null
      reasoningEfforts = []
      for (const effortRaw of raw.reasoningEfforts) {
        if (effortRaw === null || typeof effortRaw !== 'object' || Array.isArray(effortRaw)) {
          return null
        }
        const effort = effortRaw as Record<string, unknown>
        if (typeof effort.label !== 'string') return null
        if (effort.value !== null && typeof effort.value !== 'string') return null
        reasoningEfforts.push({ label: effort.label, value: effort.value })
      }
    }
    const model: LlmProviderModel = {
      id: raw.id,
      name: typeof raw.name === 'string' ? raw.name : raw.id
    }
    if (typeof raw.alias === 'string') model.alias = raw.alias
    if (typeof raw.contextWindow === 'number') model.contextWindow = raw.contextWindow
    if (typeof raw.maxTokens === 'number') model.maxTokens = raw.maxTokens
    if (reasoningEfforts !== undefined) model.reasoningEfforts = reasoningEfforts
    models.push(model)
  }
  return models
}

/** 把 unknown 的大语言模型条目收窄成保存入参 | 字段类型不对返回 null */
function readLlmEntryInput(value: unknown): LlmProviderEntryInput | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  if (raw.id !== null && raw.id !== undefined && typeof raw.id !== 'string') return null
  if (typeof raw.name !== 'string') return null
  if (typeof raw.protocol !== 'string') return null
  if (typeof raw.baseUrl !== 'string') return null
  if (raw.apiKey !== undefined && typeof raw.apiKey !== 'string') return null
  const models = readLlmModels(raw.models)
  if (models === null) return null
  if (typeof raw.defaultContextWindow !== 'number' || !Number.isFinite(raw.defaultContextWindow)) {
    return null
  }
  if (typeof raw.defaultMaxTokens !== 'number' || !Number.isFinite(raw.defaultMaxTokens)) {
    return null
  }
  return {
    id: typeof raw.id === 'string' ? raw.id : null,
    name: raw.name,
    // 枚举校验在存储层（config/file/provider.ts）
    protocol: raw.protocol as LlmProviderProtocol,
    baseUrl: raw.baseUrl,
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : '',
    models,
    defaultContextWindow: raw.defaultContextWindow,
    defaultMaxTokens: raw.defaultMaxTokens
  }
}

/** 拉模型 / 测试模型共用的连接入参（两者都按 LLM 协议说话） */
interface LlmConnectionInput {
  protocol: LlmProviderProtocol
  baseUrl: string
  apiKey: string
}

/** 校验 protocol / baseUrl / apiKey | 失败返回给用户看的一句话 */
function readLlmConnectionInput(fields: Record<string, unknown>): Result<LlmConnectionInput> {
  const { protocol, baseUrl, apiKey } = fields
  if (typeof protocol !== 'string' || !(LLM_PROTOCOLS as readonly string[]).includes(protocol)) {
    return { success: false, error: '协议不合法' }
  }
  if (typeof baseUrl !== 'string') {
    return { success: false, error: 'API 地址不能为空' }
  }
  const baseUrlError = validateProviderBaseUrl(baseUrl)
  if (baseUrlError !== null) return { success: false, error: baseUrlError }
  if (apiKey !== undefined && typeof apiKey !== 'string') {
    return { success: false, error: 'API 密钥不合法' }
  }
  return {
    success: true,
    data: {
      protocol: protocol as LlmProviderProtocol,
      baseUrl: baseUrl.trim(),
      apiKey: typeof apiKey === 'string' ? apiKey : ''
    }
  }
}

export default function registerProviderIpc(ipcMain: Electron.IpcMain): void {
  ipcMain.handle(IPC.provider.list, () => ({ success: true, data: providerList() }))

  ipcMain.handle(IPC.provider.save, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { kind, entry } = fields
    if (typeof kind !== 'string' || !(PROVIDER_KINDS as readonly string[]).includes(kind)) {
      return { success: false, error: '模型类型不合法' }
    }
    const input = readLlmEntryInput(entry)
    if (input === null) return { success: false, error: '模型配置入参不合法' }
    return providerSave(kind as ProviderKind, input)
  })

  ipcMain.handle(IPC.provider.delete, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '配置id不合法' }
    }
    return providerDelete(id)
  })

  ipcMain.handle(IPC.provider.fetchModels, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const connection = readLlmConnectionInput(fields)
    if (!connection.success) return connection
    return fetchProviderModels(connection.data)
  })

  ipcMain.handle(IPC.provider.testModel, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const connection = readLlmConnectionInput(fields)
    if (!connection.success) return connection
    const { modelId } = fields
    if (typeof modelId !== 'string' || modelId.trim() === '') {
      return { success: false, error: '模型id不合法' }
    }
    return testProviderModel({ ...connection.data, modelId: modelId.trim() })
  })
}
