/**
 * 一轮接一轮的驱动循环。
 *
 * 每轮从队头领一条 next-turn 当发起消息 队列空就退出 用户中断也退出(队列留着等手动发)。
 * 只做编排: 队列归 queue.ts 台账与推送归 run.ts 一轮里干什么归 core。
 */

import { sendMessage, setInsertSource } from '@core/export'
import type { AgentEvent } from '@shared/types/agentEvent'
import type { MessageEventSend } from '@shared/types/message'
import type { SendMode, SendOutcome } from '@shared/types/ipcContract'
import { getRepository } from '../database'
import { broadcast } from '../ipc/broadcast'
import {
  claimAllInserts,
  claimInserts,
  claimNextTurn,
  dropClaimed,
  listQueue,
  pushQueue,
  remainingInserts,
  settleInserts
} from './queue'
import {
  beginTurn,
  emitInsertBlock,
  emitQueue,
  finishRun,
  isRunning,
  recordEvent,
  revokeInsertBlock,
  startRun
} from './run'

/**
 * 提交一条消息。
 *
 * 会话空闲->入队并起驱动(队列里若有上次中断留下的,会先发它们,先进先出)
 * 会话在跑+insert->入队next-step 并立即画进当前轮
 * 会话在跑+queue->入队next-turn 等本轮结束
 */
export function submitMessage(props: {
  /** 会话id */
  conversationId: string
  /** 用户发送内容 */
  message: MessageEventSend
  /** 发送模式:排队/插队 */
  mode: SendMode
}): SendOutcome {
  const { conversationId, message, mode } = props
  const text = message.content ?? ''

  // 生成中
  if (isRunning(conversationId)) {
    // 插入
    if (mode === 'insert') {
      const queue = pushQueue(conversationId, text, 'next-step')
      const item = queue.at(-1)
      if (item !== undefined) emitInsertBlock(conversationId, item)
      emitQueue(conversationId, queue)
      return { status: 'sent' }
    }
    const queue = pushQueue(conversationId, text, 'next-turn')
    emitQueue(conversationId, queue)
    return { status: 'queued' }
  }

  // 空闲:新消息也走队列 让上次中断留下的旧消息天然排在新消息前面
  const pendingBefore = listQueue(conversationId).length
  const queue = pushQueue(conversationId, text, 'next-turn')
  // 只有队列里本来就有东西(上次中断留下的)才推给界面
  // 否则这一条马上会被驱动领走 推出去只会在排队区闪一下
  if (pendingBefore > 0) emitQueue(conversationId, queue)
  const controller = startRun(conversationId)
  if (controller === null) return { status: 'queued' }
  void drive(conversationId, controller)
  return { status: 'sent' }
}

/**
 * 驱动循环
 *
 * 每轮领一条next-turn(排队)消息,跑一轮,跑完再领,领不到就退出
 */
