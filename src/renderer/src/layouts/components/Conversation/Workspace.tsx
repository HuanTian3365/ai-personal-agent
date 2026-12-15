import * as React from 'react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import WorkspaceGroupList from './WorkspaceGroupList'
import WorkspaceHeader from './WorkspaceHeader'
import { CircleX, Loader } from 'lucide-react'
import { toast } from 'sonner'
import { UI_ROLES } from '@renderer/constants/uiMark'
import type { WorkspaceSection } from '@renderer/hooks/useConversationList'
import type { HYWorkspace } from '@shared/types/hyEntity'
import type {
  ConversationArchiveFun,
  ConversationForkFun,
  ConversationPinFun,
  ConversationReorderFun,
  ConversationUpdateTitleFun,
  GroupDeleteFun,
  GroupExpandFun,
  GroupRenameFun,
  GroupReorderFun,
  ToAsync,
  WorkspaceUpdateViewFun
} from '@shared/types/ipcContract'

/**
 * 侧栏内容区 三层渲染: 工作区(SidebarGroup区块) -> 分组(Group) -> 对话(Item)
 * 领域是整棵树 不是单指会话 | 所以内部成员各用本级名字 不再共享Conversation前缀
 * 回调和 ipcContract 同名(域+动作)，本层只负责往下传 不另起一套名字
 */
interface Props {
  /** 每个工作区一个区块 */
  sections: WorkspaceSection[]
  isLoading: boolean
  error: string | null
  /** 请求新建分组：打开弹窗，真正落库由 Sidebar 那头做 */
  onGroupCreateRequest: (workspace: HYWorkspace) => void
  /** 分组展开 | 收起 */
  onGroupExpand: ToAsync<GroupExpandFun>
  onGroupRename: ToAsync<GroupRenameFun>
  onGroupDelete: ToAsync<GroupDeleteFun>
  onGroupReorder: ToAsync<GroupReorderFun>
  onConversationPin: ToAsync<ConversationPinFun>
  onConversationReorder: ToAsync<ConversationReorderFun>
  /** 改对话标题 */
  onConversationUpdateTitle: ToAsync<ConversationUpdateTitleFun>
  /** 归档对话 */
  onConversationArchive: ToAsync<ConversationArchiveFun>
  /** 分叉对话 */
  onConversationFork: ToAsync<ConversationForkFun>
  /** 改工作区视图偏好 */
  onWorkspaceUpdateView: ToAsync<WorkspaceUpdateViewFun>
}

export default function Workspace({
  sections,
  isLoading,
  error,
  onGroupCreateRequest,
  onGroupExpand,
  onGroupRename,
  onGroupDelete,
  onGroupReorder,
  onConversationPin,
  onConversationReorder,
  onConversationUpdateTitle,
  onConversationArchive,
  onConversationFork,
  onWorkspaceUpdateView
}: Props): React.JSX.Element {
  return (
    <SidebarContent data-role={UI_ROLES.workspaceList}>
      {/* 加载状态 */}
      {isLoading && (
        <div className="px-2">
          <hr className="border-t border-muted-foreground my-4" />
          <div className="flex flex-row gap-2 items-center">
            <Loader size={12} />
            <p className=" text-xs text-muted-foreground">加载对话中...</p>
          </div>
        </div>
      )}
      {/* 错误信息 */}
      {error !== null && (
        <div className="px-2">
          <hr className="border-t border-muted-foreground my-4" />
          <div className="flex flex-row gap-2 items-center text-destructive">
            <CircleX size={12} />
            <p className=" text-xs text-destructive">加载失败: {error}</p>
          </div>
        </div>
      )}
      {/* 会话列表：第一层工作区 */}
      {sections.map((section) => (
        <SidebarGroup
          className="py-0"
          key={section.workspace.id}
          data-role={UI_ROLES.workspacePanel}
          data-hy-workspace-id={section.workspace.id}
        >
          <WorkspaceHeader
            title={section.workspace.title}
            setting={section.workspace.setting}
            onAddGroup={() => onGroupCreateRequest(section.workspace)}
            onUpdateView={(patch) => {
              // 设置写失败不能静默：菜单会立刻回弹 用户只会以为「没生效」
              void onWorkspaceUpdateView({ id: section.workspace.id, patch }).then((res) => {
                if (!res.success) toast.error(res.error)
              })
            }}
          />
          <SidebarGroupContent>
            <SidebarMenu data-role={UI_ROLES.groupList}>
              {section.groups.length === 0 && (
                <SidebarMenuItem>
                  <span className="block px-2 py-1 text-xs text-muted-foreground">暂无分组</span>
                </SidebarMenuItem>
              )}
              <WorkspaceGroupList
                workspaceId={section.workspace.id}
                groups={section.groups}
                sortMode={section.workspace.setting.sortMode}
                archiveFilter={section.workspace.setting.archiveFilter}
                onWorkspaceUpdateView={onWorkspaceUpdateView}
                onGroupExpand={onGroupExpand}
                onGroupRename={onGroupRename}
                onGroupDelete={onGroupDelete}
                onGroupReorder={onGroupReorder}
                onConversationPin={onConversationPin}
                onConversationReorder={onConversationReorder}
                onConversationUpdateTitle={onConversationUpdateTitle}
                onConversationArchive={onConversationArchive}
                onConversationFork={onConversationFork}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </SidebarContent>
  )
}
