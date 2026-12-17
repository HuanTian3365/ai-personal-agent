import { useCallback, useEffect, useState } from 'react'
import { providerApi } from '@renderer/lib/ipc'
import type {
  ProviderEntry,
  ProviderKind,
  ProviderModel,
  ProviderProtocol
} from '@shared/types/config/provider'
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
  /** 已解析成数字的 provider 级默认上下文窗口 */
  defaultContextWindow: number
  /** 已解析成数字的 provider 级默认最大输出 */
  defaultMaxTokens: number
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

/** 把 catch 到的异常转成一句能显示的话 | IPC invoke reject 时 message 就是原因 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * 模型配置列表 / 保存 / 删除 / 获取模型
 *
 * 所有 providerApi 调用都兜住 reject，不让调用方永远挂在等待里。
 */
export function useProviderConfig(): UseProviderConfigResult {
  const [providers, setProviders] = useState<ProviderEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const res = await providerApi.list()
      if (!res.success) {
        setLoadError(res.error)
        return
      }
      setLoadError(null)
      setProviders(res.data.llm)
    } catch (error) {
      setLoadError(`读取模型配置调用失败：${errorMessage(error)}`)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const save = useCallback(
    async (kind: ProviderKind, draft: ProviderDraft): Promise<string | null> => {
      try {
        const res = await providerApi.save({
          kind,
          entry: {
            id: draft.id,
            name: draft.name,
            protocol: draft.protocol,
            baseUrl: draft.baseUrl,
            apiKey: draft.apiKey,
            models: draft.models,
            defaultContextWindow: draft.defaultContextWindow,
            defaultMaxTokens: draft.defaultMaxTokens
          }
        })
        if (!res.success) return res.error
        await refresh()
        return null
      } catch (error) {
        return `保存调用失败：${errorMessage(error)}`
      }
    },
    [refresh]
  )

  const remove = useCallback(
    async (id: string): Promise<string | null> => {
      try {
        const res = await providerApi.delete({ id })
        if (!res.success) return res.error
        await refresh()
        return null
      } catch (error) {
        return `删除调用失败：${errorMessage(error)}`
      }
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
