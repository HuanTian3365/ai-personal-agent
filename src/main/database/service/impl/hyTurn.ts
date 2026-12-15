import type { DatabaseRepository } from '../types'
import type { Database } from '../../types'
import { errorText } from '@main/utils/error'

/**
 * 轮层 | hy_turn 的写方法
 *
 * 只有 main 驱动调：每轮开始建一行(running) 收到 turn-end 更新结局。
 * 读(按 running 轮取 id 盖 turn_id)在 core 的转换层直接 SQL 做，不走这里。
 *
 * 失败一律走Result不throw | 数据库本身同步 方法不包Promise
 */
export function createTurnMethods(
  database: Database
): Pick<DatabaseRepository, 'turnOpen' | 'turnClose' | 'turnAbortStale'> {
  return {
    /**
     * 开一轮
     *
     * seq 取会话内最大轮号 +1；start_seq 取该会话当前消息条数 +1
     * （与 checkpoint.put 排 seq 用同一个 COUNT(*)+1 口径，见目标文档 §5.2）。
     */
    turnOpen(request) {
      try {
        const now = Date.now()
        const seqRow = database
          .prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM hy_turn WHERE conversation_id = ?')
          .get(request.conversationId) as { n: number }
        const countRow = database
          .prepare('SELECT COUNT(*) AS n FROM hy_message WHERE conversation_id = ?')
          .get(request.conversationId) as { n: number }
        database
          .prepare(
            `INSERT INTO hy_turn
               (id, conversation_id, seq, status, start_seq, end_seq, usage, created_at, updated_at)
             VALUES (?, ?, ?, 'running', ?, NULL, '{}', ?, ?)`
          )
          .run(request.id, request.conversationId, seqRow.n, countRow.n + 1, now, now)
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('开一轮', err) }
      }
    },
    /** 关一轮 | end_seq 取该会话最大消息 seq；usage 有就存 */
    turnClose(request) {
      try {
        const endRow = database
          .prepare('SELECT COALESCE(MAX(seq), 0) AS n FROM hy_message WHERE conversation_id = ?')
          .get(request.conversationId) as { n: number }
        const usageJson = request.usage === undefined ? '{}' : JSON.stringify(request.usage)
        const errorJson = request.error === undefined ? null : JSON.stringify(request.error)
        const info = database
          .prepare(
            'UPDATE hy_turn SET status = ?, end_seq = ?, usage = ?, error = ?, updated_at = ? WHERE id = ?'
          )
          .run(request.status, endRow.n, usageJson, errorJson, Date.now(), request.id)
        if (info.changes === 0) return { success: false, error: '轮不存在' }
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('关一轮', err) }
      }
    },
    /** 崩溃修复：把全表残留的 running 轮判成中断 | 启动时调一次 */
    turnAbortStale() {
      try {
        database
          .prepare(
            `UPDATE hy_turn
               SET status = 'aborted',
                   end_seq = (SELECT COALESCE(MAX(seq), 0) FROM hy_message WHERE conversation_id = hy_turn.conversation_id),
                   updated_at = ?
             WHERE status = 'running'`
          )
          .run(Date.now())
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('崩溃修复', err) }
      }
    }
  }
}
