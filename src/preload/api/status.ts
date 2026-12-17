import { ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type {
  StatusFocusGroupReq,
  StatusFocusGroupRes,
  StatusReadRes,
  StatusScrollUpdateReq,
  StatusScrollUpdateRes,
  StatusSessionArchiveReq,
  StatusSessionArchiveRes,
  StatusSessionOpenReq,
  StatusSessionOpenRes,
  StatusSidebarUpdateReq,
  StatusSidebarUpdateRes
} from '@shared/types/ipcContract'

/** 生命周期状态通道 | 入参统一一个对象，返回 Result */
const statusApi = {
  read: (): Promise<StatusReadRes> => ipcRenderer.invoke(IPC.status.read),
  sessionOpen: (request: StatusSessionOpenReq): Promise<StatusSessionOpenRes> =>
    ipcRenderer.invoke(IPC.status.sessionOpen, request),
  sessionArchive: (request: StatusSessionArchiveReq): Promise<StatusSessionArchiveRes> =>
    ipcRenderer.invoke(IPC.status.sessionArchive, request),
  scrollUpdate: (request: StatusScrollUpdateReq): Promise<StatusScrollUpdateRes> =>
    ipcRenderer.invoke(IPC.status.scrollUpdate, request),
  focusGroup: (request: StatusFocusGroupReq): Promise<StatusFocusGroupRes> =>
    ipcRenderer.invoke(IPC.status.focusGroup, request),
  sidebarUpdate: (request: StatusSidebarUpdateReq): Promise<StatusSidebarUpdateRes> =>
    ipcRenderer.invoke(IPC.status.sidebarUpdate, request)
}

export default statusApi
