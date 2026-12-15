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
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  isLoading: boolean
  /** 未分组草稿落在哪个默认分组 | 取 sections[0] 的默认分组 key */
  defaultGroupKey: string | null
}

export default function SidebarHeader({ isLoading, defaultGroupKey }: Props): React.JSX.Element {
  const navigate = useNavigate()

  /** 新建一条未分组对话 | 只开草稿页，不写库，发送时才落库 */
  function handleCreate(): void {
    navigate(draftPath(defaultGroupKey))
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
            className="bg-[#aaaaaa33] mt-4"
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
