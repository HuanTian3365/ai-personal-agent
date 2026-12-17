'use client'
import * as React from 'react'
import { Sidebar as SidebarShell, SidebarRail } from '@renderer/components/ui/sidebar'
import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import SidebarResizeHandle from './SidebarResizeHandle'
import Workspace from './Conversation/Workspace'
import { useConversationList } from '@renderer/hooks/useConversationList'
import { useFocusedGroups } from '@renderer/lib/statusFocus'
import type { HYWorkspace } from '@shared/types/hyEntity'
import CreateGroupDialog from './Conversation/GroupCreate'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

export default function Sidebar({
  sidebarWidth,
  onSidebarWidthChange,
  onSidebarWidthCommit
}: {
  sidebarWidth: number
  onSidebarWidthChange: (width: number) => void
  onSidebarWidthCommit: (width: number) => void
}): React.JSX.Element {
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
  const focusedGroups = useFocusedGroups()
  /**
   * 当前聚焦分组：focusedGroups 里第一个仍存在的分组；
   * 全部失效（或还没加载）回第一个工作区的未分组。
   *
   * sections[0] 是第一个工作区：workspaceList 按 sort_index 升序读，
   * 而 DEFAULT_WORKSPACE 第一条就是缺省工作区 —— 两处任一变都要同步。
   */
  const allGroups = sections.flatMap((section) => section.groups)
  const focusedGroup =
    focusedGroups
      .map((key) => allGroups.find((group) => group.key === key))
      .find((group) => group !== undefined) ?? sections[0]?.groups.find((group) => group.isDefault)
  const focusedGroupKey = focusedGroup?.key ?? null
  return (
    <SidebarShell>
      <SidebarHeader
        isLoading={isLoading}
        focusedGroupKey={focusedGroupKey}
        focusedGroupOpen={focusedGroup?.isOpen === true}
        onExpandFocusedGroup={() => {
          if (focusedGroup !== undefined && !focusedGroup.isOpen) {
            void groupExpand({ id: focusedGroup.key, open: true })
          }
        }}
      />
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
      <SidebarResizeHandle
        width={sidebarWidth}
        onWidthChange={onSidebarWidthChange}
        onWidthCommit={onSidebarWidthCommit}
      />
    </SidebarShell>
  )
}
