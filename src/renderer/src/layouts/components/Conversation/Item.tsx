import * as React from 'react'
import { NavLink } from 'react-router'
import { Archive, Copy, GitFork, MoreHorizontal, Pencil, Pin } from 'lucide-react'
import { toast } from 'sonner'
import { SidebarMenuSubButton } from '@renderer/components/ui/sidebar'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { relativeTime } from '@renderer/lib/relative-time'
import { copyText } from '@renderer/lib/copy'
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
  /** 置顶态 | 段②前没有真数据 不传即未置顶 */
  pinned?: boolean
  onPin?: (id: string, next: boolean) => void
  onArchive?: (id: string) => void
  onRename?: (id: string) => void
  onFork?: (id: string) => void
}

/** 临时: 置顶后的样子没法从库里拿到 想看就把这里改成 true 段②接 pinned_flag 时整段删掉 */
const PREVIEW_PINNED = false

export default function Item({
  conversation,
  pinned,
  onPin,
  onArchive,
  onRename,
  onFork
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
  const isPinned = pinned ?? PREVIEW_PINNED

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
    <>
      <SidebarMenuSubButton
        className="relative pr-20 [&.active]:bg-sidebar-accent [&.active]:text-sidebar-accent-foreground"
        title={conversation.title}
        onPointerEnter={refreshNow}
        render={<NavLink to={'/chat/' + conversation.id} end />}
      >
        <span className="min-w-0 flex-1 truncate">{conversation.title}</span>
      </SidebarMenuSubButton>

      {/* 静息态: 时间 + 置顶标记 | 与三个按钮同一套定位 悬浮时整组让出来
          没钉时时间贴最右 有钉时在钉左边 间距与按钮之间一致(gap-0.5)
          -translate-x-px 抵掉 SidebarMenuSub 自带的 translate-x-px 右对齐到分组行那条基准线 */}
      <div className="pointer-events-none absolute inset-y-0 right-1 flex -translate-x-px items-center gap-0.5 group-hover/menu-sub-item:invisible group-has-focus-visible/menu-sub-item:invisible">
        <span className="text-[11px] leading-none tabular-nums text-muted-foreground">
          {relativeTime(conversation.updatedAt, now)}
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
          inset-y-0 + items-center 让按钮跟行高等高居中 不写死 top 偏移 */}
      <div className="absolute inset-y-0 right-1 hidden -translate-x-px items-center gap-0.5 group-hover/menu-sub-item:flex group-has-focus-visible/menu-sub-item:flex">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-xs" aria-label="更多" onClick={holdClick} />}
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-36">
            <DropdownMenuItem
              onClick={() => {
                if (onRename === undefined) notReady('重命名')
                else onRename(conversation.id)
              }}
            >
              <Pencil />
              重命名
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                if (onFork === undefined) notReady('分叉')
                else onFork(conversation.id)
              }}
            >
              <GitFork />
              分叉
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void copySessionId()}>
              <Copy />
              复制会话 ID
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="归档"
          onClick={(event) => {
            holdClick(event)
            if (onArchive === undefined) notReady('归档')
            else onArchive(conversation.id)
          }}
        >
          <Archive />
        </Button>

        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={isPinned ? '取消置顶' : '置顶'}
          onClick={(event) => {
            holdClick(event)
            if (onPin === undefined) notReady(isPinned ? '取消置顶' : '置顶')
            else onPin(conversation.id, !isPinned)
          }}
        >
          <Pin className={isPinned ? 'fill-current' : undefined} />
        </Button>
      </div>
    </>
  )
}
