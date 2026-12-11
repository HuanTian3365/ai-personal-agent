import { Annotation, MessagesAnnotation } from '@langchain/langgraph'

/**
 * 当前轮的运行态 | 跟着 checkpoint 一起落库
 *
 * pendingInsertIds: 这一轮还没被领走的插队 id。条件边读它决定要不要再跑一步，
 * 不再读进程内 Map —— 同一份 checkpoint 重放时走的边才一致（图可重放）。
 */
export interface TurnState {
  pendingInsertIds: string[]
}

/**
 * 图的状态 | 节点之间传递的就是这个对象
 *
 * messages: 用LangGraph预置的reducer 节点返回的消息追加进数组而不是覆盖
 *   这正是「对话历史」该有的语义 也是RemoveMessage(压缩时替换历史)能工作的前提
 * turn: 覆盖语义(不是追加) 节点每步返回「这一步之后还剩哪些插队没领」
 *
 * 以后要加的通道(摘要 待办 当前计划)都挂在Annotation.Root里
 * 注意: 加通道时loop侧只认messages 别把新通道的值当消息处理
 */
export const ChatState = Annotation.Root({
  messages: MessagesAnnotation.spec.messages,
  turn: Annotation<TurnState>({
    reducer: (_prev, next) => next,
    default: () => ({ pendingInsertIds: [] })
  })
})
