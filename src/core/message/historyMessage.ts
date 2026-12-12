import type { AIMessage, BaseMessage, ToolMessage } from '@langchain/core/messages'
import { getChatGraph } from '@core/graph/chat'
import { getCheckpointStore } from '@core/graph/checkpoint'
import { addUsage } from '@core/utils/usage'
import type { TurnMessageBlock, TMTool, TurnMessage, TMError } from '@shared/types/message'
import { parseContent, parseReasoning } from './parseStream'

/** 读一个会话的全部历史消息 */
export async function getHistoryMessage(conversationId: string): Promise<TurnMessage[]> {
  const graph = getChatGraph()
  // 根据会话ID获取最新快照
  const snapshot = await graph.getState({ configurable: { thread_id: conversationId } })
  // 读取快照消息
  const messages = snapshot.values?.messages ?? []
  // 轮的状态以轮表为准（消息上的 aborted 标记降级为终止凭证，只在轮表缺这一行时兜底）
  const turns = getCheckpointStore().listTurns(conversationId)
  return parseLangChainMessage(messages, turns)
}

/**
 * 将checkpoint的消息转成界面消息
 *
 * 规则:按消息的 turn_id 分组——同一个 turn_id 归进同一轮，turn_id 变了就开新轮
 * （turn_id = 该轮首条用户消息 id，见 hy_turn；不再靠「非插入用户消息」推断轮边界）
 *
 * 按顺序落在items里,工具结果不单独成块,按tool_call_id填回对应调用
 */
