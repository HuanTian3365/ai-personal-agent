/**
 * 存储领域契约 | 数据层（DatabaseRepository / Store）对外的方法签名
 *
 * 放: 存储方法的入参/出参/函数签名（xxxReq / xxxRes / xxxFun），数据层与 IPC 契约共用这一份
 * 不放: 实体形状(-> hyEntity.ts / hyExpand.ts) | 纯 IPC 通道出入参(-> ipcContract.ts)
 *
 * 为什么独立成这个文件：这套签名是「数据库要什么、前端就必须传什么」的单一真源，
 * 不该反过来依赖「界面怎么跟后台说话」的通道契约。放这里，数据层（main/database、core/database）
 * 和 IPC 契约都往下引用它，谁也不依赖谁。
 * xxxFun 是同步签名 | 数据库本身同步；渲染层跨进程用 ToAsync<xxxFun>（ToAsync 定义在 ipcContract）。
 *
 * 判定标准：是不是 DatabaseRepository / Store 里的方法。是，就住这；跟「数据库话题」有关但不走
 * 数据层的（message.list 读 checkpoint、group.folder 走 shell）留在 ipcContract。
 */

import type { HYConversation, HYGroup, HYWorkspace } from './hyEntity'
import type { HYEConversationExpand, HYEWorkspaceSetting } from './hyExpand'
import type { MessageUsage, TMError } from './message'
import type { Result } from './result'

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
export type ConversationInfoRes = Result<HYConversation>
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
  /** 结局：正常答完 / 被打断 / 失败 */
  status: 'done' | 'aborted' | 'error'
  /** 本轮用量 | turn-end 事件带出来的，有就写进 hy_turn.usage */
  usage?: MessageUsage
  /** 本轮错误 | 有就写进 hy_turn.error（轮级元信息，不进消息流、不发给模型） */
  error?: TMError
}
export type TurnCloseRes = Result
export type TurnCloseFun = (request: TurnCloseReq) => TurnCloseRes

// ========== 崩溃修复：把残留的 running 轮判成中断 | main 启动时调一次 无参 无IPC通道
export type TurnAbortStaleRes = Result
export type TurnAbortStaleFun = () => TurnAbortStaleRes
