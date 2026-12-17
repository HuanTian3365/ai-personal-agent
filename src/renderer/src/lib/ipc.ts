/**
 * window.api 的薄封装。
 * 组件与 hook 一律通过这里访问主进程，不直接碰 window.api。
 *
 * 会话域按列表三层分组：工作区 → 分组 → 对话。
 * 消息只有「读」这一条（`messageList`）：写入由 core 的对话图负责，
 * 渲染层没有追加入口。
 *
 * 方法名一律归属前置: 域 + 动作 | 与 DatabaseRepository 和 IPC 通道一一对应
 * 入参一律一个对象 参数名统一叫request | 跟preload同一套xxxReq 不在这层拆装
 */

import type {
  AgentAbortReq,
  AgentInsertReq,
  AgentQueueReq,
  AgentQueueUpdateReq,
  AgentSendReq,
  AgentSnapshotReq,
  ConversationArchiveReq,
  ConversationForkReq,
  ConversationInfoReq,
  ConversationPinReq,
  ConversationReorderReq,
  ConversationUpdateTitleReq,
  ExpandValidPathReq,
  GroupCreateReq,
  GroupDeleteReq,
  GroupExpandReq,
  GroupFolderReq,
  GroupRenameReq,
  GroupReorderReq,
  MessageListReq,
  ProviderDeleteReq,
  ProviderFetchModelsReq,
  ProviderSaveReq,
  ProviderTestModelReq,
  StatusFocusGroupReq,
  StatusScrollUpdateReq,
  StatusSessionArchiveReq,
  StatusSessionOpenReq,
  StatusSidebarUpdateReq,
  WorkspaceUpdateViewReq
} from '@shared/types/ipcContract'
import type { AgentEventEnvelope } from '@shared/types/agentEvent'

export const conversationApi = {
  /** ====================  工作区  ==================== */
  /** 工作区列表 */
  workspaceList: () => window.api.workspace.list(),
  /** 改工作区视图偏好 */
  workspaceUpdateView: (request: WorkspaceUpdateViewReq) =>
    window.api.workspace.updateView(request),
  /** ====================  分组  ==================== */
  /** 分组列表 */
  groupList: () => window.api.group.list(),
  /** 新建分组 */
  groupCreate: (request: GroupCreateReq) => window.api.group.create(request),
  /** 分组展开|收起 */
  groupExpand: (request: GroupExpandReq) => window.api.group.expand(request),
  /** 打开分组目录 */
  groupOpenFolder: (request: GroupFolderReq) => window.api.group.folder(request),
  /** 删除分组 */
  groupDelete: (request: GroupDeleteReq) => window.api.group.delete(request),
  /** 重命名分组 */
  groupRename: (request: GroupRenameReq) => window.api.group.rename(request),
  /** 分组重排 */
  groupReorder: (request: GroupReorderReq) => window.api.group.reorder(request),
  /** ====================  会话  ==================== */
  /** 会话列表 */
  conversationList: () => window.api.conversation.list(),
  /** 会话信息 */
  conversationInfo: (request: ConversationInfoReq) => window.api.conversation.info(request),
  /** 改标题 */
  conversationUpdateTitle: (request: ConversationUpdateTitleReq) =>
    window.api.conversation.updateTitle(request),
  /** 置顶 / 取消置顶 */
  conversationPin: (request: ConversationPinReq) => window.api.conversation.pin(request),
  /** 组内重排 | 按显示顺序整段重写 */
  conversationReorder: (request: ConversationReorderReq) =>
    window.api.conversation.reorder(request),
  /** 归档 */
  conversationArchive: (request: ConversationArchiveReq) =>
    window.api.conversation.archive(request),
  /** 分叉 | 整条会话复制成一条新会话 */
  conversationFork: (request: ConversationForkReq) => window.api.conversation.fork(request),
  /** ====================  消息  ==================== */
  /** 消息列表 */
  messageList: (request: MessageListReq) => window.api.message.list(request)
}

export const expandApi = {
  /** 选择目录 */
  pickDirectory: () => window.api.expand.pickDirectory(),
  /** 校验路径是否存在 */
  validPath: (request: ExpandValidPathReq) => window.api.expand.validPath(request)
}
export const agentApi = {
  /** 发送消息 | mode 决定排队还是插队 */
  send: (request: AgentSendReq) => window.api.agent.send(request),
  /** 中断消息 */
  abort: (request: AgentAbortReq) => window.api.agent.abort(request),
  /** 监听事件 */
  onEvent: (callback: (payload: AgentEventEnvelope) => void) => window.api.agent.onEvent(callback),
  /** 获取对话快照 */
  snapshot: (request: AgentSnapshotReq) => window.api.agent.snapshot(request),
  /** 把排队里的一条插入当前轮 */
  insert: (request: AgentInsertReq) => window.api.agent.insert(request),
  /** 取该对话的排队内容 */
  queue: (request: AgentQueueReq) => window.api.agent.queue(request),
  /** 改排队里的一条：改文案 / 删除 */
  updateQueue: (request: AgentQueueUpdateReq) => window.api.agent.updateQueue(request)
}

export const statusApi = {
  /** 读整份生命周期状态 */
  read: () => window.api.status.read(),
  /** 打开会话 | 记入最近 10 条 */
  sessionOpen: (request: StatusSessionOpenReq) => window.api.status.sessionOpen(request),
  /** 归档/失效 | 从最近 10 条移除 */
  sessionArchive: (request: StatusSessionArchiveReq) => window.api.status.sessionArchive(request),
  /** 更新聊天滚动位置 | scroll=null 表示跟随底部 */
  scrollUpdate: (request: StatusScrollUpdateReq) => window.api.status.scrollUpdate(request),
  /** 聚焦分组 | 记入最近 5 个 */
  focusGroup: (request: StatusFocusGroupReq) => window.api.status.focusGroup(request),
  /** 侧边栏展开状态/宽度 */
  sidebarUpdate: (request: StatusSidebarUpdateReq) => window.api.status.sidebarUpdate(request)
}

export const providerApi = {
  /** 读全部模型配置 */
  list: () => window.api.provider.list(),
  /** 保存一条模型配置 | 按 id 替换或新增 */
  save: (request: ProviderSaveReq) => window.api.provider.save(request),
  /** 删除一条模型配置 */
  delete: (request: ProviderDeleteReq) => window.api.provider.delete(request),
  /** 按协议拉模型列表 | 不落盘 */
  fetchModels: (request: ProviderFetchModelsReq) => window.api.provider.fetchModels(request),
  /** 按协议测试一个模型 | 发一条极短请求 */
  testModel: (request: ProviderTestModelReq) => window.api.provider.testModel(request)
}
