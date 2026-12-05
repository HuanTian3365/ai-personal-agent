import { IPC } from '../../../shared/ipc'
import { getHistoryMessage } from '../../../core/export'
import { getRepository } from '../../database'
import { errorText } from '@main/utils/error'
import { objectInput } from '@main/utils/input'
import { emitTitle, abortRun, isRunning } from '@main/runtime/run'
import { clearQueue } from '@main/runtime/queue'
import { shell } from 'electron'
import type { HYEWorkspaceSetting } from '@shared/types/hyExpand'

export default function registerConversationIpc(ipcMain: Electron.IpcMain): void {
  /** ====================  工作区  ==================== */
  // 工作区列表
  ipcMain.handle(IPC.workspace.list, () => getRepository().workspaceList())
  // 改视图偏好 | 只动 setting 这一列，值不认识就拒，不做静默兜底
  ipcMain.handle(IPC.workspace.updateView, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, patch } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '工作区id不合法' }
    }
    if (patch === null || typeof patch !== 'object') {
      return { success: false, error: 'patch必须是对象' }
    }
    const raw = patch as { sortMode?: unknown; archiveFilter?: unknown }
    const next: Partial<Required<HYEWorkspaceSetting>> = {}
    if (raw.sortMode !== undefined) {
      if (raw.sortMode !== 'manual' && raw.sortMode !== 'recent') {
        return { success: false, error: '排序方式必须是 manual 或 recent' }
      }
      next.sortMode = raw.sortMode
    }
    if (raw.archiveFilter !== undefined) {
      const value = raw.archiveFilter
      if (value !== 'hide' && value !== 'all' && value !== 'only') {
        return { success: false, error: '归档筛选必须是 hide / all / only' }
      }
      next.archiveFilter = value
    }
    return getRepository().workspaceUpdateView({ id, patch: next })
  })

  /** ====================  分组  ==================== */
  // 分组列表
  ipcMain.handle(IPC.group.list, () => getRepository().groupList())
  // 新增分组
  ipcMain.handle(IPC.group.create, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { workspaceId, path, title } = fields
    if (workspaceId !== undefined && typeof workspaceId !== 'string') {
      return { success: false, error: '工作区id不合法' }
    }
    if (path !== undefined && path !== null && typeof path !== 'string') {
      return { success: false, error: '分组路径不合法' }
    }
    if (typeof title !== 'string') {
      return { success: false, error: '分组名称不合法' }
    }
    // path空串与null同义(都没选目录) 归一成一种 业务层只见一种
    return getRepository().groupCreate({
      workspaceId: typeof workspaceId === 'string' ? workspaceId : undefined,
      path: typeof path === 'string' ? path.trim() || null : null,
      title: title.trim()
    })
  })
  // 分组展开状态
  ipcMain.handle(IPC.group.expand, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, open } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '分组id不合法' }
    }
    if (typeof open !== 'boolean') {
      return { success: false, error: '展开状态必须是布尔值' }
    }
    return getRepository().groupExpand({ id, open })
  })
  // 打开分组目录
  ipcMain.handle(IPC.group.folder, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { path } = fields
    if (typeof path !== 'string' || path.trim() === '') {
      return { success: false, error: '分组路径不合法' }
    }
    // 不经过数据层 自己兜 | openPath返回空串才是成功
    try {
      const err = await shell.openPath(path)
      if (err !== '') return { success: false, error: err }
      return { success: true, data: undefined }
    } catch (err) {
      return { success: false, error: errorText('打开文件夹', err) }
    }
  })
  // 删除分组
  ipcMain.handle(IPC.group.delete, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '分组id不合法' }
    }
    return getRepository().groupDelete({ id })
  })
  // 重命名分组
  ipcMain.handle(IPC.group.rename, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, title } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '分组id不合法' }
    }
    if (typeof title !== 'string' || title.trim() === '') {
      return { success: false, error: '分组名称不能为空' }
    }
    return getRepository().groupRename({ id, title: title.trim() })
  })
  // 分组重排
  ipcMain.handle(IPC.group.reorder, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { workspaceId, ids } = fields
    if (typeof workspaceId !== 'string' || workspaceId.trim() === '') {
      return { success: false, error: '工作区id不合法' }
    }
    if (!Array.isArray(ids)) return { success: false, error: '分组顺序必须是数组' }
    if (ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
      return { success: false, error: '分组顺序里存在不合法的分组id' }
    }
    // 重复项会让数据层的集合比对失效 提前拦下
    if (new Set(ids).size !== ids.length) {
      return { success: false, error: '分组顺序里存在重复的分组id' }
    }
    return getRepository().groupReorder({ workspaceId, ids: ids as string[] })
  })

  /** ====================  会话  ==================== */
  // 会话列表
  ipcMain.handle(IPC.conversation.list, () => getRepository().conversationList())
  // 新建对话
  ipcMain.handle(IPC.conversation.create, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { groupId } = fields
    if (groupId !== null && (typeof groupId !== 'string' || groupId.trim() === '')) {
      return { success: false, error: '分组id必须是非空字符串或null' }
    }
    return getRepository().conversationCreate({ groupId })
  })
  // 获取对话信息
  ipcMain.handle(IPC.conversation.info, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    return getRepository().conversationInfo({ id })
  })
  // 改标题 | 落库成功后推 title 事件，侧栏与对话页都靠它更新
  ipcMain.handle(IPC.conversation.updateTitle, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, title } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    if (typeof title !== 'string' || title.trim() === '') {
      return { success: false, error: '对话名称不能为空' }
    }
    const trimmed = title.trim()
    const res = getRepository().conversationUpdateTitle({ id, title: trimmed })
    if (res.success) emitTitle(id, trimmed)
    return res
  })
  // 置顶 / 取消置顶
  ipcMain.handle(IPC.conversation.pin, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, pinned } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    if (typeof pinned !== 'boolean') {
      return { success: false, error: '置顶状态必须是布尔值' }
    }
    return getRepository().conversationPin({ id, pinned })
  })
  // 组内重排
  ipcMain.handle(IPC.conversation.reorder, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { groupId, ids } = fields
    if (groupId !== null && (typeof groupId !== 'string' || groupId.trim() === '')) {
      return { success: false, error: '分组id必须是非空字符串或null' }
    }
    if (!Array.isArray(ids)) return { success: false, error: '对话顺序必须是数组' }
    if (ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
      return { success: false, error: '对话顺序里存在不合法的对话id' }
    }
    // 重复项会让数据层的集合比对失效 提前拦下
    if (new Set(ids).size !== ids.length) {
      return { success: false, error: '对话顺序里存在重复的对话id' }
    }
    return getRepository().conversationReorder({ groupId, ids: ids as string[] })
  })
  // 归档 / 取消归档 | 归档的顺序要紧：先写归档列，再掐断，最后清排队
  // 反过来的话，掐断之后 core 的收尾事件会让这一行在界面上闪一下又回来
  ipcMain.handle(IPC.conversation.archive, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id, archived } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    if (typeof archived !== 'boolean') {
      return { success: false, error: '归档状态必须是布尔值' }
    }
    const res = getRepository().conversationArchive({ id, archived })
    if (!res.success) return res
    // 只有归档要收尾：取消归档不动运行态
    if (archived) {
      // 正在跑就掐断：归档的会话不该继续消耗
      if (isRunning(id)) abortRun(id)
      // 排队里没发出去的直接丢掉，否则以后取消归档它们会冒出来
      clearQueue(id)
    }
    return res
  })
  // 分叉 | 生成中不给分：账本得是完成态，不能把半截执行状态搬走
  ipcMain.handle(IPC.conversation.fork, (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { id } = fields
    if (typeof id !== 'string' || id.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    if (isRunning(id)) return { success: false, error: '正在生成，稍后再分叉' }
    return getRepository().conversationFork({ id })
  })
  /** ====================  消息  ==================== */
  // 消息列表
  // getHistoryMessage读的是checkpoint快照 天生异步 | 必须await再装进data
  // 直接塞Promise过不了IPC结构化克隆 而且异常发生在handler返回之后 catch也接不住
  ipcMain.handle(IPC.message.list, async (_event, request: unknown) => {
    const fields = objectInput(request)
    if (fields === null) return { success: false, error: '入参必须是对象' }
    const { conversationId } = fields
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      return { success: false, error: '对话id不合法' }
    }
    // 不经过数据层 自己兜
    try {
      const data = await getHistoryMessage(conversationId)
      return { success: true, data }
    } catch (err) {
      return { success: false, error: errorText('读取消息', err) }
    }
  })
}
