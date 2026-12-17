import { useState } from 'react'
import type { ProviderProtocol } from '@shared/types/config/provider'
import type {
  ProviderFetchModelsReq,
  ProviderFetchModelsRes,
  ProviderModelCandidate
} from '@shared/types/ipcContract'
import { errorMessage } from './useProviderConfig'

interface UseProviderFetchModelsParams {
  /** 当前表单的连接信息 */
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
  /** 按协议拉模型列表 | 不落盘 */
  onFetchModels: (request: ProviderFetchModelsReq) => Promise<ProviderFetchModelsRes>
}

export interface UseProviderFetchModelsResult {
  /** 候选模型 | null = 面板还没展开 */
  candidates: ProviderModelCandidate[] | null
  /** 正在拉模型列表 */
  isFetching: boolean
  /** 拉模型列表失败原因 | null = 没出错 */
  fetchError: string | null
  /** 点「获取模型」 */
  handleFetchModels: () => Promise<void>
}

/**
 * 「获取模型」的状态与调用 | 失败保留已有候选，异常兜住并显示，loading 一定复位
 */
export function useProviderFetchModels({
  protocol,
  baseUrl,
  apiKey,
  onFetchModels
}: UseProviderFetchModelsParams): UseProviderFetchModelsResult {
  /** 拉回的候选模型 | null = 面板还没展开 */
  const [candidates, setCandidates] = useState<ProviderModelCandidate[] | null>(null)
  /** 正在拉模型列表 */
  const [isFetching, setIsFetching] = useState(false)
  /** 拉模型列表失败原因 | null = 没出错 */
  const [fetchError, setFetchError] = useState<string | null>(null)

  async function handleFetchModels(): Promise<void> {
    if (isFetching) return
    setIsFetching(true)
    setFetchError(null)
    try {
      const res = await onFetchModels({ protocol, baseUrl, apiKey })
      if (!res.success) {
        // 失败保留已选模型与已有候选
        setFetchError(res.error)
        return
      }
      setCandidates(res.data)
    } catch (error) {
      // IPC reject：复位 loading 并把原因显示在按钮下方
      setFetchError(`获取模型调用失败：${errorMessage(error)}`)
    } finally {
      setIsFetching(false)
    }
  }

  return { candidates, isFetching, fetchError, handleFetchModels }
}
