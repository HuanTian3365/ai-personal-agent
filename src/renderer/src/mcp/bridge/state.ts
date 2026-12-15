import type { HuanyuWindowState } from './types'

declare global {
  interface Window {
    /** 幻雨页面状态 | 只由 useMcpBridge 维护，页面开着就一直有 */
    __huanyuState?: HuanyuWindowState
  }
}

/**
 * 把当前状态整体写到窗口上
 *
 * MCP 侧读这一份，不解析 console。值整体替换，对象本身不删（连上读一次就有初始态）。
 */
export function writeWindowState(state: HuanyuWindowState): void {
  window.__huanyuState = state
}

/**
 * 只补写 seq 与 updatedAt
 *
 * 多数实时事件不改 useTurns 里那些 state，不会触发同步 effect，
 * 所以事件回调里要单独补这一笔，别把同步 effect 当成 seq 的唯一出口。
 */
export function touchWindowSeq(seq: number): void {
  if (window.__huanyuState !== undefined) {
    window.__huanyuState.seq = seq
    window.__huanyuState.updatedAt = Date.now()
  }
}
