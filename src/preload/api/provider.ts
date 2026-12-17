import { ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type {
  LlmFetchModelsReq,
  LlmFetchModelsRes,
  LlmTestModelReq,
  LlmTestModelRes,
  ProviderDeleteReq,
  ProviderDeleteRes,
  ProviderListRes,
  ProviderSaveReq,
  ProviderSaveRes
} from '@shared/types/ipcContract'

/** 模型配置通道 | 入参统一一个对象，返回 Result */
const providerApi = {
  list: (): Promise<ProviderListRes> => ipcRenderer.invoke(IPC.provider.list),
  save: (request: ProviderSaveReq): Promise<ProviderSaveRes> =>
    ipcRenderer.invoke(IPC.provider.save, request),
  delete: (request: ProviderDeleteReq): Promise<ProviderDeleteRes> =>
    ipcRenderer.invoke(IPC.provider.delete, request),
  fetchModels: (request: LlmFetchModelsReq): Promise<LlmFetchModelsRes> =>
    ipcRenderer.invoke(IPC.provider.fetchModels, request),
  testModel: (request: LlmTestModelReq): Promise<LlmTestModelRes> =>
    ipcRenderer.invoke(IPC.provider.testModel, request)
}

export default providerApi
