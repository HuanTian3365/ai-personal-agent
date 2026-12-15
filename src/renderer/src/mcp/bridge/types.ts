import type { AgentEvent } from '@shared/types/agentEvent'
import type { HYEQueueItem } from '@shared/types/hyExpand'
import type { HYConversation } from '@shared/types/hyEntity'

/**
 * 挂在 window 上的幻雨页面状态 | 测试桥(MCP)连上读一次拿初始态
 *
 * 只加字段不改名：MCP 侧已按这份契约写好。version 变了表示结构有变。
 */
export interface HuanyuWindowState {
  version: 1
  conversationId: string | null
  isReplying: boolean
  isSending: boolean
  queue: HYEQueueItem[]
  queueCount: number
  /** 草稿页没有会话为 null | 正常 false、已归档 true */
  archived: boolean | null
  updatedAt: number
  /** 最后应用的实时信封 seq | 闭合「读状态」与「装监听」之间的窗口 */
  seq: number
}

/**
 * useMcpBridge 的入参
 *
 * 都是 useTurns 手里现成的值：桥自己不存业务状态，只按这份快照往窗口写。
 */
export interface UseMcpBridgeParams {
  /** 当前会话 | 草稿页为 null */
  conversationId: string | null
  /** 回复状态 | Agent 是否正在回复 */
  isReplying: boolean
  /** 发送状态 | 是否正在发送 */
  isSending: boolean
  /** 排队区内容 */
  queue: HYEQueueItem[]
  /** 会话信息 | 草稿或加载中为 null，归档状态从它的 archivedFlag 取 */
  conversation: HYConversation | null
  /** 是否启用桥 | 不传取 MCP_BRIDGE_ENABLED，传 false 时整座桥静默不干活 */
  enabled?: boolean
}

/**
 * 实时事件派发
 *
 * seq 与事件原样透传：只跟着实时事件走，重放路径不调用。
 */
export type McpBridgeDispatch = (seq: number, event: AgentEvent) => void

/** useMcpBridge 的返回值 | useTurns 只用 dispatch 这一项 */
export interface UseMcpBridgeResult {
  /** 派发一条实时事件 | 更新 seq、派发自定义事件、补写窗口状态 */
  dispatch: McpBridgeDispatch
}
