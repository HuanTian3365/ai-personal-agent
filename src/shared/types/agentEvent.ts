import type { MessageUsage, MessageEventSend, TMError, TMErrorSource } from '@shared/types/message'
import type { HYEQueueItem } from './hyExpand'

/**
 * 推给渲染层的事件流 (AE)
 *
 * 放: 事件本体 + 推送信封 事件里嵌的领域形状只引用 不在这里定义
 * 不放: 为了绕开依赖环从别处搬进来的形状 | 一次请求或响应的形状(-> ipcContract.ts)
 */
/** 全部事件 | 纯数据 不含seq之类的传输字段 */
export type AgentEvent =
  | AETurnStart
  | AETurnEnd
  | AEReasoningStart
  | AEReasoningDelta
  | AEReasoningEnd
  | AEAssistantStart
  | AEAssistantDelta
  | AEAssistantEnd
  | AEToolStart
  | AEToolArgs
  | AEToolEnd
  | AEBlockAdd
  | AEBlockRemove
  | AEQueue
  | AETitle

/**
 * 事件信封
 *
 * 给事件加一个推送序号 渲染层拿它区分[快照已包含]和[快照之后才到]
 */
export interface AgentEventEnvelope {
  /** 全局递增 由main填 */
  seq: number
  event: AgentEvent
}

/** ====================  事件实现  ==================== */
// 公共实现
interface AEBlockBase {
  conversationId: string
  /** 用用户消息的id当轮id */
  turnId: string
  /** AI消息用chunk.id 工具用tool_call_id */
  blockId: string
}

/** 开一轮 */
export interface AETurnStart {
  type: 'turn-start'
  conversationId: string
  /** 轮 id = 用户发起消息的 id */
  turnId: string
  /** 用户发起的那条消息 | 轮的空壳（items / usage / 时间）由渲染层建 */
  user: MessageEventSend
}
/** 结束一轮 */
export interface AETurnEnd {
  type: 'turn-end'
  conversationId: string
  /** 用用户消息的id当轮id */
  turnId: string
  /** running不会出现在这里 */
  status: 'done' | 'aborted' | 'error'
  usage?: MessageUsage
  /** 轮级错误 | 落 hy_turn.error，刷新后投影重建 */
  error?: TMError
  /**
   * 这一轮用量是否不完整
   *
   * 中断发生在模型流式输出中途时，被掐断的那次调用 provider 只在流末尾给 usage，客户端拿不到，
   * 这轮用量只含中断前已完成的调用。为 true 时界面要如实标注「不完整」。
   * 中断落在工具执行期间（内容已落盘）时用量是完整的，为 false 或省略。
   */
  usageIncomplete?: boolean
  endTime?: number
}

/** 开始一段思考 */
export interface AEReasoningStart extends AEBlockBase {
  type: 'reasoning-start'
}
/** 思考中 */
export interface AEReasoningDelta extends AEBlockBase {
  type: 'reasoning-delta'
  /** 这一片 不是累计 */
  text: string
}
/** 思考结束 */
export interface AEReasoningEnd extends AEBlockBase {
  type: 'reasoning-end'
}

/** 开始一段回复 */
export interface AEAssistantStart extends AEBlockBase {
  type: 'assistant-start'
}
/** 回复中 */
export interface AEAssistantDelta extends AEBlockBase {
  type: 'assistant-delta'
  /** 这一片 不是累计 */
  text: string
}
/** 回复结束 */
export interface AEAssistantEnd extends AEBlockBase {
  type: 'assistant-end'
  modelName?: string
  modelProvider?: string
}

/** 开始调工具 */
export interface AEToolStart extends AEBlockBase {
  type: 'tool-start'
  name: string
}
/** 工具参数到了 */
export interface AEToolArgs extends AEBlockBase {
  type: 'tool-args'
  /** 模型给的原始参数 */
  args: Record<string, unknown> | null
}
/** 工具跑完了 */
export interface AEToolEnd extends AEBlockBase {
  type: 'tool-end'
  status: 'done' | 'error'
  result: string
}

/** 临时插一个块 | 不走流式 一次给全 | 只给事实，块形状由渲染层造 */
export type AEBlockAdd = AEBlockAddUserInsert | AEBlockAddError

/** 生成中插队的用户消息块 */
export interface AEBlockAddUserInsert {
  type: 'block-add'
  conversationId: string
  /** 用用户消息的id当轮id */
  turnId: string
  kind: 'user-insert'
  /** 块 id = 这条用户消息 id */
  blockId: string
  /** 用户消息内容 */
  content: string
}
/** 错误块 | 模型失败 / 中断收尾失败 / 内部失败 */
export interface AEBlockAddError {
  type: 'block-add'
  conversationId: string
  turnId: string
  kind: 'error'
  /** 块 id = `${turnId}:error`，与投影同源 */
  blockId: string
  message: string
  source: TMErrorSource
  detail?: string
}

/** 撤掉一个块 | 插队没被本轮领走时回滚 */
export interface AEBlockRemove {
  type: 'block-remove'
  conversationId: string
  /** 用用户消息的id当轮id */
  turnId: string
  blockId: string
}

/** 标题变了 */
export interface AETitle {
  type: 'title'
  conversationId: string
  title: string
}

/** 排队区变了 | 整份推过去 不是增量 */
export interface AEQueue {
  type: 'queue'
  conversationId: string
  queue: HYEQueueItem[]
}
