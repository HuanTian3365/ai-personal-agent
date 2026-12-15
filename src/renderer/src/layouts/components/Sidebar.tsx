'use client'
import * as React from 'react'
import { Sidebar as SidebarShell, SidebarRail } from '@renderer/components/ui/sidebar'
import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import Workspace from './Conversation/Workspace'
import { useConversationList } from '@renderer/hooks/useConversationList'
import type { HYWorkspace } from '@shared/types/hyEntity'
import CreateGroupDialog from './Conversation/GroupCreate'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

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
    conversationUpdateTitle,
    conversationPin,
    conversationReorder,
    conversationArchive,
    conversationFork,
    workspaceUpdateView
  } = useConversationList()
  const [createTarget, setCreateTarget] = React.useState<HYWorkspace | null>(null)
  /**
   * 未分组草稿落在哪个默认分组
   *
   * sections[0] 是缺省工作区：workspaceList 按 sort_index 升序读，
   * 而 DEFAULT_WORKSPACE 第一条就是缺省工作区 —— 两处任一变都要同步。
   */
  const defaultGroupKey = sections[0]?.groups.find((group) => group.isDefault)?.key ?? null
  return (
    <SidebarShell>
      <SidebarHeader defaultGroupKey={defaultGroupKey} isLoading={isLoading} />
      <Workspace
        sections={sections}
        isLoading={isLoading}
        error={error}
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
      <SidebarRail data-action={UI_ACTIONS.sidebarToggle.name} />
    </SidebarShell>
  )
}
