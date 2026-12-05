/**
 * 草稿会话的路径
 *
 * 「点新增不写库」这件事全靠这里：只生成一个 id 和一条路由，不碰任何 IPC。
 * 库里没有这个 id，`Group` 靠「路由里有、列表里没有」把它认成草稿行；
 * 第一次发送时由 `agent:send` 的 `draft` 字段把它建出来，id 不变。
 *
 * groupKey 用 GroupNode.key（分组记录真实 id）：默认分组的 groupId 是 null，
 * 只有 key 才指得到「哪个工作区的默认分组」。query 而不放 navigate state，
 * 是为了刷新后归属分组还能恢复。
 */
export function draftPath(groupKey: string | null): string {
  const id = crypto.randomUUID()
  return groupKey === null ? `/chat/${id}` : `/chat/${id}?groupKey=${encodeURIComponent(groupKey)}`
}
