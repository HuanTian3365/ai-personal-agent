import {
  Folder,
  FolderOpen,
  Maximize,
  Minimize,
  MoreHorizontalIcon,
  Package,
  PackageOpen,
  Plus
} from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { SidebarMenuButton, SidebarMenuItem, SidebarMenuSub } from '@renderer/components/ui/sidebar'
import Item from './Item'
import DraftItem from './DraftItem'
import ConversationRename from './ConversationRename'
import type { GroupNode } from '@renderer/hooks/useConversationList'
import type { HYConversation } from '@shared/types/hyEntity'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator
} from '@renderer/components/ui/dropdown-menu'
import { Button } from '@renderer/components/ui/button'
import { conversationApi } from '@renderer/lib/ipc'
import { draftPath } from '@renderer/lib/draft'
import { fallbackToRecentSession } from '@renderer/lib/statusFallback'
import { focusGroup } from '@renderer/lib/statusFocus'
import { toast } from 'sonner'
import GroupRename from './GroupRename'
import GroupDelete from './GroupDelete'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import { Fragment, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  useSortable,
  SortableContext,
  arrayMove,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { DndContext, PointerSensor, pointerWithin, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import type {
  ConversationArchiveFun,
  ConversationForkFun,
  ConversationPinFun,
  ConversationReorderFun,
  ConversationUpdateTitleFun,
  GroupDeleteFun,
  GroupExpandFun,
  GroupRenameFun,
  ToAsync,
  WorkspaceUpdateViewFun
} from '@shared/types/ipcContract'

/** 第二层分组的行: 可折叠 展开后列出该分组下的对话(第三层) */
interface Props {
  /** 所属工作区 | 拖动切排序方式时要带上 */
  workspaceId: string
  /** 本工作区的排序方式 | 最近更新下拖动要先切回手动 */
  sortMode: 'manual' | 'recent'
  /** 本工作区的归档筛选 | hide 隐藏 all 全部 only 只看归档 */
  archiveFilter: 'hide' | 'all' | 'only'
  /** 改工作区视图偏好 */
  onWorkspaceUpdateView: ToAsync<WorkspaceUpdateViewFun>
  /** 分组节点 */
  group: GroupNode
  /** 分组展开 | 收起 */
  onGroupExpand: ToAsync<GroupExpandFun>
  onGroupRename: ToAsync<GroupRenameFun>
  onGroupDelete: ToAsync<GroupDeleteFun>
  onConversationPin: ToAsync<ConversationPinFun>
  onConversationReorder: ToAsync<ConversationReorderFun>
  /** 改对话标题 */
  onConversationUpdateTitle: ToAsync<ConversationUpdateTitleFun>
  /** 归档对话 */
  onConversationArchive: ToAsync<ConversationArchiveFun>
  /** 分叉对话 */
  onConversationFork: ToAsync<ConversationForkFun>
}

export default function Group({
  workspaceId,
  sortMode,
  archiveFilter,
  onWorkspaceUpdateView,
  group,
  onGroupExpand,
  onGroupRename,
  onGroupDelete,
  onConversationPin,
  onConversationReorder,
  onConversationUpdateTitle,
  onConversationArchive,
  onConversationFork
}: Props): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  /** 重命名弹窗 */
  const [renameFlag, setRenameFlag] = useState(false)
  /** 删除弹窗 */
  const [deleteFlag, setDeleteFlag] = useState(false)
  /** 正在改名的那条对话 | null = 弹窗没开 */
  const [renameTarget, setRenameTarget] = useState<HYConversation | null>(null)

  /** 拖动排序 | 整块(标题行 + 展开的子对话)一起动 默认分组恒末尾不注册 */
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: group.key,
    disabled: group.isDefault
  })
  /** 对话层拖动 | 与分组层各用一套 DndContext：拖标题行是分组 拖对话行是组内换位 */
  const conversationSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )
  /** 组内全部对话的界面顺序 | 重排提交这一份：数据层按集合比对，少一个就整段拒绝 */
  const conversationIds = useMemo(
    () => group.conversations.map((conversation) => conversation.id),
    [group.conversations]
  )
  /**
   * 真正画出来的行 | 按工作区的归档筛选三档
   *
   * 过滤只在这里做，树构建那边给的是全量：
   * 重排要提交该组全部 id，少一个数据层就整段拒绝（段⑥ 踩过）。
   */
  const visibleConversations = useMemo(() => {
    if (archiveFilter === 'all') return group.conversations
    if (archiveFilter === 'only') {
      return group.conversations.filter((conversation) => conversation.archivedFlag)
    }
    return group.conversations.filter((conversation) => !conversation.archivedFlag)
  }, [group.conversations, archiveFilter])
  /** 只有看得见的行参与拖动排序 隐藏的不该占落点 */
  const visibleIds = useMemo(
    () => visibleConversations.map((conversation) => conversation.id),
    [visibleConversations]
  )
  /**
   * 草稿占位行要不要画 | 「只显示已归档」档位下不画
   *
   * 草稿不是归档行，跟「只看归档」的语义冲突；那一档下没有归档的组还会整组隐藏，
   * 硬塞一行草稿就得给整组隐藏的判断开口子。
   */
  const draftId = archiveFilter === 'only' ? null : group.draftId
  /** 草稿插在哪 | 第一个非置顶行之前，全置顶排末尾。它不参与排序，位置单独算 */
  const firstUnpinned = visibleConversations.findIndex((conversation) => !conversation.pinnedFlag)
  const draftIndex =
    draftId === null ? -1 : firstUnpinned === -1 ? visibleConversations.length : firstUnpinned
  /**
   * 拖动源所在段 | null = 没在拖
   *
   * 与分组层同一套手法：分组那边是「默认分组不进 sortable 列表，既不能拖也当不了落点」，
   * 这里对应「非同段的行全段退出」—— 不参与落点、也不跟着让位。
   *
   * 为什么不用收窄 items 的办法：实测在 dragStart 里改 items 会让 dnd-kit 重新注册、
   * 拖拽当场中断。所以两件事分开做——
   * 1. 不当落点：那一行 useSortable(disabled)，它不是 droppable，over 落不上去
   * 2. 不让位：那一行照旧被 dnd-kit 算位移，但样式里不采用（见 Item 的 style）
   */
  const [conversationDragPinned, setConversationDragPinned] = useState<boolean | null>(null)

  /** 记住拖动源在哪一段 好让另一段的行直接退出拖动 */
  function handleConversationDragStart(event: DragStartEvent): void {
    const row = group.conversations.find((conversation) => conversation.id === event.active.id)
    setConversationDragPinned(row?.pinnedFlag ?? null)
  }

  /**
   * 对话拖动松手 | 提交该组完整显示顺序
   *
   * 提交的是整段顺序(含已归档的)，数据层按集合比对，缺一个会整段拒绝。
   * 同段判断在拖动开始就该生效(见 conversationDragPinned)，这里只留一道兜底。
   *
   * 「最近更新」下拖了就先切回手动，再落顺序：
   * 反过来的话第二步失败会留下「顺序是新的、模式还是最近更新」，
   * 一刷新顺序又按时间排回去，比不切更莫名其妙。
   */
  async function handleConversationDragEnd(event: DragEndEvent): Promise<void> {
    setConversationDragPinned(null)
    const { active, over } = event
    if (over === null || active.id === over.id) return
    const from = conversationIds.indexOf(String(active.id))
    const to = conversationIds.indexOf(String(over.id))
    if (from === -1 || to === -1) return
    if (group.conversations[from].pinnedFlag !== group.conversations[to].pinnedFlag) return
    const ids = arrayMove(conversationIds, from, to)
    if (sortMode === 'recent') {
      const switched = await onWorkspaceUpdateView({
        id: workspaceId,
        patch: { sortMode: 'manual' }
      })
      if (!switched.success) {
        toast.error(switched.error)
        return
      }
    }
    void onConversationReorder({ groupId: group.groupId, ids })
  }

  /** 置顶 / 取消置顶 | 行组件只给 id 和下一个状态 这里包成契约入参 */
  function handleConversationPin(id: string, next: boolean): void {
    void onConversationPin({ id, pinned: next })
  }

  /** 打开改名弹窗 | 行组件只给 id，标题从当前列表里取 */
  function handleConversationRename(id: string): void {
    const target = group.conversations.find((conversation) => conversation.id === id)
    if (target !== undefined) setRenameTarget(target)
  }

  /**
   * 归档 / 取消归档
   *
   * 归档成功且这条正开着 → 退回默认页（行已经从侧栏收起来了，停在这没意义）。
   * 取消归档不动当前路由：它变回普通行，页面照看。
   */
  async function handleConversationArchive(id: string, next: boolean): Promise<void> {
    const res = await onConversationArchive({ id, archived: next })
    if (!res.success) {
      toast.error(res.error)
      return
    }
    if (next && location.pathname === `/chat/${id}`) {
      await fallbackToRecentSession(navigate)
    }
  }

  /** 分叉 | 建好直接跳到副本，它是空的就停在欢迎页 */
  async function handleConversationFork(id: string): Promise<void> {
    const res = await onConversationFork({ id })
    if (!res.success) {
      toast.error(res.error)
      return
    }
    navigate(`/chat/${res.data.id}`)
  }

  /**
   * 在本组新建一条对话 | 只开草稿页，不写库
   *
   * 分组收起就先展开：否则草稿行建好了侧栏看不见。
   * group.key 是分组记录真实 id，默认分组也指得到。
   */
  function handleCreateConversation(): void {
    if (!group.isOpen) void onGroupExpand({ id: group.key, open: true })
    void focusGroup(group.key)
    navigate(draftPath(group.key))
  }

  /** 显示分组目录 */
  async function openGroupFolder(): Promise<void> {
    const path = group.path
    if (path == null) return
    // 走Result不抛 | 失败自己弹一句
    const res = await conversationApi.groupOpenFolder({ path })
    if (!res.success) toast.error(`打开失败: ${res.error}`)
  }

  /** 显示图标 */
  function showIcon(): React.JSX.Element {
    if (group.isDefault) {
      return group.isOpen ? <Maximize /> : <Minimize />
    } else if (group.path === null) {
      return group.isOpen ? <PackageOpen /> : <Package />
    } else {
      return group.isOpen ? <FolderOpen /> : <Folder />
    }
  }

  // 分组恒定显示：筛选只筛组内会话，整组不隐藏；没有可见会话时展开为空

  return (
    <SidebarMenuItem
      ref={setNodeRef}
      data-role={UI_ROLES.groupRow}
      data-hy-group-id={group.key}
      // 拖动中浮到上层 否则后面的分组会盖住它
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 20 : undefined,
        opacity: isDragging ? 0.6 : undefined
      }}
    >
      <Collapsible
        open={group.isOpen}
        onOpenChange={(open) => {
          void onGroupExpand({ id: group.key, open })
          // 点分组标题（展开或收起）都视为「激活」它：草稿分组被删时要靠这份记录找上一个分组
          void focusGroup(group.key)
        }}
      >
        {/* 右侧要放两个按钮 给标题留够空间 否则长标题钻到按钮下面
            拖动只从这一行起手：listeners 挂整块会和行内对话的拖动抢指针 */}
        <CollapsibleTrigger
          {...listeners}
          data-action={UI_ACTIONS.groupToggle.name}
          title={group.title}
          className={group.isDefault ? undefined : 'pr-14'}
          render={<SidebarMenuButton />}
        >
          {showIcon()}
          <span className="truncate">{group.title}</span>
        </CollapsibleTrigger>
        {/* 对话列表 */}
        <CollapsibleContent>
          {(visibleConversations.length > 0 || draftId !== null) && (
            <DndContext
              sensors={conversationSensors}
              // 指针必须落在某一行内才算命中 落在外面松手就什么都不改
              collisionDetection={pointerWithin}
              modifiers={[restrictToVerticalAxis]}
              onDragStart={handleConversationDragStart}
              onDragEnd={(event) => void handleConversationDragEnd(event)}
              onDragCancel={() => setConversationDragPinned(null)}
            >
              <SortableContext items={visibleIds} strategy={verticalListSortingStrategy}>
                <SidebarMenuSub className="mr-0 pr-0" data-role={UI_ROLES.conversationList}>
                  {visibleConversations.map((conversation, index) => (
                    <Fragment key={conversation.id}>
                      {/* 草稿占位：插在第一个非置顶行之前，不参与排序 */}
                      {index === draftIndex && draftId !== null && (
                        <DraftItem id={draftId} groupKey={group.key} />
                      )}
                      <Item
                        conversation={conversation}
                        onPin={handleConversationPin}
                        onRename={handleConversationRename}
                        onArchive={(id, next) => void handleConversationArchive(id, next)}
                        onFork={(id) => void handleConversationFork(id)}
                        reorderDisabled={
                          conversationDragPinned !== null &&
                          conversation.pinnedFlag !== conversationDragPinned
                        }
                      />
                    </Fragment>
                  ))}
                  {/* 全组都置顶 / 没有可见行时草稿排在末尾 */}
                  {draftIndex === visibleConversations.length && draftId !== null && (
                    <DraftItem id={draftId} groupKey={group.key} />
                  )}
                </SidebarMenuSub>
              </SortableContext>
            </DndContext>
          )}
        </CollapsibleContent>
      </Collapsible>
      {/* 扩展按钮: 分组菜单 + 新建对话 | 未分组不可改名删除,不给菜单 */}
      {!group.isDefault && (
        <div className="absolute top-1 right-1 flex items-center gap-0.5 group-data-[collapsible=icon]:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger
              data-action={UI_ACTIONS.groupMenuOpen.name}
              render={<Button variant="ghost" size="icon-xs" aria-label="分组操作" />}
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-40">
              <DropdownMenuItem
                data-action={UI_ACTIONS.groupRename.name}
                onClick={() => setRenameFlag(true)}
              >
                重命名
              </DropdownMenuItem>
              {group.path != null && (
                <DropdownMenuItem
                  data-action={UI_ACTIONS.groupFolderReveal.name}
                  onClick={() => void openGroupFolder()}
                >
                  显示在文件夹
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-action={UI_ACTIONS.groupDelete.name}
                onClick={() => setDeleteFlag(true)}
              >
                删除分组
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="新建对话"
            data-action={UI_ACTIONS.conversationCreate.name}
            onClick={handleCreateConversation}
          >
            <Plus />
          </Button>
        </div>
      )}
      <GroupRename
        open={renameFlag}
        /** 这里分组ID肯定非空--未分组打不开这个弹窗 */
        groupId={group.groupId as string}
        groupName={group.title}
        onOpenChange={setRenameFlag}
        onSubmit={onGroupRename}
      />
      <GroupDelete
        open={deleteFlag}
        /** 同上 未分组不给菜单 */
        groupId={group.groupId as string}
        groupName={group.title}
        onOpenChange={setDeleteFlag}
        onSubmit={onGroupDelete}
      />
      <ConversationRename
        open={renameTarget !== null}
        conversationId={renameTarget?.id ?? ''}
        title={renameTarget?.title ?? ''}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
        onSubmit={onConversationUpdateTitle}
      />
    </SidebarMenuItem>
  )
}
