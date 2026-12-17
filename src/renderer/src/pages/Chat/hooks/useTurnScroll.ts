import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { statusApi } from '@renderer/lib/ipc'
import type { StatusScroll } from '@shared/types/config/status'

/** 距底多少px内算在底部 */
const BOTTOM_THRESHOLD = 8
/** 离底多少px外才显示回到底部按钮 */
const BUTTON_THRESHOLD = 80
/** 滚动位置写盘防抖（ms） */
const SAVE_DELAY_MS = 500

interface Options {
  /** true:内容变高时跟随底部 | 流式期间传true */
  follow?: boolean
  /** 当前会话 id | null = 没有会话 */
  conversationId?: string | null
  /** 历史是否已加载完成 | 恢复锚点要等它 */
  ready?: boolean
}

interface TurnScroll {
  /** 滚动容器 */
  viewportRef: RefObject<HTMLDivElement | null>
  /** 内容容器 | 观察它的高度变化 */
  contentRef: RefObject<HTMLDivElement | null>
  /** 是否显示回到底部按钮 */
  showButton: boolean
  /** 滚动事件处理 | 挂到viewport的onScroll */
  handleScroll: () => void
  /** 滚到底部 */
  scrollToBottom: (behavior?: ScrollBehavior) => void
}

function isNearBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= BOTTOM_THRESHOLD
}

function findMessageElement(el: HTMLElement, anchorKey: string): HTMLElement | null {
  for (const row of el.querySelectorAll<HTMLElement>('[data-hy-message-id]')) {
    if (row.dataset.hyMessageId === anchorKey) return row
  }
  return null
}

/** 抓第一个可见消息块作为锚点；抓不到返回 null（按跟随底部处理） */
function captureAnchor(el: HTMLElement): StatusScroll | null {
  const container = el.getBoundingClientRect()
  if (container.height <= 0) return null
  let anchor: HTMLElement | null = null
  if (typeof document.elementsFromPoint === 'function') {
    const x = Math.min(
      container.right - 1,
      Math.max(container.left + 1, container.left + container.width / 2)
    )
    const y = container.top + 1
    for (const element of document.elementsFromPoint(x, y)) {
      if (!(element instanceof HTMLElement)) continue
      const row = element.closest<HTMLElement>('[data-hy-message-id]')
      if (row !== null && el.contains(row)) {
        anchor = row
        break
      }
    }
  }
  if (anchor === null) {
    for (const row of el.querySelectorAll<HTMLElement>('[data-hy-message-id]')) {
      const rect = row.getBoundingClientRect()
      if (rect.height <= 0) continue
      if (rect.bottom > container.top && rect.top < container.bottom) {
        anchor = row
        break
      }
    }
  }
  if (anchor === null) return null
  const key = anchor.dataset.hyMessageId
  if (key === undefined || key === '') return null
  return {
    anchorKey: key,
    anchorTop: anchor.getBoundingClientRect().top - container.top,
    scrollTop: el.scrollTop
  }
}

/**
 * 历史轮列表的滚动控制
 *
 * 三件事：判断是否在底部 / 内容变高时跟随 / 提供滚到底部；
 * 外加按会话记住聊天区滚动锚点（在底部时不存，回来跟随底部）。
 */
