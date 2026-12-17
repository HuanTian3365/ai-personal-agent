import { useEffect, useState } from 'react'
import { SidebarInset, SidebarProvider } from '@renderer/components/ui/sidebar'
import Sidebar from './components/Sidebar'
import { SIDEBAR_WIDTH_DEFAULT } from '@shared/types/config/status'
import { statusApi } from '@renderer/lib/ipc'
import { Outlet } from 'react-router'
import { useStatusLifecycle } from '@renderer/hooks/useStatusLifecycle'

export default function RootLayout(): React.JSX.Element {
  useStatusLifecycle()
  const [sidebar, setSidebar] = useState({ open: true, width: SIDEBAR_WIDTH_DEFAULT })

  useEffect(() => {
    let cancelled = false
    void statusApi.read().then((res) => {
      if (cancelled || !res.success) return
      setSidebar({ open: res.data.sidebar.open, width: res.data.sidebar.width })
    })
    return () => {
      cancelled = true
    }
  }, [])

  function handleOpenChange(open: boolean): void {
    setSidebar((prev) => ({ ...prev, open }))
    void statusApi.sidebarUpdate({ open })
  }

  function handleWidthChange(width: number): void {
    setSidebar((prev) => ({ ...prev, width }))
  }

  function handleWidthCommit(width: number): void {
    setSidebar((prev) => ({ ...prev, width }))
    void statusApi.sidebarUpdate({ width })
  }

  return (
    <SidebarProvider
      open={sidebar.open}
      onOpenChange={handleOpenChange}
      style={{ '--sidebar-width': `${sidebar.width}px` } as React.CSSProperties}
    >
      <Sidebar
        sidebarWidth={sidebar.width}
        onSidebarWidthChange={handleWidthChange}
        onSidebarWidthCommit={handleWidthCommit}
      />
      <SidebarInset className="overflow-hidden">
        <div className="w-full h-screen">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
