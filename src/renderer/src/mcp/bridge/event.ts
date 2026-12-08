import type { AgentEvent } from '@shared/types/agentEvent'

/** 实时事件通道名 | MCP 侧监听这个自定义事件，不解析 console */
const HUANYU_EVENT = 'huanyu:event'

/** 实时事件信封 | seq 与事件原样透传 */
export interface HuanyuEventDetail {
  seq: number
  event: AgentEvent
}

/**
 * 派发一条实时事件
 *
 * 位置由调用方决定：卡在「丢弃旧事件」之后、「攒起来」之前。
 */
export function emitHuanyuEvent(detail: HuanyuEventDetail): void {
  window.dispatchEvent(new CustomEvent<HuanyuEventDetail>(HUANYU_EVENT, { detail }))
}
