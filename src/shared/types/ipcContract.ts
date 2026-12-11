/**
 * IPC 契约 | 每个通道的入参和出参
 *
 * 放: 描述[一次请求或响应长什么样]的类型 按ipc.ts的域分组
 * 不放: 描述[某个东西是什么]的实体 轮-> message.ts | 表行-> hyEntity.ts | 排队项-> hyExpand.ts
 * 响应里带的实体从各实体文件引用 不在这里重定义
 *
 * 每个通道三件套: xxxReq入参(有参数才有) | xxxRes返回 | xxxFun函数签名 同组之间不空行
 * 入参一律聚成一个对象 参数名统一叫request | 跨进程传位置参数没法在main侧收窄 一个对象才好整体校验
 * Res里不放调用方用不上的data | 没人读就写Result不带泛型
 *
 * xxxFun是数据层的签名 同步返回 | 数据库本身同步 能同步就别包Promise
 * 渲染层拿到的必然是Promise(invoke跨进程) 它用 ToAsync<xxxFun> 不另起类型名
 */

import type { AgentEventEnvelope } from './agentEvent'
import type { HYConversation, HYGroup, HYWorkspace } from './hyEntity'
import type { HYEConversationExpand, HYEQueueItem, HYEWorkspaceSetting } from './hyExpand'
import type { MessageEventSend, MessageUsage, TurnMessage } from './message'
import type { Result } from './result'

/**
 * 同步签名转异步
 *
 * 渲染层跨进程拿到的必然是Promise(invoke天生异步) | 但不该为它另写一套同名类型
 * 用法: ToAsync<GroupRenameFun> 一眼看出这是哪个契约的异步版
 */
export type ToAsync<F> = F extends (...args: infer A) => infer R
  ? (...args: A) => Promise<R>
  : never

/** ====================  agent  ==================== */

/** agent:send 的入参形状归core定义 见message.ts */
export type { MessageEventSend } from './message'

// ========== 发送的投递方式
/** queue: 排队等本轮结束 insert: 推进当前轮 */
export type SendMode = 'queue' | 'insert'

// ========== 发送的投递结果
/** sent: 已受理 queued: 正在生成 这条已进排队 */
export type SendOutcome = { status: 'sent' } | { status: 'queued'; queue: HYEQueueItem[] }

// ========== 改排队项
/** kind: edit 改文案 | remove 删一条 插队走agent:insert */
export type QueueEditAction = { kind: 'edit'; text: string } | { kind: 'remove' }

// ========== 发送消息
export interface AgentSendReq {
  conversationId: string
  message: MessageEventSend
  mode: SendMode
  /**
   * 草稿态 | 允许「这条会话还不存在就按 groupKey 建出来」再发
   *
   * groupKey 是 GroupNode.key（分组记录真实 id）：默认分组的 groupId 是 null，
   * 只有 key 才指得到「哪个工作区的默认分组」。指向默认分组时归一成 group_id = NULL。
   * 真会话发送也照常带上 —— conversationEnsure 幂等，已存在就什么都不做。
   */
  draft?: { groupKey: string | null }
}
export type AgentSendRes = Result<SendOutcome>
export type AgentSendFun = (request: AgentSendReq) => AgentSendRes

// ========== 中断对话
export interface AgentAbortReq {
  conversationId: string
}
export type AgentAbortRes = Result
export type AgentAbortFun = (request: AgentAbortReq) => AgentAbortRes

// ========== 取进行中那一轮的快照
export interface AgentSnapshotReq {
  conversationId: string
}
/** 没在跑是 data: null 不是失败 */
export type AgentSnapshotRes = Result<StreamSnapshot | null>
export type AgentSnapshotFun = (request: AgentSnapshotReq) => AgentSnapshotRes

// ========== 取该对话的排队内容
export interface AgentQueueReq {
  conversationId: string
}
export type AgentQueueRes = Result<HYEQueueItem[]>
export type AgentQueueFun = (request: AgentQueueReq) => AgentQueueRes

// ========== 把排队里的一条改成插队
export interface AgentInsertReq {
  conversationId: string
  itemId: string
}
export type AgentInsertRes = Result
export type AgentInsertFun = (request: AgentInsertReq) => AgentInsertRes

// ========== 改排队里的一条：改文案或删除
export interface AgentQueueUpdateReq {
  conversationId: string
  itemId: string
  action: QueueEditAction
}
export type AgentQueueUpdateRes = Result
export type AgentQueueUpdateFun = (request: AgentQueueUpdateReq) => AgentQueueUpdateRes

