import { useState } from 'react'
import { errorMessage } from '@renderer/utils/error'
import { formatTokenLimit, parseTokenLimit } from '@renderer/utils/tokenLimit'
import {
  DEFAULT_LLM_CONTEXT_WINDOW,
  DEFAULT_LLM_MAX_TOKENS,
  DEFAULT_LLM_REASONING_EFFORTS
} from '@shared/types/config/provider'
import type {
  LlmProviderEntry,
  LlmProviderEntryInput,
  LlmProviderModel,
  LlmProviderProtocol
} from '@shared/types/config/provider'
import type { LlmModelCandidate } from '@shared/types/ipcContract'
import { LLM_PROTOCOL_OPTIONS } from '../Llm/protocols'

interface UseLlmFormParams {
  /** 编辑的条目 | null = 新增 */
  entry: LlmProviderEntry | null
  onOpenChange: (open: boolean) => void
  onSubmit: (draft: LlmProviderEntryInput) => Promise<string | null>
}

export interface UseLlmFormResult {
  /** 基本信息 */
  name: string
  setName: (value: string) => void
  protocol: LlmProviderProtocol
  setProtocol: (value: LlmProviderProtocol) => void
  baseUrl: string
  setBaseUrl: (value: string) => void
  apiKey: string
  setApiKey: (value: string) => void
  /** 已选模型 */
  models: LlmProviderModel[]
  setModels: (models: LlmProviderModel[]) => void
  selectedIds: ReadonlySet<string>
  /** 高级区输入文本（数字 / K / M；留空用默认） */
  defaultContextWindow: string
  setDefaultContextWindow: (value: string) => void
  defaultMaxTokens: string
  setDefaultMaxTokens: (value: string) => void
  /** 模型行 placeholder 用的继承值 */
  inheritedContextWindow: number
  inheritedMaxTokens: number
  /** 保存态 */
  formError: string | null
  isSaving: boolean
  /** 勾选 / 取消勾选候选 */
  handleToggleCandidate: (candidate: LlmModelCandidate) => void
  /** 点「保存」| 先校验高级区两个输入，再交给 onSubmit */
  handleSave: () => Promise<void>
}

/**
 * 大语言模型配置弹窗的表单状态与提交 | 每次打开由父组件重挂载，state 初始值取自 entry
 *
 * 所有 API 调用都兜住 reject，异常显示在弹窗原有错误位、loading 一定复位。
 */
export function useLlmForm({ entry, onOpenChange, onSubmit }: UseLlmFormParams): UseLlmFormResult {
  /** 名称 */
  const [name, setName] = useState(entry?.name ?? '')
  /** 协议 | 新增默认选第一项 */
  const [protocol, setProtocol] = useState<LlmProviderProtocol>(
    entry?.protocol ?? LLM_PROTOCOL_OPTIONS[0].value
  )
  /** API 地址 */
  const [baseUrl, setBaseUrl] = useState(entry?.baseUrl ?? '')
  /** API 密钥 | 编辑时回填，默认掩码 */
  const [apiKey, setApiKey] = useState(entry?.apiKey ?? '')
  /** 已选模型 | 编辑时回填 */
  const [models, setModels] = useState<LlmProviderModel[]>(entry?.models ?? [])
  /** 默认上下文窗口 | 输入文本，支持数字 / K / M；留空用默认 */
  const [defaultContextWindow, setDefaultContextWindow] = useState(
    entry === null ? '' : formatTokenLimit(entry.defaultContextWindow)
  )
  /** 默认最大输出 | 输入文本，支持数字 / K / M；留空用默认 */
  const [defaultMaxTokens, setDefaultMaxTokens] = useState(
    entry === null ? '' : formatTokenLimit(entry.defaultMaxTokens)
  )
  /** 保存失败的原因 | null = 没出错 */
  const [formError, setFormError] = useState<string | null>(null)
  /** 保存中 | 防重复提交 */
  const [isSaving, setIsSaving] = useState(false)

  /** 当前已选模型 id 集合 | 给候选面板决定勾选状态 */
  const selectedIds = new Set(models.map((model) => model.id))

  /** 解析高级区两个输入 | undefined = 非法，null = 留空（用默认） */
  const parsedDefaultContextWindow = parseTokenLimit(defaultContextWindow)
  const parsedDefaultMaxTokens = parseTokenLimit(defaultMaxTokens)
  /** 模型行 placeholder 用的继承值 | 非法 / 留空时回落到默认 */
  const inheritedContextWindow =
    parsedDefaultContextWindow === undefined || parsedDefaultContextWindow === null
      ? DEFAULT_LLM_CONTEXT_WINDOW
      : parsedDefaultContextWindow
  const inheritedMaxTokens =
    parsedDefaultMaxTokens === undefined || parsedDefaultMaxTokens === null
      ? DEFAULT_LLM_MAX_TOKENS
      : parsedDefaultMaxTokens

  function handleToggleCandidate(candidate: LlmModelCandidate): void {
    if (selectedIds.has(candidate.id)) {
      setModels((current) => current.filter((model) => model.id !== candidate.id))
      return
    }
    setModels((current) => [
      ...current,
      {
        id: candidate.id,
        name: candidate.name,
        // 新建模型默认带 4 项预设：默认(null) / Low / High / Max
        reasoningEfforts: DEFAULT_LLM_REASONING_EFFORTS.map((effort) => ({ ...effort }))
      }
    ])
  }

  async function handleSave(): Promise<void> {
    if (isSaving) return
    // 高级区两个输入先解析校验：非法就不发保存，弹窗内容保留
    if (parsedDefaultContextWindow === undefined) {
      setFormError('上下文窗口格式不对：支持数字或 128K / 1M')
      return
    }
    if (parsedDefaultMaxTokens === undefined) {
      setFormError('最大输出格式不对：支持数字或 128K / 1M')
      return
    }
    setIsSaving(true)
    setFormError(null)
    try {
      const error = await onSubmit({
        id: entry?.id ?? null,
        name,
        protocol,
        baseUrl,
        apiKey,
        models,
        defaultContextWindow: parsedDefaultContextWindow ?? DEFAULT_LLM_CONTEXT_WINDOW,
        defaultMaxTokens: parsedDefaultMaxTokens ?? DEFAULT_LLM_MAX_TOKENS
      })
      if (error !== null) {
        setFormError(error)
        return
      }
      onOpenChange(false)
    } catch (error) {
      // IPC reject：复位保存中，把原因显示在原有错误位，弹窗内容保留
      setFormError(`保存调用失败：${errorMessage(error)}`)
    } finally {
      setIsSaving(false)
    }
  }

  return {
    name,
    setName,
    protocol,
    setProtocol,
    baseUrl,
    setBaseUrl,
    apiKey,
    setApiKey,
    models,
    setModels,
    selectedIds,
    defaultContextWindow,
    setDefaultContextWindow,
    defaultMaxTokens,
    setDefaultMaxTokens,
    inheritedContextWindow,
    inheritedMaxTokens,
    formError,
    isSaving,
    handleToggleCandidate,
    handleSave
  }
}
