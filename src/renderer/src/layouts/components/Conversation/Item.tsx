import * as React from 'react'
import { NavLink } from 'react-router'
import { Archive, ArchiveRestore, Copy, GitFork, MoreHorizontal, Pencil, Pin } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SidebarMenuSubButton, SidebarMenuSubItem } from '@renderer/components/ui/sidebar'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { relativeTime } from '@renderer/lib/relative-time'
import { copyText } from '@renderer/lib/copy'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { HYConversation } from '@shared/types/hyEntity'

/**
 * 第三层: 一行对话
 *
 * 正常态 标题 + 最后更新时间 + 置顶标记 | 悬浮态 时间让位 换成三个操作按钮
 * 时间与按钮共用右侧同一条槽位(固定宽度) 换态时只换内容 不改布局 标题不会跳
 *
 * 按钮尺寸与间距照分组行(Group.tsx)那套: ghost + icon-xs + gap-0.5 + top-1 right-1
 *
 * 段① 只做界面: 三个操作与菜单项都还没有后端 点下去给一句提示
 * 时间暂时取 conversation.updatedAt —— 它只在改标题时更新 不是真正的「最后活跃」
 */
interface Props {
  /** 会话行数据 */
  conversation: HYConversation
  onPin?: (id: string, next: boolean) => void
  /** 归档 / 取消归档 | next=true 是归档 */
  onArchive?: (id: string, next: boolean) => void
  onRename?: (id: string) => void
  onFork?: (id: string) => void
  /** 拖动时另一段的行直接退出排序 | 不让位也不当落点 */
  reorderDisabled?: boolean
}

