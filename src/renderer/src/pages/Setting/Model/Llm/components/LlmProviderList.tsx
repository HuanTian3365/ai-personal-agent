import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { LlmProviderEntry } from '@shared/types/config/provider'
import { llmProtocolLabel } from '../protocols'

interface Props {
  /** 大语言模型配置列表 */
  providers: LlmProviderEntry[]
  /** 点行上「编辑」 */
  onEdit: (entry: LlmProviderEntry) => void
  /** 点行上「删除」 */
  onDelete: (entry: LlmProviderEntry) => void
}

/** 大语言模型配置列表的行 | 一条一行（名称、协议中文名、API 地址、已选 N 个模型 + 编辑 / 删除） */
export default function LlmProviderList({ providers, onEdit, onDelete }: Props): React.JSX.Element {
  return (
    <>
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
                {llmProtocolLabel(entry.protocol)}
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
    </>
  )
}
