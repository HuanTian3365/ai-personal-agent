import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { conversationApi, statusApi } from '@renderer/lib/ipc'
import { fallbackToRecentSession } from '@renderer/lib/statusFallback'
import { focusGroup, groupKeyOfConversation, refreshFocusedGroups } from '@renderer/lib/statusFocus'

/**
 * 生命周期状态的 renderer 侧接线：
 * 1. 启动时在 `/` 恢复最近会话（失效项移除，没有回 `/`）
 * 2. 路由进入真实且未归档的会话时记入最近 10 条（草稿/归档会话不记）
 */
export function useStatusLifecycle(): void {
  const navigate = useNavigate()
  const location = useLocation()
  const restoredRef = useRef(false)
  const lastRecordedRef = useRef<string | null>(null)

  // 启动恢复：只在根路由做一次；恢复不算「打开」，不刷新顺序
  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    void refreshFocusedGroups()
    if (location.pathname !== '/') return
    void fallbackToRecentSession(navigate)
  }, [location.pathname, navigate])

  // 打开会话：真实且未归档才记入最近 10 条；草稿（带 groupKey）也聚焦它所在分组
  useEffect(() => {
    const match = /^\/chat\/([^/]+)\/?$/.exec(location.pathname)
    const id = match?.[1]
    if (id === undefined || id === '') {
      lastRecordedRef.current = null
      return
    }
    if (lastRecordedRef.current === id) return
    const targetId: string = id
    lastRecordedRef.current = targetId
    const draftGroupKey = new URLSearchParams(location.search).get('groupKey')
    let cancelled = false
    async function record(): Promise<void> {
      const info = await conversationApi.conversationInfo({ id: targetId })
      if (cancelled) return
      if (!info.success) {
        // 草稿：库里还没有；有 groupKey 就聚焦它所在的分组
        if (draftGroupKey !== null) await focusGroup(draftGroupKey)
        return
      }
      if (info.data.archivedFlag) return
      await statusApi.sessionOpen({ conversationId: targetId })
      if (cancelled) return
      await focusGroup(groupKeyOfConversation(info.data))
    }
    void record()
    return () => {
      cancelled = true
    }
  }, [location.pathname, location.search])
}
