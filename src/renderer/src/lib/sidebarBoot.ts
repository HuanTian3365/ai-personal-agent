import { SIDEBAR_WIDTH_DEFAULT } from '@shared/types/config/status'
import type { StatusSidebarState } from '@shared/types/config/status'

/**
 * 首帧之前的侧边栏初始状态
 *
 * main.tsx 在 render 前先读一次 status.json 填进来，RootLayout 首帧就能用保存值；
 * 否则首帧先用默认宽度，IPC 回来后再改，侧栏会补一段 200ms 的宽度过渡。
 */
let initialSidebar: StatusSidebarState = { open: true, width: SIDEBAR_WIDTH_DEFAULT }

export function getInitialSidebarState(): StatusSidebarState {
  return initialSidebar
}

export function setInitialSidebarState(next: StatusSidebarState): void {
  initialSidebar = next
}
