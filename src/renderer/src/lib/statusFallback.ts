import type { useNavigate } from 'react-router'
import { conversationApi, statusApi } from './ipc'

type Navigate = ReturnType<typeof useNavigate>

/**
 * 从最近 10 条里找第一个可用会话并打开：
 * 不存在 / 已归档的项从记录里移除；都没有就回 `/`。
 *
 * 不算「打开」——不调用 sessionOpen，不改变最近 10 条顺序。
 */
export async function fallbackToRecentSession(navigate: Navigate): Promise<void> {
  const res = await statusApi.read()
  if (!res.success) {
    navigate('/', { replace: true })
    return
  }
  let target: string | null = null
  for (const item of res.data.recentSessions) {
    const info = await conversationApi.conversationInfo({ id: item.conversationId })
    if (info.success && !info.data.archivedFlag) {
      if (target === null) target = item.conversationId
    } else {
      await statusApi.sessionArchive({ conversationId: item.conversationId })
    }
  }
  if (target !== null) navigate(`/chat/${target}`, { replace: true })
  else navigate('/', { replace: true })
}
