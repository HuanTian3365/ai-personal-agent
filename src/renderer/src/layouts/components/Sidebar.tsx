'use client'
import * as React from 'react'
import { Sidebar as SidebarShell, SidebarRail } from '@renderer/components/ui/sidebar'
import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import Workspace from './Conversation/Workspace'
import { useConversationList } from '@renderer/hooks/useConversationList'
import type { HYWorkspace } from '@shared/types/hyEntity'
import CreateGroupDialog from './Conversation/GroupCreate'

export default function Sidebar(): React.JSX.Element {
  const {
    sections,
    isLoading,
    error,
    groupCreate,
    groupExpand,
    groupRename,
    groupDelete,
    groupReorder,
    conversationCreate,
    conversationUpdateTitle,
    conversationPin,
    conversationReorder,
    conversationArchive,
    conversationFork,
    workspaceUpdateView
  } = useConversationList()
  const [createTarget, setCreateTarget] = React.useState<HYWorkspace | null>(null)
  return (
    <SidebarShell>
      <SidebarHeader onConversationCreate={conversationCreate} isLoading={isLoading} />
      <Workspace
        sections={sections}
        isLoading={isLoading}
        error={error}
        onConversationCreate={conversationCreate}
        onGroupCreateRequest={setCreateTarget}
        onGroupExpand={groupExpand}
        onGroupRename={groupRename}
        onGroupDelete={groupDelete}
        onGroupReorder={groupReorder}
        onConversationPin={conversationPin}
        onConversationReorder={conversationReorder}
        onConversationUpdateTitle={conversationUpdateTitle}
        onConversationArchive={conversationArchive}
        onConversationFork={conversationFork}
        onWorkspaceUpdateView={workspaceUpdateView}
      />
      <CreateGroupDialog
        open={createTarget !== null}
        workspaceTitle={createTarget?.title ?? ''}
        onOpenChange={(open) => {
          if (!open) setCreateTarget(null)
        }}
        onSubmit={(data) => {
          return groupCreate({ ...data, workspaceId: createTarget?.id })
        }}
      />
      <SidebarFooter />
      <SidebarRail />
    </SidebarShell>
  )
}
