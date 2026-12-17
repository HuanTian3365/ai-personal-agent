import { Button } from '@renderer/components/ui/button'
import { SidebarGroupLabel } from '@renderer/components/ui/sidebar'
import { FolderPlus, MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator
} from '@renderer/components/ui/dropdown-menu'
import type { HYEWorkspaceSetting } from '@shared/types/hyExpand'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

/** 第一层工作区的区块头: 显示工作区名 右侧「+」新建分组、齿轮位改视图偏好 */
interface Props {
  /** 工作区显示名 */
  title: string
  /** 本工作区的视图偏好 | 转换层已补齐默认值 */
  setting: Required<HYEWorkspaceSetting>
  onAddGroup: () => void
  /** 只传要改的那一项 由数据层与现有值合并 */
  onUpdateView: (patch: Partial<Required<HYEWorkspaceSetting>>) => void
}
export default function WorkspaceHeader({
  title,
  setting,
  onAddGroup,
  onUpdateView
}: Props): React.JSX.Element {
  return (
    <SidebarGroupLabel className="pr-1">
      <div className="w-full flex justify-between items-center">
        {title}
        <div className="flex justify-end items-center gap-2">
          <Button
            size={'lg'}
            variant="link"
            className={'p-0'}
            aria-label="新建分组"
            data-action={UI_ACTIONS.groupCreate.name}
            onClick={() => {
              onAddGroup()
            }}
          >
            <FolderPlus />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              data-action={UI_ACTIONS.workspaceMenuOpen.name}
              render={<Button variant="ghost" size="icon-xs" aria-label="视图设置" />}
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-44">
              <DropdownMenuGroup>
                <DropdownMenuLabel>排序方式</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={setting.sortMode}
                  onValueChange={(value: unknown) => {
                    if (value !== 'manual' && value !== 'recent') return
                    onUpdateView({ sortMode: value })
                  }}
                >
                  <DropdownMenuRadioItem
                    value="manual"
                    data-action={UI_ACTIONS.workspaceSortSelect.name}
                    data-hy-sort-mode="manual"
                  >
                    手动排序
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem
                    value="recent"
                    data-action={UI_ACTIONS.workspaceSortSelect.name}
                    data-hy-sort-mode="recent"
                  >
                    最近更新
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>筛选会话</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={setting.archiveFilter}
                  onValueChange={(value: unknown) => {
                    if (value !== 'hide' && value !== 'all' && value !== 'only') return
                    onUpdateView({ archiveFilter: value })
                  }}
                >
                  <DropdownMenuRadioItem
                    value="hide"
                    data-action={UI_ACTIONS.workspaceArchiveSelect.name}
                    data-hy-archive-filter="hide"
                  >
                    隐藏已归档
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem
                    value="all"
                    data-action={UI_ACTIONS.workspaceArchiveSelect.name}
                    data-hy-archive-filter="all"
                  >
                    全部会话
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem
                    value="only"
                    data-action={UI_ACTIONS.workspaceArchiveSelect.name}
                    data-hy-archive-filter="only"
                  >
                    只显示已归档
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </SidebarGroupLabel>
  )
}