async function drive(conversationId: string, controller: AbortController): Promise<void> {
  /** 本轮是否已经发过 turn-start（界面据此建这条轮）| 失败在 turn-start 之前时，要补一个界面才有轮挂错误 */
  let turnStarted = false
  /** 本轮是否已经收过 turn-end（core 正常/中断/报错都会先发它）| 用来判断失败是不是已经报过 */
  let turnEnded = false
  const emit = (event: AgentEvent): void => {
    if (event.type === 'turn-start') turnStarted = true
    // 一轮结局以 core 的 turn-end 为权威（不靠 signal.aborted 反推，避免「跑完但 signal 也已 abort」的竞态）
    if (event.type === 'turn-end') {
      turnEnded = true
      getRepository().turnClose({
        id: event.turnId,
        conversationId,
        status: event.status,
        usage: event.usage,
        error: event.error
      })
    }
    broadcast(recordEvent(event))
  }

  /**
   * 本轮收尾：把没用掉的插队项统一降级为排队，并撤回界面上那几块
   *
   * 正常(done)与异常(throw)都走这里；中断(aborted)的已插入项由 core 的 emitAborted
   * 先取走落库，这里 settle 时队列里已经没有 next-step，自然什么都不做。
   */
  const settleRound = (completed: boolean): void => {
    if (completed) dropClaimed(conversationId)
    for (const item of settleInserts(conversationId)) {
      revokeInsertBlock(conversationId, item.id)
    }
  }

  try {
    while (true) {
      // 取出一条排队消息
      const next = claimNextTurn(conversationId)
      if (next === null) break
      // 通知界面:排队列表更新(被取走一条)
      emitQueue(conversationId, listQueue(conversationId))
      beginTurn(conversationId, next.id)
      // 把"去哪取插队消息"的回调注册给 core，core 在每次调模型前自己去取
      const unregister = setInsertSource(conversationId, {
        take: () => claimInserts(conversationId).map((item) => ({ id: item.id, text: item.text })),
        takeAll: () =>
          claimAllInserts(conversationId).map((item) => ({ id: item.id, text: item.text })),
        release: () => settleRound(false),
        remaining: () => remainingInserts(conversationId)
      })

      try {
        // 开轮落库 | 轮 id = 本轮用户消息 id；seq / start_seq 由实现算（失败也进 catch，不再静默）
        getRepository().turnOpen({ id: next.id, conversationId })
        // 发送消息
        await sendMessage({
          conversationId,
          message: { content: next.text },
          messageId: next.id,
          emit,
          signal: controller.signal
        })
        // 正常跑完：删掉已消费的，剩下的插队项降级排队；中断时 next-step 已被 core 取走
        settleRound(!controller.signal.aborted)
      } catch (err) {
        // core 抛、main 不许吞：loop 之外的失败（init / turnOpen / 接线）不会有任何事件，
        // 用户会停在「生成中」甚至一片空白。loop 内失败已由 core 先发 error 块 + turn-end，这里不重复；
        // 没发过 turn-end 说明失败在 loop 外：先确保界面有这条轮（turn-start 之前失败就补一个），
        // 再补一条来源 internal 的 error 块 + 结束这一轮，让界面能说出「哪一层失败」。
        if (!turnEnded) {
          if (!turnStarted) {
            emit({
              type: 'turn-start',
              conversationId,
              turn: {
                id: next.id,
                user: { type: 'user', id: next.id, content: next.text, time: Date.now() },
                items: [],
                status: 'running',
                usage: {
                  inputTokens: 0,
                  outputTokens: 0,
                  cacheReadTokens: 0,
                  cacheWriteTokens: 0,
                  totalTokens: 0
                },
                startTime: Date.now(),
                endTime: 0
              }
            })
          }
          const errBlock = {
            type: 'error' as const,
            id: `${next.id}:error`,
            message: '这一轮启动失败，请重试或新建对话。',
            source: 'ipc' as const,
            detail: err instanceof Error ? err.message : String(err)
          }
          emit({ type: 'block-add', conversationId, turnId: next.id, block: errBlock })
          emit({
            type: 'turn-end',
            conversationId,
            turnId: next.id,
            status: 'error',
            error: errBlock
          })
        } else {
          console.error('[drive] 轮失败（core 已报过）:', err instanceof Error ? err.message : err)
        }
        // 这一轮没用完的插队项还回去
        settleRound(false)
      } finally {
        unregister()
      }
      // 界面:排队列表更新
      emitQueue(conversationId, listQueue(conversationId))
      // 本轮收尾，清掉「已开始 / 已结束」标记，下一轮重新判
      turnStarted = false
      turnEnded = false
      // 用户中断就不接着发下一条
      if (controller.signal.aborted) break
    }
  } finally {
    finishRun(conversationId)
    /** 更新界面的排队列表(一般情况下是空的,被消费完了) */
    emitQueue(conversationId, listQueue(conversationId))
  }
}
