import type { DatabaseRepository } from '../types'
import type { Database } from '../../types'
import { toWorkspace } from './converter'
import type { Row } from './converter'
import { parseWorkspaceSetting } from './utils'
import { errorText } from '@main/utils/error'

/**
 * 工作区层 | hy_workspace 的读方法
 *
 * 只有列表没有单查: 侧栏一次取全量 再在渲染层拼三层树
 * 数据库本身同步 方法不包Promise
 */
export function createWorkspaceMethods(
  database: Database
): Pick<DatabaseRepository, 'workspaceList' | 'workspaceUpdateView'> {
  return {
    /** 工作区列表 */
    workspaceList() {
      try {
        const rows = database.prepare('SELECT * FROM hy_workspace ORDER BY sort_index ASC').all()
        return { success: true, data: rows.map((r) => toWorkspace(r as Row)) }
      } catch (err) {
        return { success: false, error: errorText('读取工作区', err) }
      }
    },
    /**
     * 改视图偏好
     *
     * 只动 setting 这一列。读旧值合并 patch 再整体写回——
     * setting 是一个 JSON，整块替换会把没提到的 key 冲掉。
     */
    workspaceUpdateView(request) {
      try {
        const row = database
          .prepare('SELECT setting FROM hy_workspace WHERE id = ?')
          .get(request.id) as { setting: string } | undefined
        if (row === undefined) return { success: false, error: '工作区不存在' }
        const next = { ...parseWorkspaceSetting(row.setting), ...request.patch }
        database
          .prepare('UPDATE hy_workspace SET setting = ?, updated_at = ? WHERE id = ?')
          .run(JSON.stringify(next), Date.now(), request.id)
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('更新工作区视图', err) }
      }
    }
  }
}
