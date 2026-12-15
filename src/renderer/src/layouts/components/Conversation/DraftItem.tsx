import { NavLink } from 'react-router'
import { SidebarMenuSubButton, SidebarMenuSubItem } from '@renderer/components/ui/sidebar'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

interface Props {
  /** 草稿会话 id | 库里还没有这一行 */
  id: string
  /** 归属分组 key | 点回自己时要把 query 带上，否则归属分组丢了 */
  groupKey: string
}

/**
 * 草稿会话的占位行
 *
 * 库里还没有这条会话，这一行只是把「你点开了哪条新对话」画出来；切走就没了，不留任何数据。
 * 只有标题：没有时间、没有置顶标记、没有更多/归档/置顶三个按钮。
 *
 * 不挂 useSortable，也不进 SortableContext 的 items —— 它不参与排序，
 * 拖拽与重排都要求 id 在库里，它不在。
 */
export default function DraftItem({ id, groupKey }: Props): React.JSX.Element {
  return (
    <SidebarMenuSubItem className="pr-0" data-role={UI_ROLES.conversationRow} data-hy-draft-id={id}>
      <SidebarMenuSubButton
        className="[&.active]:bg-sidebar-accent [&.active]:text-sidebar-accent-foreground"
        title="新的对话"
        aria-label="新的对话"
        data-action={UI_ACTIONS.conversationOpen.name}
        render={<NavLink to={`/chat/${id}?groupKey=${encodeURIComponent(groupKey)}`} end />}
      >
        <span className="min-w-0 flex-1 truncate">新的对话</span>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}
