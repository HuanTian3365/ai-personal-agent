import { IPC } from '../../../shared/ipc'
import {
  getStatus,
  statusFocusGroup,
  statusScrollUpdate,
  statusSessionArchive,
  statusSessionOpen,
  updateSidebarState
} from '../../config'
import { objectInput } from '@main/utils/input'
import type { StatusScroll } from '@shared/types/config/status'

/** 生命周期状态的 IPC 入口 | 不变量由 config/file/status.ts 维护 */
export default function registerStatusIpc(ipcMain: Electron.IpcMain): void {
  ipcMain.handle(IPC.status.read, () => ({ success: true, data: getStatus() }))

  ipcMain.handle(IPC.status.sessionOpen, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { conversationId } = fields
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      return { success: false, error: '会话id不合法' }
    }
    statusSessionOpen(conversationId)
    return { success: true, data: undefined }
  })

  ipcMain.handle(IPC.status.sessionArchive, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { conversationId } = fields
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      return { success: false, error: '会话id不合法' }
    }
    statusSessionArchive(conversationId)
    return { success: true, data: undefined }
  })

  ipcMain.handle(IPC.status.scrollUpdate, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { conversationId, scroll } = fields
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      return { success: false, error: '会话id不合法' }
    }
    let next: StatusScroll | null
    if (scroll === null) {
      next = null
    } else {
      if (scroll === undefined || typeof scroll !== 'object' || Array.isArray(scroll)) {
        return { success: false, error: '滚动位置必须是对象或 null' }
      }
      const raw = scroll as Record<string, unknown>
      if (typeof raw.anchorKey !== 'string' || raw.anchorKey === '') {
        return { success: false, error: '滚动锚点不合法' }
      }
      if (typeof raw.anchorTop !== 'number' || !Number.isFinite(raw.anchorTop)) {
        return { success: false, error: '滚动偏移不合法' }
      }
      if (
        typeof raw.scrollTop !== 'number' ||
        !Number.isFinite(raw.scrollTop) ||
        raw.scrollTop < 0
      ) {
        return { success: false, error: '滚动位置不合法' }
      }
      next = { anchorKey: raw.anchorKey, anchorTop: raw.anchorTop, scrollTop: raw.scrollTop }
    }
    statusScrollUpdate(conversationId, next)
    return { success: true, data: undefined }
  })

  ipcMain.handle(IPC.status.focusGroup, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { groupKey } = fields
    if (typeof groupKey !== 'string' || groupKey.trim() === '') {
      return { success: false, error: '分组key不合法' }
    }
    statusFocusGroup(groupKey)
    return { success: true, data: undefined }
  })

  ipcMain.handle(IPC.status.sidebarUpdate, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { open, width } = fields
    if (open === undefined && width === undefined) {
      return { success: false, error: '至少要给 open 或 width' }
    }
    if (open !== undefined && typeof open !== 'boolean') {
      return { success: false, error: '展开状态必须是布尔值' }
    }
    if (width !== undefined && (typeof width !== 'number' || !Number.isFinite(width))) {
      return { success: false, error: '侧边栏宽度不合法' }
    }
    updateSidebarState({ open, width })
    return { success: true, data: undefined }
  })
}
