import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { ProviderEntry } from '@shared/types/config/provider'
import { protocolLabel } from '../protocols'

interface Props {
  /** 大语言模型配置列表 */
  providers: ProviderEntry[]
  /** 首次读取中 */
  isLoading: boolean
  /** 读列表失败原因 | null = 没出错 */
  loadError: string | null
  /** 点行上「编辑」 */
  onEdit: (entry: ProviderEntry) => void
  /** 点行上「删除」 */
  onDelete: (entry: ProviderEntry) => void
}

/** 大语言模型区配置列表 | 空状态 / 一条一行（name、协议中文名、baseUrl、已选 N 个模型 + 编辑 / 删除） */
export default function ModelProviderList({
  providers,
  isLoading,
  loadError,
  onEdit,
  onDelete
}: Props): React.JSX.Element {
  if (loadError !== null) {
    return (
      <div
        className="rounded-lg border border-dashed border-destructive/40 px-4 py-6 text-center text-sm text-destructive"
        data-role={UI_ROLES.settingsModelList}
      >
        读取模型配置失败：{loadError}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div
        className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
        data-role={UI_ROLES.settingsModelList}
      >
        读取中…
      </div>
    )
  }

  if (providers.length === 0) {
    return (
      <div
        className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
        data-role={UI_ROLES.settingsModelList}
      >
        还没有大语言模型配置
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2" data-role={UI_ROLES.settingsModelList}>
      {providers.map((entry) => (
        <div
          key={entry.id}
          className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3"
          data-role={UI_ROLES.settingsModelRow}
          data-hy-provider-id={entry.id}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{entry.name}</span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                {protocolLabel(entry.protocol)}
              </span>
            </div>
            <span className="truncate text-xs text-muted-foreground">{entry.baseUrl}</span>
            <span className="text-xs text-muted-foreground">已选 {entry.models.length} 个模型</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-action={UI_ACTIONS.settingsModelEdit.name}
              onClick={() => onEdit(entry)}
            >
              编辑
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-action={UI_ACTIONS.settingsModelDelete.name}
              onClick={() => onDelete(entry)}
            >
              删除
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
