import { useState } from 'react'
import { errorMessage } from '@renderer/utils/error'
import type { LlmProviderProtocol } from '@shared/types/config/provider'
import type {
  LlmFetchModelsReq,
  LlmFetchModelsRes,
  LlmModelCandidate
} from '@shared/types/ipcContract'

interface UseLlmFetchModelsParams {
  /** 当前表单的连接信息 */
  protocol: LlmProviderProtocol
  baseUrl: string
  apiKey: string
  /** 按协议拉模型列表 | 不落盘 */
  onFetchModels: (request: LlmFetchModelsReq) => Promise<LlmFetchModelsRes>
}

export interface UseLlmFetchModelsResult {
  /** 候选模型 | null = 面板还没展开 */
  candidates: LlmModelCandidate[] | null
  /** 正在拉模型列表 */
  isFetching: boolean
  /** 拉模型列表失败原因 | null = 没出错 */
  fetchError: string | null
  /** 点「获取模型」 */
  handleFetchModels: () => Promise<void>
}

/**
 * 大语言模型「获取模型」的状态与调用
 *
 * 失败保留已有候选，异常兜住并显示，loading 一定复位。
 */
export function useLlmFetchModels({
  protocol,
  baseUrl,
  apiKey,
  onFetchModels
}: UseLlmFetchModelsParams): UseLlmFetchModelsResult {
  const [candidates, setCandidates] = useState<LlmModelCandidate[] | null>(null)
  const [isFetching, setIsFetching] = useState(false)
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
