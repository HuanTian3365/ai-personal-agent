import { useCallback, useEffect, useState } from 'react'
import { providerApi } from '@renderer/lib/ipc'
import { errorMessage } from '@renderer/utils/error'
import { LLM_KIND } from '@shared/types/config/provider'
import type { LlmProviderEntry, LlmProviderEntryInput } from '@shared/types/config/provider'
import type {
  LlmFetchModelsReq,
  LlmFetchModelsRes,
  LlmTestModelReq,
  LlmTestModelRes
} from '@shared/types/ipcContract'

export interface UseLlmProviderConfigResult {
  /** 大语言模型配置列表 */
  providers: LlmProviderEntry[]
  /** 首次读取中 */
  isLoading: boolean
  /** 读列表失败原因 | null = 没出错 */
  loadError: string | null
  /** 保存一条 | 成功返回 null，失败返回给用户看的错误文案 */
  save: (draft: LlmProviderEntryInput) => Promise<string | null>
  /** 删除一条 | 成功返回 null，失败返回给用户看的错误文案 */
  remove: (id: string) => Promise<string | null>
  /** 按协议拉模型列表 | 不落盘，直接转发 Result */
  fetchModels: (request: LlmFetchModelsReq) => Promise<LlmFetchModelsRes>
  /** 按协议测试一个模型 | 直接转发 Result */
  testModel: (request: LlmTestModelReq) => Promise<LlmTestModelRes>
}

/**
 * 大语言模型的配置列表 / 保存 / 删除
 *
 * 只读写 provider.json 的 llm 一组；视觉 / 音频以后各有一份同形状的 hook。
 * 所有 providerApi 调用都兜住 reject，不让调用方永远挂在等待里。
 */
export function useLlmProviderConfig(): UseLlmProviderConfigResult {
  const [providers, setProviders] = useState<LlmProviderEntry[]>([])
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
      setLoadError(`读取模型配置失败：${errorMessage(error)}`)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const save = useCallback(
    async (draft: LlmProviderEntryInput): Promise<string | null> => {
      try {
        const res = await providerApi.save({ kind: LLM_KIND, entry: draft })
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
    (request: LlmFetchModelsReq): Promise<LlmFetchModelsRes> => providerApi.fetchModels(request),
    []
  )

  const testModel = useCallback(
    (request: LlmTestModelReq): Promise<LlmTestModelRes> => providerApi.testModel(request),
    []
  )

  return { providers, isLoading, loadError, save, remove, fetchModels, testModel }
}
