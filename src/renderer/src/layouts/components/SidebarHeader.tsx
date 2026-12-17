import {
  SidebarHeader as SidebarHeaderShell,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import { Plus } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router'
import iconUrl from '@renderer/assets/icon.png'
import { draftPath } from '@renderer/lib/draft'
import { focusGroup } from '@renderer/lib/statusFocus'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  isLoading: boolean
  /** 当前聚焦分组 key（解析后）| null = 没有可用分组 */
  focusedGroupKey: string | null
  /** 当前聚焦分组是否展开 */
  focusedGroupOpen: boolean
  /** 展开当前聚焦分组 */
  onExpandFocusedGroup: () => void
}

export default function SidebarHeader({
  isLoading,
  focusedGroupKey,
  focusedGroupOpen,
  onExpandFocusedGroup
}: Props): React.JSX.Element {
  const navigate = useNavigate()

  /** 新建一条对话 | 落在当前聚焦分组下；收起则自动展开；只开草稿页，不写库 */
  function handleCreate(): void {
    if (focusedGroupKey !== null) void focusGroup(focusedGroupKey)
    if (!focusedGroupOpen) onExpandFocusedGroup()
    navigate(draftPath(focusedGroupKey))
  }

  return (
    <SidebarHeaderShell className="pb-0">
      <SidebarMenu>
        {/* Logo */}
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            data-action={UI_ACTIONS.settingsOpen.name}
            render={<NavLink to="/setting" end />}
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <img className="size-full rounded-lg object-cover" src={iconUrl} alt="幻雨" />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">幻雨</span>
              <span className="truncate text-xs">{'Ciallo～(∠・ω   < )⌒★'}</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
        {/* 新的对话 */}
        <SidebarMenuItem>
          <SidebarMenuButton
            disabled={isLoading}
            className="bg-[#aaaaaa33] mt-4 mb-4"
            data-action={UI_ACTIONS.conversationCreate.name}
            onClick={handleCreate}
          >
            <div className="w-full flex justify-center items-center gap-2">
              <Plus />
              <span className="group-data-[collapsible=icon]:hidden">新的对话</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeaderShell>
  )
}