export default function Item({
  conversation,
  onPin,
  onArchive,
  onRename,
  onFork,
  reorderDisabled
}: Props): React.JSX.Element {
  /**
   * 这一行的「现在」
   *
   * 渲染期不许读时钟(react-hooks/purity) 所以不能每次渲染现取
   * 挂载时取一次 之后靠悬浮刷新 —— 鼠标停在行上不动时时间不走 这是选定的行为
   */
  const [now, setNow] = React.useState<number>(() => Date.now())
  const refreshNow = React.useCallback((): void => {
    setNow(Date.now())
  }, [])
  const isPinned = conversation.pinnedFlag
  /**
   * 更多菜单是否打开
   *
   * 必须受控：菜单打开后焦点进了菜单，鼠标离开这一行，三个按钮会跟着收起来，
   * 作为锚点的那颗按钮一旦 display:none，下拉菜单就失去定位基准掉到窗口左上角。
   * 打开期间让按钮组保持可见（li 上挂 data-menu-open，下面用 group-data 选择）。
   */
  const [menuOpen, setMenuOpen] = React.useState(false)
  /** 拖动排序 | 挂在整行(li)上 按下移动超过阈值才算拖 轻点仍是进入对话 */
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: conversation.id,
    disabled: reorderDisabled === true
  })

  /** 没接后端时统一走这句 不要静默无响应 */
  const notReady = (action: string): void => {
    toast(`${action}还没接上`)
  }

  /** 复制会话 id | 会话就在手上 不需要往上要 */
  const copySessionId = async (): Promise<void> => {
    const copied = await copyText(conversation.id)
    if (copied) toast.success('已复制会话 ID')
    else toast.error('复制失败')
  }

  /** 行内按钮的点击不能穿透到整行的 NavLink 上 否则点按钮会顺带跳转 */
  const holdClick = (event: React.MouseEvent): void => {
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <SidebarMenuSubItem
      ref={setNodeRef}
      className="pr-0"
      data-role={UI_ROLES.conversationRow}
      data-hy-conversation-id={conversation.id}
      data-hy-archived={conversation.archivedFlag ? 'true' : 'false'}
      data-menu-open={menuOpen ? 'true' : undefined}
      style={{
        // 另一段的行：dnd-kit 照样会算出位移，但不采用 —— 拖动时它应该纹丝不动
        transform: reorderDisabled === true ? undefined : CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 20 : undefined,
        opacity: isDragging ? 0.6 : undefined
      }}
      {...listeners}
    >
      <SidebarMenuSubButton
        className="relative pr-20 [&.active]:bg-sidebar-accent [&.active]:text-sidebar-accent-foreground"
        title={conversation.title}
        aria-label={conversation.title}
        data-action={UI_ACTIONS.conversationOpen.name}
        onPointerEnter={refreshNow}
        render={<NavLink to={'/chat/' + conversation.id} end />}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            // 归档行标题置灰 一眼能看出这条已经收起来了
            conversation.archivedFlag && 'text-muted-foreground/60'
          )}
        >
          {conversation.title}
        </span>
      </SidebarMenuSubButton>

      {/* 静息态: 时间 + 置顶标记 | 与三个按钮同一套定位 悬浮时整组让出来
          没钉时时间贴最右 有钉时在钉左边 间距与按钮之间一致(gap-0.5)
          -translate-x-px 抵掉 SidebarMenuSub 自带的 translate-x-px 右对齐到分组行那条基准线 */}
      <div className="pointer-events-none absolute inset-y-0 right-1 flex -translate-x-px items-center gap-0.5 group-hover/menu-sub-item:invisible group-has-focus-visible/menu-sub-item:invisible group-data-[menu-open]/menu-sub-item:invisible">
        <span className="text-[11px] leading-none tabular-nums text-muted-foreground">
          {/* 最后一条消息的时间 | 一条消息都没有的空对话回落创建时间 */}
          {relativeTime(conversation.lastMessageAt ?? conversation.createdAt, now)}
        </span>
        {isPinned && (
          <span
            className="flex size-6 items-center justify-center text-muted-foreground"
            aria-hidden
          >
            <Pin className="size-3 fill-current" />
          </span>
        )}
      </div>

      {/* 三个操作 | 悬浮或键盘聚焦才出现 顺序从左到右 更多 / 归档 / 置顶
          inset-y-0 + items-center 让按钮跟行高等高居中 不写死 top 偏移
          用 invisible 而不是 hidden：display:none 会让「更多」按钮作为菜单锚点失去尺寸，
          菜单关闭动画期间就会先闪到窗口左上角；visibility 隐藏仍保留 rect 和位置 */}
      <div className="pointer-events-none invisible absolute inset-y-0 right-1 flex -translate-x-px items-center gap-0.5 group-hover/menu-sub-item:pointer-events-auto group-hover/menu-sub-item:visible group-has-focus-visible/menu-sub-item:pointer-events-auto group-has-focus-visible/menu-sub-item:visible group-data-[menu-open]/menu-sub-item:pointer-events-auto group-data-[menu-open]/menu-sub-item:visible">
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            data-action={UI_ACTIONS.conversationMenuOpen.name}
            render={<Button variant="ghost" size="icon-xs" aria-label="更多" onClick={holdClick} />}
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-36">
            <DropdownMenuItem
              data-action={UI_ACTIONS.conversationRename.name}
              onClick={() => {
                if (onRename === undefined) notReady('重命名')
                else onRename(conversation.id)
              }}
            >
              <Pencil />
              重命名
            </DropdownMenuItem>
            <DropdownMenuItem
              data-action={UI_ACTIONS.conversationFork.name}
              onClick={() => {
                if (onFork === undefined) notReady('分叉')
                else onFork(conversation.id)
              }}
            >
              <GitFork />
              分叉
            </DropdownMenuItem>
            <DropdownMenuItem
              data-action={UI_ACTIONS.conversationCopyId.name}
              onClick={() => void copySessionId()}
            >
              <Copy />
              复制会话 ID
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* 归档行这一个位置换成「取消归档」：筛到归档时总得有回头路 */}
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={conversation.archivedFlag ? '取消归档' : '归档'}
          data-action={UI_ACTIONS.conversationArchive.name}
          data-hy-archived={conversation.archivedFlag ? 'true' : 'false'}
          onClick={(event) => {
            holdClick(event)
            const next = !conversation.archivedFlag
            if (onArchive === undefined) notReady(next ? '归档' : '取消归档')
            else onArchive(conversation.id, next)
          }}
        >
          {conversation.archivedFlag ? <ArchiveRestore /> : <Archive />}
        </Button>

        {/* 归档行不给置顶：归档就是收起来，置顶在归档时已经清掉了 */}
        {!conversation.archivedFlag && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={isPinned ? '取消置顶' : '置顶'}
            data-action={UI_ACTIONS.conversationPin.name}
            data-hy-pinned={isPinned ? 'true' : 'false'}
            onClick={(event) => {
              holdClick(event)
              if (onPin === undefined) notReady(isPinned ? '取消置顶' : '置顶')
              else onPin(conversation.id, !isPinned)
            }}
          >
            <Pin className={isPinned ? 'fill-current' : undefined} />
          </Button>
        )}
      </div>
    </SidebarMenuSubItem>
  )
}
