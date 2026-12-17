import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { HYConversation, HYGroup, HYWorkspace } from '@shared/types/hyEntity'
import { agentApi, conversationApi, expandApi, statusApi } from '@renderer/lib/ipc'
import { focusGroup, resolveFallbackGroupKey } from '@renderer/lib/statusFocus'
import type {
  ConversationArchiveFun,
  ConversationForkFun,
  ConversationPinFun,
  ConversationReorderFun,
  ConversationUpdateTitleFun,
  GroupCreateFun,
  GroupDeleteFun,
  GroupExpandFun,
  GroupRenameFun,
  GroupReorderFun,
  ToAsync,
  WorkspaceUpdateViewFun
} from '@shared/types/ipcContract'

/**
 * 侧栏要用的三种形状（下面两个接口 + 这个返回类型）与文件末尾的 buildWorkspaceSections 是一套，
 * 故意留在同一个文件里：它们只服务 useConversationList 这一个数据源，没有第二个生产者；
 * 为独享的纯函数单开 lib 文件，只会让「数据怎么变成树」多一次跳转。
 * Sidebar / Conversation/index / Conversation/Group 只从这里取类型，不另外复制一份。
 */
export interface UseWorkspaceListResult {
  /** 侧栏要显示的树状结构：工作区 → 分组 → 对话 */
  sections: WorkspaceSection[]
  /** 首次加载时为 true；后续 refresh 只会在结束时置 false，不会重新变 true */
  isLoading: boolean
  /** 错误信息 */
  error: string | null
  /** 改工作区视图偏好（排序方式 / 归档筛选） */
  workspaceUpdateView: ToAsync<WorkspaceUpdateViewFun>
  /** 新建分组 | 名字与签名对齐 ipcContract，本层不另起一套 */
  groupCreate: ToAsync<GroupCreateFun>
  /** 分组展开|收起 */
  groupExpand: ToAsync<GroupExpandFun>
  /** 改标题 | 成功后靠 title 事件回填，本层不改本地状态 */
  conversationUpdateTitle: ToAsync<ConversationUpdateTitleFun>
  /** 重命名分组 */
  groupRename: ToAsync<GroupRenameFun>
  /** 删除分组 */
  groupDelete: ToAsync<GroupDeleteFun>
  /** 分组重排 | 先改本地顺序再落库 失败翻回原顺序 */
  groupReorder: ToAsync<GroupReorderFun>
  /** 置顶 / 取消置顶 */
  conversationPin: ToAsync<ConversationPinFun>
  /** 组内重排 | 先改本地顺序再落库 失败翻回原顺序 */
  conversationReorder: ToAsync<ConversationReorderFun>
  /** 归档 | 成功后整棵重拉，被归档的行由树构建那边滤掉 */
  conversationArchive: ToAsync<ConversationArchiveFun>
  /** 分叉 | 成功后整棵重拉，新会话会出现在源会话所在分组的最前 */
  conversationFork: ToAsync<ConversationForkFun>
}

/** 一个工作区下的分组节点；默认分组（未分组）也占一个位置 */
export interface GroupNode {
  /** 分组唯一标识，直接用分组记录 id；默认分组为 '<workspaceId>:ungrouped' */
  key: string
  title: string
  /** 该分组 id；默认分组传 null（未分组对话的 group_id 就是 NULL） */
  groupId: string | null
  /** 是否为默认分组（未分组）：不可删、不可改名、永远排在同工作区最后 */
  isDefault: boolean
  /** 目录指向路径 */
  path: string | null
  /** 展开状态 */
  isOpen: boolean
  /** 对话列表 */
  conversations: HYConversation[]
  /**
   * 本组是否落着当前那条草稿会话 | null = 没有
   *
   * 草稿 = 路由里有 id、库里没有行。它不是 HYConversation，不进 conversations：
   * 进了会被排序、被拖拽、被重排提交，而这几件事都要求 id 在库里。
   * 这里只记 id，渲染由 Group 单独插一行草稿占位，位置在第一个非置顶行之前。
   */
  draftId: string | null
}

/** 一个工作区块（侧栏的顶层区块） */
export interface WorkspaceSection {
  /** 工作区信息 */
  workspace: HYWorkspace
  /** 分组节点列表 */
  groups: GroupNode[]
}

/**
 * 侧栏的数据源：工作区、分组、对话。
 *
 * 只能在 Sidebar 里调用一次，再通过 props 往下传。
 * 多调用几次会各拿一份数据，改了一处别处不知道。
 *
 * 怎么把三段数据摆成树，写在文件末尾的 buildWorkspaceSections 里，这里只负责拿数据和改数据。
 */
