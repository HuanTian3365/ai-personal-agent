import { randomUUID } from 'node:crypto'
import type { DatabaseRepository } from '../types'
import { DEFAULT_WORKSPACE_ID } from '../../init/data'
import type { Database } from '../../types'
import { toConversation } from './converter'
import type { Row } from './converter'
import { nextConversationSortIndex } from './utils'
import { parseJson } from '@main/utils/parse'
import { errorText } from '@main/utils/error'

/** 会话层的方法集合 */
type ConversationMethods = Pick<
  DatabaseRepository,
  | 'conversationList'
  | 'conversationCreate'
  | 'conversationPin'
  | 'conversationReorder'
  | 'conversationArchive'
  | 'conversationUpdateTitle'
  | 'conversationInfo'
  | 'conversationReadTitle'
  | 'conversationReadExpand'
  | 'conversationUpdateExpand'
>

/**
 * 会话层 | hy_conversation 的读写方法
 *
 * expand 是会话级业务扩展 JSON 第一层 key 声明职责
 *
 * 失败一律走Result不throw | 业务失败给用户能读的文案 意外异常走errorText
 * 数据库本身同步 方法不包Promise
 */
export function createConversationMethods(database: Database): ConversationMethods {
  return {
    /** 会话列表 */
    conversationList() {
      try {
        // 取全部(含已归档) 过滤交给渲染层 —— 以后做已归档回显时不用重拉
        // last_message_at 是「这条对话最后一条消息的时间」 侧栏要用它当最后更新时间
        // 走子查询而不是 JOIN: 一条对话只取一条消息 用 ix_message_recent 直接定位到末尾
        const rows = database
          .prepare(
            `SELECT c.*,
                    (SELECT MAX(m.created_at) FROM hy_message m WHERE m.conversation_id = c.id) AS last_message_at
               FROM hy_conversation c
              ORDER BY c.group_id ASC, c.sort_index DESC`
          )
          .all()
        return { success: true, data: rows.map((r) => toConversation(r as Row)) }
      } catch (err) {
        return { success: false, error: errorText('读取会话', err) }
      }
    },
    /** 新建会话 */
    conversationCreate(request) {
      try {
        const groupId = request.groupId
        // workspaceId 从所属分组继承；未分组对话落到缺省工作区
        let workspaceId: string = DEFAULT_WORKSPACE_ID
        if (groupId !== null) {
          const group = database
            .prepare('SELECT workspace_id FROM hy_group WHERE id = ?')
            .get(groupId) as { workspace_id: string } | undefined
          if (group === undefined) return { success: false, error: `分组不存在：${groupId}` }
          workspaceId = group.workspace_id
        }

        const now = Date.now()
        const id = randomUUID()
        const title = ''
        const sortIndex = nextConversationSortIndex(database, groupId)

        database
          .prepare(
            `INSERT INTO hy_conversation(id, workspace_id, group_id, title, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(id, workspaceId, groupId, title, sortIndex, now, now)

        // 只回调用方用得上的两个字段 | 列表是重拉的 整行传出去没人读
        return { success: true, data: { id, workspaceId } }
      } catch (err) {
        return { success: false, error: errorText('新建会话', err) }
      }
    },
    /**
     * 置顶 / 取消置顶
     *
     * 置顶和取消置顶都把 sort_index 提到组内 MAX+1：
     * 排序键是 (pinned_flag, sort_index)，同一个「提到最大」的动作，
     * 置顶时落置顶段最前，取消时落普通段最前 —— 不需要两套取号逻辑。
     *
     * 不动 updated_at：那是内容修改时间，置顶只是视图状态。
     */
    conversationPin(request) {
      try {
        const row = database
          .prepare('SELECT group_id FROM hy_conversation WHERE id = ?')
          .get(request.id) as { group_id: string | null } | undefined
        if (row === undefined) return { success: false, error: '会话不存在' }

        const sortIndex = nextConversationSortIndex(database, row.group_id)
        database
          .prepare('UPDATE hy_conversation SET pinned_flag = ?, sort_index = ? WHERE id = ?')
          .run(request.pinned ? 1 : 0, sortIndex, request.id)
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('置顶会话', err) }
      }
    },
    /**
     * 会话重排 | 按显示顺序整段重写一个分组内的 sort_index
     *
     * 提交的 ids 必须覆盖该分组**全部**会话（含已归档的）：
     * 缺一个就说明列表在拖动期间变了，整段拒绝比猜一个位置安全。
     * 渲染层过滤后只剩可见行，提交前要把隐藏的那些按原相对顺序补回去。
     */
    conversationReorder(request) {
      try {
        const rows = database
          .prepare('SELECT id FROM hy_conversation WHERE group_id IS ?')
          .all(request.groupId) as { id: string }[]
        const existing = new Set(rows.map((row) => row.id))
        if (existing.size !== request.ids.length) {
          return { success: false, error: '会话顺序已变化，请重试' }
        }
        if (request.ids.some((id) => !existing.has(id))) {
          return { success: false, error: '会话顺序已变化，请重试' }
        }

        // 显示第1的得 n | 与分组重排同一套口径
        const rewrite = database.transaction((ids: string[]) => {
          const total = ids.length
          const statement = database.prepare(
            'UPDATE hy_conversation SET sort_index = ? WHERE id = ?'
          )
          ids.forEach((id, index) => statement.run(total - index, id))
        })
        rewrite(request.ids)
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('会话重排', err) }
      }
    },
    /**
     * 归档一条对话
     *
     * 只写列，不动 sort_index 也不动 updated_at：
     * 以后取消归档要回原位，槽位留着就好。
     */
    conversationArchive(request) {
      try {
        const info = database
          .prepare('UPDATE hy_conversation SET archived_flag = 1 WHERE id = ?')
          .run(request.id)
        if (info.changes === 0) return { success: false, error: '会话不存在' }
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('归档会话', err) }
      }
    },
    /** 更新会话标题 | 顺手更新 updated_at 侧栏按它排「最近更新」 */
    conversationUpdateTitle(request) {
      try {
        const info = database
          .prepare('UPDATE hy_conversation SET title = ?, updated_at = ? WHERE id = ?')
          .run(request.title, Date.now(), request.id)
        if (info.changes === 0) return { success: false, error: '会话不存在' }
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('更新对话标题', err) }
      }
    },
    /** 会话信息 */
    conversationInfo(request) {
      try {
        const row = database
          .prepare('SELECT * FROM hy_conversation WHERE id = ?')
          .get(request.id) as Row | undefined
        // 查不到不是失败 | data为null 界面自己决定显示什么
        return { success: true, data: row === undefined ? null : toConversation(row) }
      } catch (err) {
        return { success: false, error: errorText('读取会话信息', err) }
      }
    },
    /**
     * 只读标题一列
     *
     * 为什么不让调用方走 conversationInfo:converter 会把空标题兜底成「新的对话」,
     * 那条路读到的 title 永远非空,「标题还是空的吗」这个判据就失效了。
     * 这里返回库里的原样值(空串就是空串)。
     */
    conversationReadTitle(request) {
      try {
        const row = database
          .prepare('SELECT title FROM hy_conversation WHERE id = ?')
          .get(request.id) as { title: string } | undefined
        // 会话不在了不该静默成功:调用方据此不生成标题,而不是以为「标题是空的」去生成
        if (row === undefined) return { success: false, error: '会话不存在' }
        return { success: true, data: row.title }
      } catch (err) {
        return { success: false, error: errorText('读取会话标题', err) }
      }
    },
    /** 读会话级业务扩展 JSON | 没写过或会话不存在都给空对象 调用方按缺省处理 */ conversationReadExpand(
      request
    ) {
      try {
        const row = database
          .prepare('SELECT expand FROM hy_conversation WHERE id = ?')
          .get(request.id) as
          | {
              expand: string
            }
          | undefined
        return { success: true, data: row === undefined ? {} : parseJson(row.expand) }
      } catch (err) {
        return { success: false, error: errorText('读取会话扩展', err) }
      }
    },
    /** 按职责合并写会话级业务扩展 | 只覆盖 scope 这一层 */
    conversationUpdateExpand(request) {
      try {
        const row = database
          .prepare('SELECT expand FROM hy_conversation WHERE id = ?')
          .get(request.id) as
          | {
              expand: string
            }
          | undefined
        // 会话不在了就不该静默成功 队列写不进去要让人知道
        if (row === undefined) return { success: false, error: '会话不存在' }
        const current = parseJson(row.expand)
        const layer = current[request.scope]
        const merged =
          layer !== null && typeof layer === 'object' && !Array.isArray(layer)
            ? { ...(layer as Record<string, unknown>), ...request.patch }
            : request.patch
        database
          .prepare('UPDATE hy_conversation SET expand = ? WHERE id = ?')
          .run(JSON.stringify({ ...current, [request.scope]: merged }), request.id)
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('更新会话扩展', err) }
      }
    }
  }
}
