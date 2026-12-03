import {
  SidebarHeader as SidebarHeaderShell,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import { Plus } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router'
import { toast } from 'sonner'
import iconUrl from '@renderer/assets/icon.png'
import type { ConversationCreateFun, ToAsync } from '@shared/types/ipcContract'

interface Props {
  isLoading: boolean
  /** 新建对话 | 未分组传 groupId: null | 失败提示、成功跳转都由这里决定 */
  onConversationCreate: ToAsync<ConversationCreateFun>
}

export default function SidebarHeader({
  isLoading,
  onConversationCreate
}: Props): React.JSX.Element {
  const navigate = useNavigate()

  /** 新建一条未分组对话并跳过去 */
  async function handleCreate(): Promise<void> {
    const res = await onConversationCreate({ groupId: null })
    if (!res.success) {
      toast.error(res.error)
      return
    }
    navigate(`/chat/${res.data.id}`)
  }

  return (
    <SidebarHeaderShell className="pb-0">
      <SidebarMenu>
        {/* Logo */}
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" render={<NavLink to="/setting" end />}>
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
            onClick={() => void handleCreate()}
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