function parseLangChainMessage(
  messages: BaseMessage[],
  turnRows: { id: string; status: string; error: string | null }[]
): TurnMessage[] {
  /** 轮表里每轮的状态 | 投影的 status 从这里取 */
  const statusById = new Map(turnRows.map((row) => [row.id, row.status]))
  /** 轮表里每轮的错误 | 有就投影成 error 块（与实时块同 id） */
  const errorById = new Map(
    turnRows.filter((row) => row.error !== null).map((row) => [row.id, row.error as string])
  )
  /** 所有轮消息 */
  const result: TurnMessage[] = []
  /** 获取当前轮(最新轮) */
  const currentTurn = (): TurnMessage | undefined => result[result.length - 1]
  /** 当前轮 id | 用来判断「turn_id 变了没有」 */
  let currentTurnId: string | null = null

  messages.forEach((msg, index) => {
    // tipsIsHide 的提示只发给模型 不进界面 | 放在最前 免得它改轮结束时间
    if (msg.HYEMessageCustom?.tipsIsHide === true) return
    // 这条消息属于哪一轮 | 无轮为 null（防御：清库后正常都有）
    const turnId = msg.HYMessage?.turnId ?? null
    // 消息id
    const id = msg.id ?? `msg-${index}`
    // 当前消息产生时间
    const ts = msg.HYMessage?.createdAt ?? 0
    try {
      /** ====================  用户消息|插入消息  ==================== */
      if (msg.type === 'human') {
        const insertFlag = msg.HYEMessageCustom?.insertFlag === true
        insertTurn(
          {
            id,
            type: 'user',
            time: ts,
            content: parseContent(msg.content),
            // 只有插入才带expandInfo,普通发起不带
            ...(insertFlag ? { expandInfo: { insertFlag: true } } : {})
          },
          ts,
          turnId
        )
        return
      }
      /** ====================  助手消息|思考内容  ==================== */
      if (msg.type === 'ai') {
        const ai = msg as AIMessage
        const text = parseContent(msg.content)
        const reasoning = parseReasoning(msg)
        const toolCalls = ai.tool_calls ?? []

        const turn = currentTurn()
        // 统计用量信息 | 一轮内多次模型调用逐次累加
        if (turn !== undefined) {
          turn.usage = addUsage(turn.usage, ai.usage_metadata)
        }

        // 会话是否被中断 | 轮状态以轮表为准，轮表缺这一行时才用标记兜底
        const aborted = msg.HYEMessageCustom?.aborted === true
        if (aborted && turn !== undefined) {
          // 带中断标记的这条是「中断时正在流式输出、这次调用没落盘」才补写的半截消息，
          // 它的量 provider 拿不到 → 这一轮用量不完整（中断落在工具执行期间不会补这条，量是完整的）
          turn.usageIncomplete = true
          if (!statusById.has(turn.id)) turn.status = 'aborted'
        }

        if (text !== '') {
          insertTurn(
            {
              id,
              type: 'assistant',
              content: text,
              // 没有思考就不带这个字段
              ...(reasoning === ''
                ? {}
                : { reasoning: { id, type: 'reasoning', content: reasoning, status: 'done' } })
            },
            ts,
            turnId
          )
        } else if (reasoning !== '') {
          // 有思考,没正文,思考单独成块
          insertTurn({ id, type: 'reasoning', content: reasoning, status: 'done' }, ts, turnId)
        } else if (!aborted && toolCalls.length === 0) {
          // 空响应:既没正文也没思考也没工具调用,兜底成错误块
          // 被中断的那条正常就是空的,不算错误
          insertTurn(
            {
              id,
              type: 'error',
              message: '这条消息没有内容（既没正文、也没思考、也没工具调用）。',
              source: 'history'
            },
            ts,
            turnId
          )
        }

        // 处理ai发起的工具调用,每个发起调用作为一个工具块,工具结果按id回填
        toolCalls.forEach((call, callIndex) => {
          insertTurn(
            {
              id: call.id || `tool-${index}-${callIndex}`,
              type: 'tool',
              name: call.name,
              args: (call.args ?? null) as Record<string, unknown> | null,
              result: null,
              // 结果还没回填 先记成正在跑 | ToolMessage 到了再改成 done / error
              // 一直没等到就保持 running 不下结论:可能还在跑 也可能断了 这一层判不出来
              status: 'running'
            } as TMTool,
            ts,
            turnId
          )
        })
        return
      }

      /** ====================  工具结果:按tool_call_id填回对应的块  ==================== */
      if (msg.type === 'tool') {
        const toolMessage = msg as ToolMessage
        const target = findToolBlock(toolMessage.tool_call_id)
        if (target !== undefined) {
          target.result = parseContent(toolMessage.content)
          target.status = toolMessage.status === 'error' ? 'error' : 'done'
        }
        return
      }

      /** ====================  提示内容  ==================== */
      // generic(ChatMessage) 是本项目 tips 的主载体 靠 type 判定 不打额外标记
      // system 是协议层兜底 万一 state 里出现 SystemMessage 也投影成 tips
      if (msg.type === 'generic' || msg.type === 'system') {
        insertTurn({ id, type: 'tips', content: parseContent(msg.content) }, ts, turnId)
        return
      }

      /** ====================  未知消息  ==================== */
      insertTurn({ id, type: 'unknown', rawType: 'BaseMessage', raw: msg }, ts, turnId)
    } finally {
      // 每次循环结束都更新轮结束时间,这样轮结束时间就是最后一条消息的时间
      const turn = currentTurn()
      if (turn !== undefined && ts > 0) turn.endTime = ts
    }
  })

  // 轮级错误落过库：统一补到每轮末尾（id 与实时块同源，重放时不会重复）
  for (const turn of result) {
    const raw = errorById.get(turn.id)
    if (raw === undefined) continue
    try {
      const parsed = JSON.parse(raw) as {
        message: string
        source: TMError['source']
        detail?: string
      }
      turn.items.push({
        type: 'error',
        id: `${turn.id}:error`,
        message: parsed.message,
        source: parsed.source,
        ...(parsed.detail === undefined ? {} : { detail: parsed.detail })
      })
    } catch {
      // 坏数据忽略，不让投影整轮失败
    }
  }

  return result

  /**
   * 根据ID寻找工具块,用于工具结果回填
   */
  function findToolBlock(toolCallId: string): TMTool | undefined {
    for (let i = result.length - 1; i >= 0; i -= 1) {
      const turn = result[i]
      if (turn === undefined) continue
      for (let j = turn.items.length - 1; j >= 0; j -= 1) {
        const item = turn.items[j]
        if (item !== undefined && item.type === 'tool' && item.id === toolCallId) return item
      }
    }
    return undefined
  }

  /** 轮表状态 → 投影状态 | 只认 aborted/error，其余都算 done（running 不该出现在历史里） */
  function toTurnStatus(raw: string | undefined): TurnMessage['status'] {
    return raw === 'aborted' || raw === 'error' ? raw : 'done'
  }

  /** 轮消息构建 */
  function insertTurn(content: TurnMessageBlock, ts: number, turnId: string | null): void {
    // 第一条消息,或 turn_id 变了 -> 开新的一轮
    if (result.length === 0 || turnId !== currentTurnId) {
      currentTurnId = turnId
      result.push({
        // 轮 id 用 turn_id（=该轮首条用户消息 id），没有就退回这条消息的 id
        id: turnId ?? content.id,
        user: null,
        items: [],
        // 状态从轮表取；轮表缺这一行（老数据/防御）就按 done
        status: toTurnStatus(statusById.get(turnId ?? '')),
        usage: {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          totalTokens: 0
        },
        startTime: ts,
        endTime: ts
      })
    }
    // 获取当前轮
    const turn = currentTurn()
    if (turn === undefined) return
    // 插入用户消息
    if (content.type === 'user' && content.expandInfo?.insertFlag !== true) {
      turn.user = content
    }
    // 插入ai消息
    else {
      turn.items.push(content)
    }
  }
}
