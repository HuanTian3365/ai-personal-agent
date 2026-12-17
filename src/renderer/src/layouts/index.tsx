import { useState } from 'react'
import { SidebarInset, SidebarProvider } from '@renderer/components/ui/sidebar'
import Sidebar from './components/Sidebar'
import { SIDEBAR_WIDTH_DEFAULT } from './components/SidebarResizeHandle'
import { Outlet } from 'react-router'
import { useStatusLifecycle } from '@renderer/hooks/useStatusLifecycle'

export default function RootLayout(): React.JSX.Element {
  useStatusLifecycle()
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_WIDTH_DEFAULT)
  return (
    <SidebarProvider style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}>
      <Sidebar sidebarWidth={sidebarWidth} onSidebarWidthChange={setSidebarWidth} />
      <SidebarInset className="overflow-hidden">
        <div className="w-full h-screen">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