export function useTurnScroll({
  follow = false,
  conversationId = null,
  ready = true
}: Options = {}): TurnScroll {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  /** 是否在底部 | 用ref避免ResizeObserver读到旧值 */
  const atBottomRef = useRef(true)
  /** rAF句柄 | scroll事件节流 */
  const frameRef = useRef<number | null>(null)
  const [showButton, setShowButton] = useState(false)

  /** 当前会话 id | 切换时要先把上一条的滚动位置落一次 */
  const conversationRef = useRef<string | null>(conversationId)
  /** 最近一次捕获的滚动位置 | null = 在底部（跟随） */
  const latestScrollRef = useRef<StatusScroll | null>(null)
  /** 从 status.json 读到的该会话滚动位置 */
  const savedScrollRef = useRef<StatusScroll | null>(null)
  const savedLoadedRef = useRef(false)
  const restoreAppliedRef = useRef(false)
  /** 恢复成非底部时压住恢复时已在跑的那一轮跟随 */
  const suppressFollowRef = useRef(false)
  const prevFollowRef = useRef(follow)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** status 读取完成的版本号 | 触发恢复 effect */
  const [savedVersion, setSavedVersion] = useState(0)

  const saveScroll = useCallback((id: string | null, scroll: StatusScroll | null): void => {
    if (id === null) return
    void statusApi.scrollUpdate({ conversationId: id, scroll })
  }, [])

  const scheduleSave = useCallback((): void => {
    const id = conversationRef.current
    if (id === null) return
    if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null
      const el = viewportRef.current
      if (el === null) return
      const scroll = isNearBottom(el) ? null : captureAnchor(el)
      latestScrollRef.current = scroll
      saveScroll(id, scroll)
    }, SAVE_DELAY_MS)
  }, [saveScroll])

  /** 滚到底部 | 默认瞬时：平滑滚动期间中间 scroll 事件会误判“离开底部”，见 R-3 */
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = viewportRef.current
    if (!el) return
    atBottomRef.current = true
    el.scrollTo({ top: el.scrollHeight, behavior })
  }, [])

  /** 滚动时更新底部状态 | 只在按钮显隐翻转时setState；同时记录滚动锚点 */
  const handleScroll = useCallback(() => {
    if (frameRef.current !== null) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      const el = viewportRef.current
      if (!el) return
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight
      atBottomRef.current = distance <= BOTTOM_THRESHOLD
      setShowButton(distance > BUTTON_THRESHOLD)
      if (conversationRef.current !== null) {
        latestScrollRef.current = atBottomRef.current ? null : captureAnchor(el)
        scheduleSave()
      }
    })
  }, [scheduleSave])

  /** 内容高度变化时跟随底部 | ResizeObserver比依赖turns准 */
  useEffect(() => {
    const el = viewportRef.current
    const content = contentRef.current
    if (!el || !content) return
    const ro = new ResizeObserver(() => {
      if (atBottomRef.current) el.scrollTop = el.scrollHeight
      // 内容变高不一定触发 scroll 事件；这里补算一次，避免按钮显隐卡住
      setShowButton(el.scrollHeight - el.scrollTop - el.clientHeight > BUTTON_THRESHOLD)
    })
    ro.observe(content)
    return () => ro.disconnect()
  }, [])

  /** 开始流式时强制到底 | 自己发的消息在视口外也能看到；恢复成非底部时只压住恢复时已在跑的那一轮 */
  useEffect(() => {
    const prev = prevFollowRef.current
    prevFollowRef.current = follow
    if (!follow) return
    if (prev) {
      if (suppressFollowRef.current) return
    } else {
      // 新一轮开始（false→true）：总是滚到底，清掉恢复时的压制
      suppressFollowRef.current = false
    }
    scrollToBottom('auto')
  }, [follow, scrollToBottom])

  /** 切换会话：先落上一条的位置，再清空并读取这一条的滚动记录 */
  useEffect(() => {
    if (conversationRef.current !== conversationId) {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      const previous = conversationRef.current
      if (previous !== null) saveScroll(previous, latestScrollRef.current)
      conversationRef.current = conversationId
    }
    restoreAppliedRef.current = false
    savedLoadedRef.current = false
    savedScrollRef.current = null
    latestScrollRef.current = null
    suppressFollowRef.current = false
    if (conversationId === null) return
    let cancelled = false
    void statusApi.read().then((res) => {
      if (cancelled) return
      const item = res.success
        ? res.data.recentSessions.find((row) => row.conversationId === conversationId)
        : undefined
      savedScrollRef.current = item?.scroll ?? null
      latestScrollRef.current = savedScrollRef.current
      savedLoadedRef.current = true
      setSavedVersion((version) => version + 1)
    })
    return () => {
      cancelled = true
    }
  }, [conversationId, saveScroll])

  /** 历史加载完 + 滚动记录读到之后恢复位置；没有记录就跟随底部 */
  useEffect(() => {
    if (conversationId === null || !ready || !savedLoadedRef.current || restoreAppliedRef.current) {
      return
    }
    const el = viewportRef.current
    if (el === null) return
    restoreAppliedRef.current = true
    const saved = savedScrollRef.current
    if (saved === null) {
      atBottomRef.current = true
      el.scrollTop = el.scrollHeight
      latestScrollRef.current = null
      return
    }
    let target = saved.scrollTop
    const row = findMessageElement(el, saved.anchorKey)
    if (row !== null) {
      const container = el.getBoundingClientRect()
      target = el.scrollTop + (row.getBoundingClientRect().top - container.top) - saved.anchorTop
    }
    const max = Math.max(0, el.scrollHeight - el.clientHeight)
    el.scrollTop = Math.max(0, Math.min(max, target))
    const atBottom = isNearBottom(el)
    atBottomRef.current = atBottom
    setShowButton(el.scrollHeight - el.scrollTop - el.clientHeight > BUTTON_THRESHOLD)
    if (!atBottom) suppressFollowRef.current = true
    latestScrollRef.current = saved
  }, [conversationId, ready, savedVersion])

  /** 卸载时把最后位置落一次 */
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      const id = conversationRef.current
      if (id !== null) saveScroll(id, latestScrollRef.current)
    }
  }, [saveScroll])

  /** 卸载时清理rAF */
  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    },
    []
  )

  return { viewportRef, contentRef, showButton, handleScroll, scrollToBottom }
}
