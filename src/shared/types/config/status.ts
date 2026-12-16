/**
 * `status.json` 的形状
 *
 * 放：配置文件持久化的形状（窗口位置、最近 10 个会话 + 聊天滚动锚点、最近 5 个聚焦分组）
 * 不放：解析 / 序列化 / 读写（在 `main/config/file/status.ts`）、IPC 一次请求/响应（在 `ipcContract.ts`）
 */
export interface StatusWindowBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface StatusWindowState {
  /** null = 没有窗口记录，启动时用默认位置 */
  bounds: StatusWindowBounds | null
  maximized: boolean
}

export interface StatusScroll {
  anchorKey: string
  anchorTop: number
  scrollTop: number
}

export interface StatusRecentSession {
  conversationId: string
  /** 缺省 = 跟随底部 */
  scroll?: StatusScroll
}

export interface StatusState {
  version: 1
  window: StatusWindowState
  recentSessions: StatusRecentSession[]
  focusedGroups: string[]
}
