import { useSyncExternalStore } from 'react'
import { statusApi } from './ipc'

let focusedGroups: string[] = []
const listeners = new Set<() => void>()

export function getFocusedGroups(): string[] {
  return focusedGroups
}

export function setFocusedGroups(next: string[]): void {
  focusedGroups = next
  for (const listener of listeners) listener()
}

export function subscribeFocusedGroups(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 当前聚焦分组缓存（最新在前）| 与 main 的 status.json 同步 */
export function useFocusedGroups(): string[] {
  return useSyncExternalStore(subscribeFocusedGroups, getFocusedGroups, getFocusedGroups)
}

/** 会话所属分组 key：普通分组用 groupId，未分组用 '<workspaceId>:ungrouped' */
export function groupKeyOfConversation(conversation: {
  groupId: string | null
  workspaceId: string
}): string {
  return conversation.groupId ?? `${conversation.workspaceId}:ungrouped`
}

/** 从 main 重新读聚焦分组缓存 */
export async function refreshFocusedGroups(): Promise<void> {
  const res = await statusApi.read()
  if (res.success) setFocusedGroups(res.data.focusedGroups)
}

/** 聚焦一个分组：main 维护去重/上限，本地缓存跟着刷新 */
export async function focusGroup(groupKey: string): Promise<void> {
  await statusApi.focusGroup({ groupKey })
  await refreshFocusedGroups()
}
