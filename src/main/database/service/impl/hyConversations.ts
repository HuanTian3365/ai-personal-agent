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
  | 'conversationEnsure'
  | 'conversationPin'
  | 'conversationReorder'
  | 'conversationArchive'
  | 'conversationFork'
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
    /**
     * 确保会话存在 | 草稿态发送前由 main 调用
     *
     * id 由渲染层生成，库里没有就按 groupKey 建一行；已经有了就什么都不做。
     * 把「建不建」的判断收在这里，渲染层不用自己维护「这条落库了没有」。
     *
     * groupKey 指的是分组记录 id（GroupNode.key）。默认分组的 groupId 是 null，
     * 只有 key 指得到「哪个工作区的默认分组」；而 group_id 为 NULL 才是「未分组」，
     * 所以这里要把「默认分组」归一成 NULL，否则会话会被挂成属于那个分组。
     */
    conversationEnsure(request) {
      try {
        const { id, groupKey } = request
        if (typeof id !== 'string' || id.trim() === '') {
          return { success: false, error: '会话id不合法' }
        }

        // 已经存在就什么都不做 | 幂等，发送失败重试也不会建出第二条
        const exists = database
          .prepare('SELECT 1 AS n FROM hy_conversation WHERE id = ?')
          .get(id) as { n: number } | undefined
        if (exists !== undefined) return { success: true, data: { id, created: false } }

        // 未分组对话落到缺省工作区
        let workspaceId: string = DEFAULT_WORKSPACE_ID
        let groupId: string | null = null
        if (groupKey !== null) {
          const group = database
            .prepare('SELECT workspace_id, default_flag FROM hy_group WHERE id = ?')
            .get(groupKey) as { workspace_id: string; default_flag: number } | undefined
          if (group === undefined) return { success: false, error: `分组不存在：${groupKey}` }
          workspaceId = group.workspace_id
          // 默认分组归一成 NULL：group_id 为 NULL 才是「未分组」
          groupId = group.default_flag === 1 ? null : groupKey
        }

        const now = Date.now()
        const sortIndex = nextConversationSortIndex(database, groupId)

        database
          .prepare(
            `INSERT INTO hy_conversation(id, workspace_id, group_id, title, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(id, workspaceId, groupId, '', sortIndex, now, now)

        return { success: true, data: { id, created: true } }
      } catch (err) {
        return { success: false, error: errorText('准备会话', err) }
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
     * 归档 / 取消归档
     *
     * 只动这两列，不动 sort_index 也不动 updated_at：
     * 取消归档要回原位，槽位一直留着。
     *
     * 归档时 pinned_flag 一起清 0：归档行按规则不给置顶按钮，
     * 不清的话它会卡在置顶段且取消不掉。取消归档不恢复置顶，让用户自己再置。
     */
    conversationArchive(request) {
      try {
        const info = request.archived
          ? database
              .prepare('UPDATE hy_conversation SET archived_flag = 1, pinned_flag = 0 WHERE id = ?')
              .run(request.id)
          : database
              .prepare('UPDATE hy_conversation SET archived_flag = 0 WHERE id = ?')
              .run(request.id)
        if (info.changes === 0) return { success: false, error: '会话不存在' }
        return { success: true, data: undefined }
      } catch (err) {
        return { success: false, error: errorText('归档会话', err) }
      }
    },
    /**
     * 分叉：把整条会话复制成一条新会话
     *
     * 复制什么：
     * - langgraph_state 原样搬 —— 这套 checkpointer 的历史是「账本 + 消息表」拼出来的
     *   (core/graph/checkpoint.ts 的 getTuple)，账本为空时它直接返回 undefined，
     *   光有消息行也读不出来，新会话就是个白板
     * - hy_message 全部行 —— 主键必须换新(它是全局主键 照搬会撞)，seq 原样保留，
     *   顺序和轮次就跟着过来了
     *
     * 不复制什么：
     * - expand(排队、视图状态) —— 排队属于原来那条会话的运行态
     *
     * 调用方要保证源会话没在生成中：账本得是完成态，不能把半截执行状态搬走。
     */
    conversationFork(request) {
      try {
        const source = database
          .prepare(
            'SELECT workspace_id, group_id, title, langgraph_state FROM hy_conversation WHERE id = ?'
          )
          .get(request.id) as
          | {
              workspace_id: string
              group_id: string | null
              title: string
              langgraph_state: string
            }
          | undefined
        if (source === undefined) return { success: false, error: '会话不存在' }

        const id = randomUUID()
        const now = Date.now()
        // 源标题为空(界面上叫「新的对话」)就不加后缀 留给 AI 下次自己起
        const title = source.title === '' ? '' : `${source.title} (分叉)`
        const sortIndex = nextConversationSortIndex(database, source.group_id)

        const copy = database.transaction(() => {
          database
            .prepare(
              `INSERT INTO hy_conversation
                 (id, workspace_id, group_id, title, sort_index, pinned_flag, archived_flag,
                  created_at, updated_at, langgraph_state, expand)
               VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?, '{}')`
            )
            .run(
              id,
              source.workspace_id,
              source.group_id,
              title,
              sortIndex,
              now,
              now,
              source.langgraph_state
            )

          const messages = database
            .prepare(
              `SELECT id, seq, turn_id, source_data, message, metadata, expand, created_at
                 FROM hy_message WHERE conversation_id = ? ORDER BY seq`
            )
            .all(request.id) as {
            id: string
            seq: number
            turn_id: string | null
            source_data: string
            message: string
            metadata: string
            expand: string
            created_at: number
          }[]

          // 旧消息 id -> 新消息 id
          // 轮 id 原本就是「该轮首条用户消息 id」，消息换了新 id，轮 id 也得跟着换
          const idMap = new Map<string, string>()
          const insert = database.prepare(
            `INSERT INTO hy_message(id, conversation_id, seq, turn_id, source_data, message, metadata, expand, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          for (const row of messages) {
            const newId = randomUUID()
            idMap.set(row.id, newId)
            insert.run(
              newId,
              id,
              row.seq,
              row.turn_id === null ? null : (idMap.get(row.turn_id) ?? row.turn_id),
              row.source_data,
              row.message,
              row.metadata,
              row.expand,
              row.created_at
            )
          }

          // 复制轮表 | 轮 id 重映射成「新首条用户消息 id」，与上面消息的 turn_id 对齐
          const turns = database
            .prepare(
              `SELECT id, seq, status, start_seq, end_seq, usage, created_at, updated_at
                 FROM hy_turn WHERE conversation_id = ? ORDER BY seq`
            )
            .all(request.id) as {
            id: string
            seq: number
            status: string
            start_seq: number
            end_seq: number | null
            usage: string
            created_at: number
            updated_at: number
          }[]
          const insertTurn = database.prepare(
            `INSERT INTO hy_turn(id, conversation_id, seq, status, start_seq, end_seq, usage, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          for (const turn of turns) {
            const newTurnId = idMap.get(turn.id)
            if (newTurnId === undefined) continue
            insertTurn.run(
              newTurnId,
              id,
              turn.seq,
              turn.status,
              turn.start_seq,
              turn.end_seq,
              turn.usage,
              turn.created_at,
              turn.updated_at
            )
          }
        })
        copy()

        return { success: true, data: { id } }
      } catch (err) {
        return { success: false, error: errorText('分叉会话', err) }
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
        // 查不到就是「不在了」→ 失败；草稿（本来没落库）由渲染层按正常空处理，不在这里开特例
        if (row === undefined) return { success: false, error: '会话不存在' }
        return { success: true, data: toConversation(row) }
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
