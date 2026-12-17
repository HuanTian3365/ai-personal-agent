import { useRef } from 'react'
import { SIDEBAR_WIDTH_MAX, SIDEBAR_WIDTH_MIN } from '@shared/types/config/status'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  width: number
  onWidthChange: (width: number) => void
  onWidthCommit?: (width: number) => void
}

function clamp(width: number): number {
  return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, Math.round(width)))
}

/** 侧边栏右缘拖拽条：拖时夹到 [min,max]；松手由调用方写 status.json */
export default function SidebarResizeHandle({
  width,
  onWidthChange,
  onWidthCommit
}: Props): React.JSX.Element {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null)
  const lastWidthRef = useRef(width)

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { startX: event.clientX, startWidth: width }
    lastWidthRef.current = width
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current
    if (drag === null) return
    const next = clamp(drag.startWidth + event.clientX - drag.startX)
    lastWidthRef.current = next
    onWidthChange(next)
  }

  function handlePointerEnd(event: React.PointerEvent<HTMLDivElement>): void {
    if (dragRef.current === null) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    onWidthCommit?.(lastWidthRef.current)
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="调整侧边栏宽度"
      data-action={UI_ACTIONS.sidebarResize.name}
      className="absolute inset-y-0 -right-1 z-30 hidden w-2 cursor-col-resize touch-none select-none after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2 after:bg-transparent hover:after:bg-sidebar-border md:block"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    />
  )
}
