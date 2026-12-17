/**
 * IPC 契约 | 每个通道的入参和出参
 *
 * 放: 描述[一次请求或响应长什么样]的类型 按ipc.ts的域分组
 * 不放: 实体(-> hyEntity.ts / hyExpand.ts) | 存储方法签名(-> storageContract.ts，这里只 re-export)
 *
 * 每个通道三件套: xxxReq入参(有参数才有) | xxxRes返回 | xxxFun函数签名 同组之间不空行
 * 入参一律聚成一个对象 参数名统一叫request | 跨进程传位置参数没法在main侧收窄 一个对象才好整体校验
 * Res里不放调用方用不上的data | 没人读就写Result不带泛型
 *
 * 存储方法（DatabaseRepository / Store）的 Req/Res/Fun 已独立到 storageContract.ts ——
 * 那是「数据库要什么前端就传什么」的单一真源，不该依赖这份「界面怎么跟后台说话」的通道契约。
 * 下面 `export type * from './storageContract'` 把它们原样再导出，老的 import 路径照常可用。
 */

import type { AgentEventEnvelope } from './agentEvent'
import type {
  LlmProviderEntryInput,
  LlmProviderProtocol,
  ProviderKind,
  ProviderState
} from './config/provider'
import type { StatusScroll, StatusState } from './config/status'
import type { HYEQueueItem } from './hyExpand'
import type { MessageEventSend, TurnMessage } from './message'
import type { Result } from './result'

export type * from './storageContract'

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
/** next-turn: 排队等本轮结束 next-step: 推进当前轮（插队） */
export type SendMode = 'next-turn' | 'next-step'

// ========== 发送的投递结果
/**
 * status 只表达「投递到哪」：sent = 已受理并发出 | queued = 正在生成，这条已进排队
 * 不是成功/失败判别 —— 成败只看外层 Result 的 success（只有入参非法才 false）
 */
export type SendOutcome = { status: 'sent' } | { status: 'queued' }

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

/** ====================  group  ==================== */

// ========== 打开分组目录 | 不进数据层，main 直接 shell.openPath
export interface GroupFolderReq {
  path: string
}
export type GroupFolderRes = Result
/** shell.openPath是异步的 这个通道去不掉Promise */
export type GroupFolderFun = (request: GroupFolderReq) => Promise<GroupFolderRes>

/** ====================  message  ==================== */

// ========== 消息列表 | 读 checkpoint，不进数据层
export interface MessageListReq {
  conversationId: string
}
export type MessageListRes = Result<TurnMessage[]>
export type MessageListFun = (request: MessageListReq) => MessageListRes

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

/** ====================  status  ==================== */

// ========== 读整份生命周期状态
export type StatusReadRes = Result<StatusState>
export type StatusReadFun = () => StatusReadRes

// ========== 打开会话 | 记入最近 10 条（去重置顶，保留已有滚动位置）
export interface StatusSessionOpenReq {
  conversationId: string
}
export type StatusSessionOpenRes = Result
export type StatusSessionOpenFun = (request: StatusSessionOpenReq) => StatusSessionOpenRes

// ========== 归档/失效 | 从最近 10 条移除，连同滚动位置
export interface StatusSessionArchiveReq {
  conversationId: string
}
export type StatusSessionArchiveRes = Result
export type StatusSessionArchiveFun = (request: StatusSessionArchiveReq) => StatusSessionArchiveRes

// ========== 更新聊天滚动位置 | scroll=null 表示跟随底部
export interface StatusScrollUpdateReq {
  conversationId: string
  scroll: StatusScroll | null
}
export type StatusScrollUpdateRes = Result
export type StatusScrollUpdateFun = (request: StatusScrollUpdateReq) => StatusScrollUpdateRes

// ========== 聚焦分组 | 记入最近 5 个
export interface StatusFocusGroupReq {
  groupKey: string
}
export type StatusFocusGroupRes = Result
export type StatusFocusGroupFun = (request: StatusFocusGroupReq) => StatusFocusGroupRes

// ========== 侧边栏展开状态/宽度
export interface StatusSidebarUpdateReq {
  open?: boolean
  width?: number
}
export type StatusSidebarUpdateRes = Result
export type StatusSidebarUpdateFun = (request: StatusSidebarUpdateReq) => StatusSidebarUpdateRes

/** ====================  provider  ==================== */

// ========== 读全部模型配置
export type ProviderListRes = Result<ProviderState>
export type ProviderListFun = () => ProviderListRes

// ========== 保存一条模型配置 | id 为空 = 新增，main 生成
/**
 * 通道按类型通用，kind 决定存进 provider.json 哪一组；
 * entry 目前只有大语言模型的形状，接入视觉 / 音频时按 kind 收窄成各自的入参。
 */
export interface ProviderSaveReq {
  kind: ProviderKind
  entry: LlmProviderEntryInput
}
export type ProviderSaveRes = Result
export type ProviderSaveFun = (request: ProviderSaveReq) => ProviderSaveRes

// ========== 删除一条模型配置
export interface ProviderDeleteReq {
  id: string
}
export type ProviderDeleteRes = Result
export type ProviderDeleteFun = (request: ProviderDeleteReq) => ProviderDeleteRes

// ========== 按协议拉模型列表 | 不落盘
export interface LlmFetchModelsReq {
  protocol: LlmProviderProtocol
  baseUrl: string
  apiKey: string
}
/** 拉回的候选模型 | 只用于勾选，不落盘 */
export interface LlmModelCandidate {
  id: string
  name: string
}
export type LlmFetchModelsRes = Result<LlmModelCandidate[]>
export type LlmFetchModelsFun = (request: LlmFetchModelsReq) => LlmFetchModelsRes

// ========== 按协议测试一个模型 | 发一条极短请求
export interface LlmTestModelReq {
  protocol: LlmProviderProtocol
  baseUrl: string
  apiKey: string
  modelId: string
}
/** 成功返回延迟（ms）；失败原因由 error 带回 */
export type LlmTestModelRes = Result<{ latencyMs: number }>
export type LlmTestModelFun = (request: LlmTestModelReq) => LlmTestModelRes
