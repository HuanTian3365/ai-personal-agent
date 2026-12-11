/**
 * 会话消息队列
 *
 * 生成期间用户再次发送时先落在这里
 * next-turn:等本轮结束作为新一轮发出
 * next-step:在下一个step边界推进当前轮(界面上的插队)。
 *
 * 只做队列本身,内存是唯一真相,每次变更写回hy_conversation.expand的sendMessage层。
 * 不推事件,不知道core存在,不知道驱动怎么跑
 * 首次访问某会话时从库懒加载,之后只走内存
 */

import { randomUUID } from 'node:crypto'
import type { HYEQueueItem } from '@shared/types/hyExpand'
import type { ConversationUpdateExpandRes } from '@shared/types/ipcContract'
import { getRepository } from '../database'

/** 每会话一条队列 | key: 会话ID */
const queues = new Map<string, HYEQueueItem[]>()

const SCOPE = 'sendMessage'

/**
 * 从获取目标会话的队列信息
 *
 * 过滤掉已经落到消息表的数据
 */
function load(conversationId: string): HYEQueueItem[] {
  // 获取会话扩展字段 | 读不出来就当没有队列 已落库的对话不受影响
  const expand = getRepository().conversationReadExpand({ id: conversationId })
  if (!expand.success) return []
  // 获取队列列表
  const queue = expand.data.sendMessage?.queue ?? []
  if (!Array.isArray(queue)) return []
  // 判重:这条排队项是不是已经落过库(发过了) | 走仓储 不在 main 里拼 SQL
  // 查不出来就按「没发过」处理:宁可多发一条 也不要静默吞掉用户输入
  const alreadySaved = (id: string): boolean => {
    const res = getRepository().messageExists({ id })
    return res.success && res.data
  }
  return (
    queue
      .filter((item) => {
        // 过滤掉不是队列消息的数据
        if (item === null || typeof item !== 'object') return false
        const { id, text, target } = item
        if (typeof id !== 'string' || typeof text !== 'string') return false
        if (target !== 'next-turn' && target !== 'next-step') return false
        // 查一下这条id在消息表里有没有,没有就留在队列里(还没发出去),有就扔掉(已经发过了)
        return !alreadySaved(id)
      })
      // 逐字段重建: 库里不该有claimed 旧数据带进来也丢掉 重启后一律当没领走
      .map(({ id, text, target }) => ({ id, text, target, claimed: false }))
  )
}

/** 取某会话的队列,首次访问从库加载 */
export function listQueue(conversationId: string): HYEQueueItem[] {
  const cached = queues.get(conversationId)
  if (cached !== undefined) return cached
  const loaded = load(conversationId)
  queues.set(conversationId, loaded)
  return loaded
}

/** 更新队列 */
function write(conversationId: string, queue: HYEQueueItem[]): void {
  queues.set(conversationId, queue)
}

/**
 * 清空该会话的排队
 *
 * 归档时用：队列留着的话，以后取消归档会把这些没发出去的消息重新发出去。
 * 只清内存与库里的排队，正在跑的那一轮由调用方另行掐断。
 */
export function clearQueue(conversationId: string): void {
  write(conversationId, [])
  persist(conversationId)
}

/** 把内存里的队列写回库 */
function persist(conversationId: string): ConversationUpdateExpandRes {
  const queue = queues.get(conversationId) ?? []
  // 只写库里有的三个字段 | claimed是运行态 落库后没人回滚 重启就成幽灵项
  const stored = queue.map(({ id, text, target }) => ({ id, text, target }))
  return getRepository().conversationUpdateExpand({
    id: conversationId,
    scope: SCOPE,
    patch: { queue: stored }
  })
}

/** 新增队列消息,返回写入后的整条队列 */
export function pushQueue(
  conversationId: string,
  text: string,
  target: HYEQueueItem['target']
): HYEQueueItem[] {
  const queue = [...listQueue(conversationId), { id: randomUUID(), text, target }]
  write(conversationId, queue)
  persist(conversationId)
  return queue
}

/** 删除指定队列信息,返回是否删掉了 */
export function removeQueueItem(conversationId: string, itemId: string): boolean {
  const queue = listQueue(conversationId)
  if (!queue.some((item) => item.id === itemId)) return false
  write(
    conversationId,
    queue.filter((item) => item.id !== itemId)
  )
  persist(conversationId)
  return true
}

