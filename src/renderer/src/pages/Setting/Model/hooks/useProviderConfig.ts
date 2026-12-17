import { useCallback, useEffect, useState } from 'react'
import { providerApi } from '@renderer/lib/ipc'
import type {
  ProviderEntry,
  ProviderKind,
  ProviderModel,
  ProviderProtocol
} from '@shared/types/config/provider'
import { DEFAULT_CONTEXT_WINDOW, DEFAULT_MAX_TOKENS } from '@shared/types/config/provider'
import type {
  ProviderFetchModelsReq,
  ProviderFetchModelsRes,
  ProviderTestModelReq,
  ProviderTestModelRes
} from '@shared/types/ipcContract'

/** 弹窗表单提交的草稿 | id 为 null 表示新增 */
export interface ProviderDraft {
  id: string | null
  name: string
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
  models: ProviderModel[]
}

export interface UseProviderConfigResult {
  /** 大语言模型配置列表 */
  providers: ProviderEntry[]
  /** 首次读取中 */
  isLoading: boolean
  /** 读列表失败原因 | null = 没出错 */
  loadError: string | null
  /** 保存一条 | 成功返回 null，失败返回给用户看的错误文案 */
  save: (kind: ProviderKind, draft: ProviderDraft) => Promise<string | null>
  /** 删除一条 | 成功返回 null，失败返回给用户看的错误文案 */
  remove: (id: string) => Promise<string | null>
  /** 按协议拉模型列表 | 不落盘，直接转发 Result */
  fetchModels: (request: ProviderFetchModelsReq) => Promise<ProviderFetchModelsRes>
  /** 按协议测试一个模型 | 直接转发 Result */
  testModel: (request: ProviderTestModelReq) => Promise<ProviderTestModelRes>
}

/**
 * 模型配置列表 / 保存 / 删除 / 获取模型
 *
 * provider 级默认值仍写默认常量（E 步才接表单）。
 */
export function useProviderConfig(): UseProviderConfigResult {
  const [providers, setProviders] = useState<ProviderEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async (): Promise<void> => {
    const res = await providerApi.list()
    if (!res.success) {
      setLoadError(res.error)
      setIsLoading(false)
      return
    }
    setLoadError(null)
    setProviders(res.data.llm)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const save = useCallback(
    async (kind: ProviderKind, draft: ProviderDraft): Promise<string | null> => {
      const res = await providerApi.save({
        kind,
        entry: {
          id: draft.id,
          name: draft.name,
          protocol: draft.protocol,
          baseUrl: draft.baseUrl,
          apiKey: draft.apiKey,
          models: draft.models,
          defaultContextWindow: DEFAULT_CONTEXT_WINDOW,
          defaultMaxTokens: DEFAULT_MAX_TOKENS
        }
      })
      if (!res.success) return res.error
      await refresh()
      return null
    },
    [refresh]
  )

  const remove = useCallback(
    async (id: string): Promise<string | null> => {
      const res = await providerApi.delete({ id })
      if (!res.success) return res.error
      await refresh()
      return null
    },
    [refresh]
  )

  const fetchModels = useCallback(
    (request: ProviderFetchModelsReq): Promise<ProviderFetchModelsRes> =>
      providerApi.fetchModels(request),
    []
  )

  const testModel = useCallback(
    (request: ProviderTestModelReq): Promise<ProviderTestModelRes> =>
      providerApi.testModel(request),
    []
  )

  return { providers, isLoading, loadError, save, remove, fetchModels, testModel }
}