// ========== 进行中那一轮的快照
export interface StreamSnapshot {
  conversationId: string
  /** 按序重放一遍就能重建整轮 */
  events: AgentEventEnvelope[]
}

/** ====================  workspace  ==================== */

// ========== 工作区列表
export type WorkspaceListRes = Result<HYWorkspace[]>
export type WorkspaceListFun = () => WorkspaceListRes

// ========== 改工作区视图偏好
export interface WorkspaceUpdateViewReq {
  id: string
  /** 只传要改的键 | 与库里现有值合并后整体写回 */
  patch: Partial<Required<HYEWorkspaceSetting>>
}
export type WorkspaceUpdateViewRes = Result
export type WorkspaceUpdateViewFun = (request: WorkspaceUpdateViewReq) => WorkspaceUpdateViewRes

/** ====================  group  ==================== */

// ========== 分组列表
export type GroupListRes = Result<HYGroup[]>
export type GroupListFun = () => GroupListRes

// ========== 新增分组
export interface GroupCreateReq {
  /** 不传落缺省工作区 */
  workspaceId?: string
  /** null = 不绑目录 | 空串由main归一成null */
  path: string | null
  /** 绑了文件夹时留空取文件夹名 不绑时必填 */
  title: string
}
/** 新建成功不返回实体 列表由调用方重拉 */
export type GroupCreateRes = Result
export type GroupCreateFun = (request: GroupCreateReq) => GroupCreateRes

// ========== 分组展开收起
export interface GroupExpandReq {
  id: string
  open: boolean
}
export type GroupExpandRes = Result
export type GroupExpandFun = (request: GroupExpandReq) => GroupExpandRes

// ========== 打开分组目录
export interface GroupFolderReq {
  path: string
}
export type GroupFolderRes = Result
/** shell.openPath是异步的 这个通道去不掉Promise */
export type GroupFolderFun = (request: GroupFolderReq) => Promise<GroupFolderRes>

// ========== 删除分组
export interface GroupDeleteReq {
  id: string
}
export type GroupDeleteRes = Result
export type GroupDeleteFun = (request: GroupDeleteReq) => GroupDeleteRes

// ========== 重命名分组
export interface GroupRenameReq {
  id: string
  title: string
}
export type GroupRenameRes = Result
export type GroupRenameFun = (request: GroupRenameReq) => GroupRenameRes

// ========== 分组重排
export interface GroupReorderReq {
  workspaceId: string
  /** 该工作区非默认分组的完整显示顺序 | 不含默认分组 | 显示第1的在数组第0个 */
  ids: string[]
}
export type GroupReorderRes = Result
export type GroupReorderFun = (request: GroupReorderReq) => GroupReorderRes

/** ====================  conversation  ==================== */

// ========== 会话列表
export type ConversationListRes = Result<HYConversation[]>
export type ConversationListFun = () => ConversationListRes

// ========== 确保会话存在 | 草稿态发送时由 main 调用 没开IPC通道
/**
 * id 已存在就什么都不做；不存在就按 groupKey 建一行
 *
 * 为什么不是「新建」而是「确保」：判「要不要建」这件事收在数据层里，
 * 渲染层不用自己维护「这条落库了没有」，也就没有两处状态对不上的可能。
 */
export interface ConversationEnsureReq {
  /** 会话 id | 渲染层生成的 uuid */
  id: string
  /** 所属分组 | 传 GroupNode.key；null = 未分组；指向默认分组时归一成 group_id = NULL */
  groupKey: string | null
}
export interface ConversationEnsureData {
  id: string
  /** 本次调用是否真的插了一行（已存在为 false） */
  created: boolean
}
export type ConversationEnsureRes = Result<ConversationEnsureData>
export type ConversationEnsureFun = (request: ConversationEnsureReq) => ConversationEnsureRes

// ========== 置顶 / 取消置顶
export interface ConversationPinReq {
  id: string
  /** true=置顶 false=取消置顶 | 两种都取组内 MAX+1 落到对应段最前 */
  pinned: boolean
}
export type ConversationPinRes = Result
export type ConversationPinFun = (request: ConversationPinReq) => ConversationPinRes

// ========== 组内重排
export interface ConversationReorderReq {
  /** 所属分组 | null = 未分组 */
  groupId: string | null
  /** 该分组全部会话的完整显示顺序 | 含已归档的 显示第1的在数组第0个 */
  ids: string[]
}
export type ConversationReorderRes = Result
export type ConversationReorderFun = (request: ConversationReorderReq) => ConversationReorderRes

