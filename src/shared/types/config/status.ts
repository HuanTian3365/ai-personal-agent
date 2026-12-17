/**
 * `status.json` 的形状
 *
 * 放：配置文件持久化的形状（窗口位置、最近 10 个会话 + 聊天滚动锚点、最近 5 个聚焦分组、侧边栏展开状态与宽度）
 * 不放：解析 / 序列化 / 读写（在 `main/config/file/status.ts`）、IPC 一次请求/响应（在 `ipcContract.ts`）
 */

/** 侧边栏展开宽度（px）| main 的解析夹取与 renderer 拖拽条共用 */
export const SIDEBAR_WIDTH_MIN = 200
export const SIDEBAR_WIDTH_MAX = 480
export const SIDEBAR_WIDTH_DEFAULT = 256

export interface StatusSidebarState {
  open: boolean
  /** 展开宽度（px），收起时不用它 */
  width: number
}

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
  sidebar: StatusSidebarState
}