export function useConversationList(): UseWorkspaceListResult {
  const location = useLocation()
  const navigate = useNavigate()
  // 工作区|分组|对话
  const [workspaces, setWorkspaces] = useState<HYWorkspace[]>([])
  const [groups, setGroups] = useState<HYGroup[]>([])
  const [conversations, setConversations] = useState<HYConversation[]>([])
  // 加载状态|错误信息
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /**
   * 当前打开的是一条草稿会话吗 | 判据只有一条：路由里有 id，而库里没有这一行
   *
   * 不另设状态：切走路由就没了，不需要清理。groupKey 来自 query（分组记录 id）；
   * 没有 query 的链接由 buildWorkspaceSections 兜到缺省工作区的默认分组。
   */
  const draft = useMemo<{ id: string; groupKey: string | null } | null>(() => {
    const match = /^\/chat\/([^/]+)\/?$/.exec(location.pathname)
    if (match === null) return null
    const id = match[1]
    if (id === undefined || id === '') return null
    if (conversations.some((conversation) => conversation.id === id)) return null
    return { id, groupKey: new URLSearchParams(location.search).get('groupKey') }
  }, [location.pathname, location.search, conversations])
  /** 侧边栏树状数据 */
  const sections = useMemo<WorkspaceSection[]>(
    () => buildWorkspaceSections(workspaces, groups, conversations, draft),
    [workspaces, groups, conversations, draft]
  )

  /** 拉取侧边栏数据 */
  const refresh = useCallback(async (): Promise<void> => {
    const [ws, groupRes, conversationRes] = await Promise.all([
      conversationApi.workspaceList(),
      conversationApi.groupList(),
      conversationApi.conversationList()
    ])
    setIsLoading(false)
    // 三个都要 | 任一个失败就整体报错 不拼半棵树
    if (!ws.success) return setError(ws.error)
    if (!groupRes.success) return setError(groupRes.error)
    if (!conversationRes.success) return setError(conversationRes.error)
    setWorkspaces(ws.data)
    setGroups(groupRes.data)
    setConversations(conversationRes.data)
    setError(null)
  }, [])

  // 第一次打开时拉取侧边栏数据
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  /**
   * 会话列表的即时镜像
   *
   * 事件处理器里要判「这条是不是还没进列表」，读 state 拿到的是上一帧的旧值，
   * 所以另存一份 ref，随 state 同步。
   */
  const conversationsRef = useRef<HYConversation[]>([])
  useEffect(() => {
    conversationsRef.current = conversations
  }, [conversations])

  // 事件监听
  useEffect(() => {
    /** 列表里没有这条就整棵重拉：草稿刚被 main 建出来，侧栏还拿着旧的那份 */
    const reloadIfMissing = (conversationId: string): void => {
      if (conversationsRef.current.some((c) => c.id === conversationId)) return
      void refresh()
    }
    const off = agentApi.onEvent(({ event }) => {
      // 标题更新
      if (event.type === 'title') {
        // 列表里还没有这一行（草稿刚落库、重拉还没回来）就先重拉，标题以库里的为准
        if (!conversationsRef.current.some((c) => c.id === event.conversationId)) {
          void refresh()
          return
        }
        setConversations((prev) =>
          prev.map((c) => (c.id === event.conversationId ? { ...c, title: event.title } : c))
        )
      }
      // 草稿首次发送：main 在 ensure 之后才发 turn-start，所以这时重拉一定拿得到真行
      if (event.type === 'turn-start') reloadIfMissing(event.conversationId)
    })
    return off
  }, [refresh])

  /** ====================  方法  ==================== */

  /** 改工作区视图偏好 | 成功后整棵重拉，排序方式影响的正是这棵树 */
  const workspaceUpdateView = useCallback<ToAsync<WorkspaceUpdateViewFun>>(
    async (request) => {
      const res = await conversationApi.workspaceUpdateView(request)
      if (res.success) await refresh()
      return res
    },
    [refresh]
  )

  /** 新增分组 */
  const groupCreate = useCallback<ToAsync<GroupCreateFun>>(
    async (request) => {
      // 不绑目录就不用校验路径
      if (request.path) {
        const checked = await expandApi.validPath({ path: request.path })
        // 路径不存在就是失败 | 一句话原样交出去 提示由调用方决定
        if (!checked.success) return { success: false, error: checked.error }
      }
      const res = await conversationApi.groupCreate(request)
      if (!res.success) return res
      await refresh()
      setError(null)
      return { success: true, data: undefined }
    },
    [refresh]
  )

  /** 分组展开状态切换 */
  const groupExpand = useCallback<ToAsync<GroupExpandFun>>(async (request) => {
    const { id, open } = request
    const flip = (target: boolean): void => {
      setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, openStatus: target } : g)))
    }
    flip(open)
    const res = await conversationApi.groupExpand({ id, open })
    // 失败就翻回去 免得界面和库里对不上
    if (!res.success) {
      flip(!open)
      setError(res.error)
    } else {
      setError(null)
    }
    return res
  }, [])

  /** 重命名分组 */
  const groupRename = useCallback<ToAsync<GroupRenameFun>>(
    async (request) => {
      const res = await conversationApi.groupRename(request)
      if (res.success) {
        await refresh()
        return res
      } else {
        return res
      }
    },
    [refresh]
  )

  /** 删除分组 */
  const groupDelete = useCallback<ToAsync<GroupDeleteFun>>(
    async (request) => {
      const res = await conversationApi.groupDelete(request)
      if (!res.success) return res
      /**
       * 当前页是「这个分组的草稿」时，删组后草稿不能消失：
       * 立刻迁到上一个活跃组（全失效到第一个工作区未分组），并把路由 query 改过去。
       */
      const match = /^\/chat\/([^/]+)\/?$/.exec(location.pathname)
      const draftId = match?.[1]
      const draftGroupKey = new URLSearchParams(location.search).get('groupKey')
      const isDraft = draftId !== undefined && !conversations.some((row) => row.id === draftId)
      if (isDraft && draftGroupKey === request.id) {
        const fallbackGroupKey = await resolveFallbackGroupKey(request.id)
        if (fallbackGroupKey === null) {
          navigate('/', { replace: true })
        } else {
          void focusGroup(fallbackGroupKey)
          // 保留原草稿 id，只把归属分组换掉；重新 draftPath 会生成新 id，草稿内容会丢
          navigate(`/chat/${draftId}?groupKey=${encodeURIComponent(fallbackGroupKey)}`, {
            replace: true
          })
        }
      }
      // 删成功后整棵树要重拉 组内会话已落到未分组 侧栏位置会变
      await refresh()
      return res
    },
    [conversations, location.pathname, location.search, navigate, refresh]
  )

  /** 分组重排 */
  const groupReorder = useCallback<ToAsync<GroupReorderFun>>(
    async (request) => {
      const { workspaceId, ids } = request
      // 按新顺序重算 sortIndex | 侧栏按它降序排 所以改字段就等于改顺序
      const rank = new Map(ids.map((id, index) => [id, ids.length - index]))
      const apply = (next: Map<string, number>): void => {
        setGroups((prev) =>
          prev.map((group) =>
            next.has(group.id)
              ? { ...group, sortIndex: next.get(group.id) ?? group.sortIndex }
              : group
          )
        )
      }
      // 先记原值 失败要翻回去 免得界面和库里对不上
      const backup = new Map(
        groups
          .filter((group) => rank.has(group.id))
          .map((group) => [group.id, group.sortIndex] as const)
      )
      apply(rank)
      const res = await conversationApi.groupReorder({ workspaceId, ids })
      if (!res.success) {
        apply(backup)
        setError(res.error)
      } else {
        setError(null)
      }
      return res
    },
    [groups]
  )

  /** 改标题 | 成功后 main 会推 title 事件，本地那份由那边的监听更新 */
  const conversationUpdateTitle = useCallback<ToAsync<ConversationUpdateTitleFun>>(
    async (request) => conversationApi.conversationUpdateTitle(request),
    []
  )

  /** 置顶 / 取消置顶 */
  const conversationPin = useCallback<ToAsync<ConversationPinFun>>(
    async (request) => {
      const res = await conversationApi.conversationPin(request)
      // 置顶会同时改 pinned_flag 和 sort_index，两个字段都影响展示顺序
      // 本地推一遍容易和数据层对不上，成功后整棵重拉最省事也最准
      if (res.success) await refresh()
      return res
    },
    [refresh]
  )

  /** 会话重排 */
  const conversationReorder = useCallback<ToAsync<ConversationReorderFun>>(
    async (request) => {
      const { groupId, ids } = request
      // 显示第1的得 n | 与数据层同一套口径
      const rank = new Map(ids.map((id, index) => [id, ids.length - index]))
      const apply = (next: Map<string, number>): void => {
        setConversations((prev) =>
          prev.map((c) => (next.has(c.id) ? { ...c, sortIndex: next.get(c.id) ?? c.sortIndex } : c))
        )
      }
      // 先记原值 失败要翻回去 免得界面和库里对不上
      const backup = new Map(
        conversations.filter((c) => rank.has(c.id)).map((c) => [c.id, c.sortIndex] as const)
      )
      apply(rank)
      const res = await conversationApi.conversationReorder({ groupId, ids })
      if (!res.success) {
        apply(backup)
        setError(res.error)
      } else {
        setError(null)
      }
      return res
    },
    [conversations]
  )

  /** 归档 | 成功就整棵重拉：被归档的行由 buildWorkspaceSections 滤掉；归档的会话同时从最近记录移除 */
  const conversationArchive = useCallback<ToAsync<ConversationArchiveFun>>(
    async (request) => {
      const res = await conversationApi.conversationArchive(request)
      if (res.success) {
        if (request.archived) {
          await statusApi.sessionArchive({ conversationId: request.id })
        }
        await refresh()
      }
      return res
    },
    [refresh]
  )

  /** 分叉 | 成功就整棵重拉，新会话排到源会话所在分组最前 */
  const conversationFork = useCallback<ToAsync<ConversationForkFun>>(
    async (request) => {
      const res = await conversationApi.conversationFork(request)
      if (res.success) await refresh()
      return res
    },
    [refresh]
  )

  return {
    sections,
    isLoading,
    error,
    workspaceUpdateView,
    groupCreate,
    groupExpand,
    groupRename,
    groupDelete,
    groupReorder,
    conversationUpdateTitle,
    conversationPin,
    conversationReorder,
    conversationArchive,
    conversationFork
  }
}

