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
import { toast } from 'sonner'
import GroupRename from './GroupRename'
import GroupDelete from './GroupDelete'
import { useMemo, useState } from 'react'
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
  ConversationCreateFun,
  ConversationForkFun,
  ConversationPinFun,
  ConversationReorderFun,
  ConversationUpdateTitleFun,
  GroupDeleteFun,
  GroupExpandFun,
  GroupRenameFun,
  ToAsync
} from '@shared/types/ipcContract'

/** 第二层分组的行: 可折叠 展开后列出该分组下的对话(第三层) */
interface Props {
  /** 分组节点 */
  group: GroupNode
  /** 新建对话 | 返回新建出来的 id，提示与跳转这里自己做 */
  onConversationCreate: ToAsync<ConversationCreateFun>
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
  group,
  onConversationCreate,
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
  /** 组内对话的界面顺序 | SortableContext 与松手换算共用这一份，不各算一次 */
  const conversationIds = useMemo(
    () => group.conversations.map((conversation) => conversation.id),
    [group.conversations]
  )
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
   */
  function handleConversationDragEnd(event: DragEndEvent): void {
    setConversationDragPinned(null)
    const { active, over } = event
    if (over === null || active.id === over.id) return
    const from = conversationIds.indexOf(String(active.id))
    const to = conversationIds.indexOf(String(over.id))
    if (from === -1 || to === -1) return
    if (group.conversations[from].pinnedFlag !== group.conversations[to].pinnedFlag) return
    void onConversationReorder({
      groupId: group.groupId,
      ids: arrayMove(conversationIds, from, to)
    })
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

  /** 归档 | 失败给提示；归档的正好是当前打开的那条就退回默认页 */
  async function handleConversationArchive(id: string): Promise<void> {
    const res = await onConversationArchive({ id })
    if (!res.success) {
      toast.error(res.error)
      return
    }
    if (location.pathname === `/chat/${id}`) navigate('/')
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

  /** 在本组新建一条对话 | 建失败给提示，建成功就跳过去 */
  async function handleCreateConversation(): Promise<void> {
    const res = await onConversationCreate({ groupId: group.groupId })
    if (!res.success) {
      toast.error(res.error)
      return
    }
    navigate(`/chat/${res.data.id}`)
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

  return (
    <SidebarMenuItem
      ref={setNodeRef}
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
        onOpenChange={(open) => void onGroupExpand({ id: group.key, open })}
      >
        {/* 右侧要放两个按钮 给标题留够空间 否则长标题钻到按钮下面
            拖动只从这一行起手：listeners 挂整块会和行内对话的拖动抢指针 */}
        <CollapsibleTrigger
          {...listeners}
          title={group.title}
          className={group.isDefault ? undefined : 'pr-14'}
          render={<SidebarMenuButton />}
        >
          {showIcon()}
          <span className="truncate">{group.title}</span>
        </CollapsibleTrigger>
        {/* 对话列表 */}
        <CollapsibleContent>
          {group.conversations.length > 0 && (
            <DndContext
              sensors={conversationSensors}
              // 指针必须落在某一行内才算命中 落在外面松手就什么都不改
              collisionDetection={pointerWithin}
              modifiers={[restrictToVerticalAxis]}
              onDragStart={handleConversationDragStart}
              onDragEnd={handleConversationDragEnd}
              onDragCancel={() => setConversationDragPinned(null)}
            >
              <SortableContext items={conversationIds} strategy={verticalListSortingStrategy}>
                <SidebarMenuSub className="mr-0 pr-0">
                  {group.conversations.map((conversation) => (
                    <Item
                      key={conversation.id}
                      conversation={conversation}
                      onPin={handleConversationPin}
                      onRename={handleConversationRename}
                      onArchive={(id) => void handleConversationArchive(id)}
                      onFork={(id) => void handleConversationFork(id)}
                      reorderDisabled={
                        conversationDragPinned !== null &&
                        conversation.pinnedFlag !== conversationDragPinned
                      }
                    />
                  ))}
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
              render={<Button variant="ghost" size="icon-xs" aria-label="分组操作" />}
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-40">
              <DropdownMenuItem onClick={() => setRenameFlag(true)}>重命名</DropdownMenuItem>
              {group.path != null && (
                <DropdownMenuItem onClick={() => void openGroupFolder()}>
                  显示在文件夹
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setDeleteFlag(true)}>删除分组</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="新建对话"
            onClick={() => void handleCreateConversation()}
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
