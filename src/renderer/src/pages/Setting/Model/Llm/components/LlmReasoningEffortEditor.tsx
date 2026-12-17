import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { PlusIcon, TrashIcon } from 'lucide-react'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { LlmProviderReasoningEffort } from '@shared/types/config/provider'

interface Props {
  /** 当前档位列表 | 空 = 该模型不支持思考强度 */
  efforts: LlmProviderReasoningEffort[]
  /** 档位变化 */
  onChange: (efforts: LlmProviderReasoningEffort[]) => void
}

/** 思考强度选项列表编辑器：每行 = 显示名 + 发送值 + 删除；底部「添加档位」 */
export default function LlmReasoningEffortEditor({ efforts, onChange }: Props): React.JSX.Element {
  function updateEffort(index: number, patch: Partial<LlmProviderReasoningEffort>): void {
    onChange(efforts.map((effort, at) => (at === index ? { ...effort, ...patch } : effort)))
  }

  function removeEffort(index: number): void {
    onChange(efforts.filter((_, at) => at !== index))
  }

  function addEffort(): void {
    onChange([...efforts, { label: '', value: null }])
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">思考强度（全部删掉 = 该模型不支持）</p>
      <div className="flex flex-col gap-2" data-role={UI_ROLES.settingsModelReasoningList}>
        {efforts.map((effort, index) => (
          <div
            key={index}
            className="flex items-center gap-2"
            data-role={UI_ROLES.settingsModelReasoningRow}
            data-hy-index={String(index)}
          >
            <Input
              value={effort.label}
              onChange={(e) => updateEffort(index, { label: e.target.value })}
              placeholder="显示名"
              aria-label={`档位 ${index + 1} 显示名`}
            />
            <Input
              value={effort.value ?? ''}
              onChange={(e) =>
                updateEffort(index, { value: e.target.value === '' ? null : e.target.value })
              }
              placeholder="发送值（空 = 不传）"
              aria-label={`档位 ${index + 1} 发送值`}
              spellCheck={false}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="删除档位"
              data-action={UI_ACTIONS.settingsModelReasoningRemove.name}
              onClick={() => removeEffort(index)}
            >
              <TrashIcon />
            </Button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        data-action={UI_ACTIONS.settingsModelReasoningAdd.name}
        onClick={addEffort}
      >
        <PlusIcon />
        添加档位
      </Button>
    </div>
  )
}