/**
 * 组内显示顺序 | 手动
 *
 * 排序键是 (pinnedFlag, sortIndex) 都降序：置顶段恒在最前，段内按手动顺序。
 * 单独抽出来是因为两个分组取对话的地方都要排，抄两份迟早会漂。
 */
function compareByManual(a: HYConversation, b: HYConversation): number {
  if (a.pinnedFlag !== b.pinnedFlag) return a.pinnedFlag ? -1 : 1
  return b.sortIndex - a.sortIndex
}

/**
 * 组内显示顺序 | 最近更新
 *
 * 置顶段同样恒在最前，段内按最后一条消息时间倒序；
 * 一条消息都没有的空会话用创建时间参与比较，不掉到最前也不沉到最后。
 * 时间相同落回 sortIndex，避免刷新时同刻的两条互换位置。
 */
function compareByRecent(a: HYConversation, b: HYConversation): number {
  if (a.pinnedFlag !== b.pinnedFlag) return a.pinnedFlag ? -1 : 1
  const at = a.lastMessageAt ?? a.createdAt
  const bt = b.lastMessageAt ?? b.createdAt
  if (at !== bt) return bt - at
  return b.sortIndex - a.sortIndex
}

/** 构建侧边栏树状数据：工作区 → 分组 → 对话 */
function buildWorkspaceSections(
  workspaces: HYWorkspace[],
  groups: HYGroup[],
  conversations: HYConversation[],
  draft: { id: string; groupKey: string | null } | null
): WorkspaceSection[] {
  /**
   * 草稿落在哪个分组 | 没有 query 的链接兜到缺省工作区的默认分组
   *
   * 缺省工作区取 workspaces[0]：workspaceList 按 sort_index 升序读，
   * 而 DEFAULT_WORKSPACE 第一条就是缺省工作区 —— 两处任一变都要同步。
   */
  const fallbackGroupKey =
    groups.find((group) => group.defaultFlag && group.workspaceId === workspaces[0]?.id)?.id ?? null
  const draftGroupKey = draft === null ? null : (draft.groupKey ?? fallbackGroupKey)

  return workspaces.map((workspace) => {
    // 排序方式按工作区分别记 | 手动按 sortIndex 最近更新按最后一条消息时间
    const compare = workspace.setting.sortMode === 'recent' ? compareByRecent : compareByManual
    // 普通分组：按 sortIndex 降序 数字大的在前 | 与 groupList 的读序一致
    // 这里显式排一次 重排时只改 sortIndex 字段 界面就能立刻跟着变
    const nodes: GroupNode[] = groups
      .filter((group) => group.workspaceId === workspace.id && !group.defaultFlag)
      .sort((a, b) => b.sortIndex - a.sortIndex)
      .map((group) => ({
        key: group.id,
        title: group.title,
        groupId: group.id,
        isDefault: false,
        path: group.path,
        isOpen: group.openStatus,
        conversations: conversations.filter((c) => c.groupId === group.id).sort(compare),
        draftId: draft !== null && draftGroupKey === group.id ? draft.id : null
      }))

    // 默认分组（未分组）最后 push，所以永远排在同工作区末尾
    const virtual = groups.find((group) => group.workspaceId === workspace.id && group.defaultFlag)
    if (virtual !== undefined) {
      nodes.push({
        key: virtual.id,
        title: virtual.title,
        groupId: null, // 未分组对话
        isDefault: true,
        path: null,
        isOpen: virtual.openStatus,
        conversations: conversations
          .filter((c) => c.groupId === null && c.workspaceId === workspace.id)
          .sort(compare),
        draftId: draft !== null && draftGroupKey === virtual.id ? draft.id : null
      })
    }
    return { workspace, groups: nodes }
  })
}
