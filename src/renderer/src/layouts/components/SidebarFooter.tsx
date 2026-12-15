import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter as SidebarFooterShell
} from '@renderer/components/ui/sidebar'
import { Settings } from 'lucide-react'
import { NavLink } from 'react-router'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

export default function SidebarFooter(): React.JSX.Element {
  return (
    <SidebarFooterShell>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            data-action={UI_ACTIONS.settingsOpen.name}
            render={<NavLink to="/setting" end />}
          >
            <Settings />
            <span>设置</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooterShell>
  )
}
