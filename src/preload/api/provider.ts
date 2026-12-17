import { ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type {
  ProviderDeleteReq,
  ProviderDeleteRes,
  ProviderFetchModelsReq,
  ProviderFetchModelsRes,
  ProviderListRes,
  ProviderSaveReq,
  ProviderSaveRes,
  ProviderTestModelReq,
  ProviderTestModelRes
} from '@shared/types/ipcContract'

/** 模型配置通道 | 入参统一一个对象，返回 Result */
const providerApi = {
  list: (): Promise<ProviderListRes> => ipcRenderer.invoke(IPC.provider.list),
  save: (request: ProviderSaveReq): Promise<ProviderSaveRes> =>
    ipcRenderer.invoke(IPC.provider.save, request),
  delete: (request: ProviderDeleteReq): Promise<ProviderDeleteRes> =>
    ipcRenderer.invoke(IPC.provider.delete, request),
  fetchModels: (request: ProviderFetchModelsReq): Promise<ProviderFetchModelsRes> =>
    ipcRenderer.invoke(IPC.provider.fetchModels, request),
  testModel: (request: ProviderTestModelReq): Promise<ProviderTestModelRes> =>
    ipcRenderer.invoke(IPC.provider.testModel, request)
}

export default providerApi
