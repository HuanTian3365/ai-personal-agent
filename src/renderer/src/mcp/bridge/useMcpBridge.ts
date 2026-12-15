import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { AgentEvent } from '@shared/types/agentEvent'
import { emitHuanyuEvent } from './event'
import { touchWindowSeq, writeWindowState } from './state'
import type { McpBridgeDispatch, UseMcpBridgeParams, UseMcpBridgeResult } from './types'

/**
 * 测试桥总开关 | 正式发布后停用
 *
 * 停用有两种：把这个常量改 false（useTurns 那三行留着也不干活），
 * 或者直接删/注释 useTurns 里的 import、hook 调用、dispatch 三处。
 */
export const MCP_BRIDGE_ENABLED = true

/**
 * MCP 测试桥 | 把页面状态和实时事件暴露给外部调试端
 *
 * 只负责往窗口上写状态与派发事件，不参与业务逻辑：
 * 关掉它，页面该有的行为一点不少。
 */
export function useMcpBridge({
  conversationId,
  isReplying,
  isSending,
  queue,
  conversation,
  enabled = MCP_BRIDGE_ENABLED
}: UseMcpBridgeParams): UseMcpBridgeResult {
  /** 最后应用的实时事件 seq | 只跟着实时事件走，快照重放不动它 */
  const liveSeqRef = useRef(0)

  /** 状态变了就整体替换一次窗口对象，MCP 连上读一次即有初始态 */
  useEffect(() => {
    if (!enabled) return
    writeWindowState({
      version: 1,
      conversationId,
      isReplying,
      isSending,
      queue,
      queueCount: queue.length,
      archived: conversation?.archivedFlag ?? null,
      updatedAt: Date.now(),
      seq: liveSeqRef.current
    })
  }, [enabled, conversationId, conversation, isReplying, isSending, queue])

  /**
   * 派发一条实时事件
   *
   * 引用保持稳定：调用方在只随 conversationId 重装的 effect 里用它，
   * 引用变了就得重订阅。
   */
  const dispatch = useCallback<McpBridgeDispatch>(
    (seq: number, event: AgentEvent) => {
      if (!enabled) return
      liveSeqRef.current = seq
      emitHuanyuEvent({ seq, event })
      // seq 不经过 state 不会触发上面那个 effect，这里直接补写窗口对象
      touchWindowSeq(seq)
    },
    [enabled]
  )

  /** 返回值也保持稳定，同 dispatch 的理由 */
  return useMemo(() => ({ dispatch }), [dispatch])
}