/** 改一条的文案,空文案不落,返回是否改成功了 */
export function editQueueItem(conversationId: string, itemId: string, text: string): boolean {
  const trimmed = text.trim()
  if (trimmed === '') return false
  const queue = listQueue(conversationId)
  if (!queue.some((item) => item.id === itemId)) return false
  write(
    conversationId,
    queue.map((item) => (item.id === itemId ? { ...item, text: trimmed } : item))
  )
  persist(conversationId)
  return true
}

/** 把一条改成插队,已经是插队算成功(幂等),找不到返回 false */
export function markInsert(conversationId: string, itemId: string): boolean {
  const queue = listQueue(conversationId)
  const hit = queue.find((item) => item.id === itemId)
  if (hit === undefined) return false
  // 已经是插队了:重复点击不该报错,界面靠block-add去重
  if (hit.target === 'next-step') return true
  write(
    conversationId,
    queue.map((item) => (item.id === itemId ? { ...item, target: 'next-step' } : item))
  )
  persist(conversationId)
  return true
}

/** 从队列里拿走第一条排队消息,没有返回null */
export function claimNextTurn(conversationId: string): HYEQueueItem | null {
  const queue = listQueue(conversationId)
  const at = queue.findIndex((item) => item.target === 'next-turn')
  const hit = at === -1 ? undefined : queue[at]
  if (hit === undefined) return null
  write(
    conversationId,
    queue.filter((_, index) => index !== at)
  )
  // 这一条马上就要发出去 落库慢一步也有 id 去重兜底 不等它
  persist(conversationId)
  return hit
}

/** 获取所有插入的没有被领的消息,并且标记为已领取 */
export function claimInserts(conversationId: string): HYEQueueItem[] {
  const queue = listQueue(conversationId)
  const pending = queue.filter((item) => item.target === 'next-step' && item.claimed !== true)
  if (pending.length === 0) return []
  const ids = new Set(pending.map((item) => item.id))
  write(
    conversationId,
    queue.map((item) => (ids.has(item.id) ? { ...item, claimed: true } : item))
  )
  persist(conversationId)
  return pending
}

/** 还没被领取的插队 id | 节点把它写回 state.turn，条件边读 state 决定要不要再跑一步 */
export function remainingInserts(conversationId: string): string[] {
  return listQueue(conversationId)
    .filter((item) => item.target === 'next-step' && item.claimed !== true)
    .map((item) => item.id)
}

/**
 * 取走所有已点插入的消息（含已领的），从队列删除，返回它们
 *
 * 中断收尾专用：已经点过插入、显示在界面上的消息属于这一轮，要落进 checkpoint
 * (见 04-待办/14)。取走后不再回到排队区；排队区里的 next-turn 不碰。
 */
export function claimAllInserts(conversationId: string): HYEQueueItem[] {
  const queue = listQueue(conversationId)
  const inserts = queue.filter((item) => item.target === 'next-step')
  if (inserts.length === 0) return []
  write(
    conversationId,
    queue.filter((item) => item.target !== 'next-step')
  )
  persist(conversationId)
  return inserts
}

/**
 * 本轮结束，没用掉的插队项一律降级为排队，返回被降级的那些
 *
 * 三条路径(done / aborted / throw)共用这一个收尾入口。中断或异常时，没被领走的
 * next-step 原本会停在插队态，而排队区只画 next-turn —— 那条消息就成了隐身项
 * (见 04-待办/14)。已领走但节点失败的也要退，所以不区分 claimed。
 */
export function settleInserts(conversationId: string): HYEQueueItem[] {
  const queue = listQueue(conversationId)
  const pending = queue.filter((item) => item.target === 'next-step')
  if (pending.length === 0) return []
  write(
    conversationId,
    queue.map((item) =>
      item.target === 'next-step' ? { ...item, target: 'next-turn', claimed: false } : item
    )
  )
  persist(conversationId)
  return pending
}

/** 本轮成功,删掉已经领取的插入项 */
export function dropClaimed(conversationId: string): void {
  const queue = listQueue(conversationId)
  if (!queue.some((item) => item.claimed === true)) return
  write(
    conversationId,
    queue.filter((item) => item.claimed !== true)
  )
  persist(conversationId)
}