// ========== 归档
export interface ConversationArchiveReq {
  id: string
  /** true = 归档（顺带清置顶）| false = 取消归档（sort_index 原样，回原位） */
  archived: boolean
}
export type ConversationArchiveRes = Result
export type ConversationArchiveFun = (request: ConversationArchiveReq) => ConversationArchiveRes

// ========== 分叉
export interface ConversationForkReq {
  /** 源会话 */
  id: string
}
export interface ConversationForkData {
  /** 复制出来的新会话 */
  id: string
}
export type ConversationForkRes = Result<ConversationForkData>
export type ConversationForkFun = (request: ConversationForkReq) => ConversationForkRes

// ========== 获取对话信息
export interface ConversationInfoReq {
  id: string
}
export type ConversationInfoRes = Result<HYConversation | null>
export type ConversationInfoFun = (request: ConversationInfoReq) => ConversationInfoRes

// ========== 读对话标题 | 只在core内部用 没开IPC通道
/** 只取 title 一列:标题生成靠它判「还是空的吗」 不走 conversationInfo(那里会兜底成非空) */
export interface ConversationReadTitleReq {
  id: string
}
export type ConversationReadTitleRes = Result<string>
export type ConversationReadTitleFun = (
  request: ConversationReadTitleReq
) => ConversationReadTitleRes

// ========== 更新对话标题 | 只在core内部用 没开IPC通道
export interface ConversationUpdateTitleReq {
  id: string
  title: string
}
export type ConversationUpdateTitleRes = Result
export type ConversationUpdateTitleFun = (
  request: ConversationUpdateTitleReq
) => ConversationUpdateTitleRes

// ========== 读会话扩展 | 只在queue内部用 没开IPC通道
export interface ConversationReadExpandReq {
  id: string
}
export type ConversationReadExpandRes = Result<HYEConversationExpand>
export type ConversationReadExpandFun = (
  request: ConversationReadExpandReq
) => ConversationReadExpandRes

// ========== 写会话扩展 | 只在queue内部用 没开IPC通道
export interface ConversationUpdateExpandReq {
  id: string
  scope: string
  patch: Record<string, unknown>
}
export type ConversationUpdateExpandRes = Result
export type ConversationUpdateExpandFun = (
  request: ConversationUpdateExpandReq
) => ConversationUpdateExpandRes

/** ====================  message  ==================== */

// ========== 消息列表
export interface MessageListReq {
  conversationId: string
}
export type MessageListRes = Result<TurnMessage[]>
export type MessageListFun = (request: MessageListReq) => MessageListRes

// ========== 消息是否已落库 | 只在队列内部用 没开IPC通道
/** 判重口径:同一 id 已经进过 hy_message 就说明这条排队项发过了 */
export interface MessageExistsReq {
  id: string
}
export type MessageExistsRes = Result<boolean>
export type MessageExistsFun = (request: MessageExistsReq) => MessageExistsRes

/** ====================  turn  ==================== */

// ========== 开一轮 | 只在 main 驱动内部用 没开IPC通道
/** 轮 id = 本轮用户消息 id | seq 与 start_seq 由实现内部算 */
export interface TurnOpenReq {
  /** 轮 id = 本轮用户消息 id（= 该轮首条用户消息 id） */
  id: string
  /** 所属对话 */
  conversationId: string
}
export type TurnOpenRes = Result
export type TurnOpenFun = (request: TurnOpenReq) => TurnOpenRes

// ========== 关一轮 | 只在 main 驱动内部用 没开IPC通道
export interface TurnCloseReq {
  /** 轮 id */
  id: string
  /** 所属对话 */
  conversationId: string
  /** 结局：正常答完 / 被打断 */
  status: 'done' | 'aborted'
  /** 本轮用量 | turn-end 事件带出来的，有就写进 hy_turn.usage */
  usage?: MessageUsage
}
export type TurnCloseRes = Result
export type TurnCloseFun = (request: TurnCloseReq) => TurnCloseRes

/** ====================  expand  ==================== */

// ========== 选择目录
/** 无参数 | 用户取消时 data 是 null 不是失败 与选了空路径区分 */
export type ExpandPickDirectoryRes = Result<string | null>
/** showOpenDialog 是异步的 这个通道去不掉Promise */
export type ExpandPickDirectoryFun = () => Promise<ExpandPickDirectoryRes>

// ========== 校验路径
export interface ExpandValidPathReq {
  path: string
}
/** 路径不存在算失败 原因直接给用户看 */
export type ExpandValidPathRes = Result
export type ExpandValidPathFun = (request: ExpandValidPathReq) => ExpandValidPathRes
