import type { Database } from '../../types'
import type { HYEWorkspaceSetting } from '@shared/types/hyExpand'

/** 视图偏好的默认值 | 库里没写、写坏了、值不认识，一律落回这一份 */
export const DEFAULT_WORKSPACE_SETTING: Required<HYEWorkspaceSetting> = {
  sortMode: 'manual',
  archiveFilter: 'hide'
}

/**
 * 解析 hy_workspace.setting
 *
 * 只认这两个 key 的两个合法值，其余一律走默认：
 * 这一列是给人手改也不该炸的地方，不抛错、不迁移。
 */
export function parseWorkspaceSetting(raw: unknown): Required<HYEWorkspaceSetting> {
  let parsed: HYEWorkspaceSetting = {}
  if (typeof raw === 'string' && raw !== '') {
    try {
      const value = JSON.parse(raw) as unknown
      if (value !== null && typeof value === 'object') parsed = value as HYEWorkspaceSetting
    } catch {
      // 写坏了就当没写
    }
  }
  const sortMode = parsed.sortMode
  const archiveFilter = parsed.archiveFilter
  return {
    sortMode: sortMode === 'recent' ? 'recent' : DEFAULT_WORKSPACE_SETTING.sortMode,
    archiveFilter:
      archiveFilter === 'all' || archiveFilter === 'only'
        ? archiveFilter
        : DEFAULT_WORKSPACE_SETTING.archiveFilter
  }
}

/**
 * 组内新对话的 sort_index
 * 取当前最大值 +1 插到最前 | 列表按 sort_index 倒序读 越大的越靠前
 * 空组为 0
 */
export function nextConversationSortIndex(database: Database, groupId: string | null): number {
  const sql =
    groupId === null
      ? 'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_conversation WHERE group_id IS NULL'
      : 'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_conversation WHERE group_id = ?'
  const stmt = database.prepare(sql)
  const row = (groupId === null ? stmt.get() : stmt.get(groupId)) as { n: number }
  return row.n
}

/**
 * 工作区内新分组的 sort_index
 * 该工作区所有分组取最大序号+1 | 不过滤default_flag: 默认分组占着0,不参与普通分组排序
 * 所以普通分组从1起 天然和默认分组错开一格 不会并列
 * 列表倒序读 序号最大的显示在最前
 */
export function nextGroupSortIndex(database: Database, workspaceId: string): number {
  const row = database
    .prepare('SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_group WHERE workspace_id = ?')
    .get(workspaceId) as { n: number }
  return row.n
}
