import { useMemo, useState } from 'react'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { ProviderModelCandidate } from '@shared/types/ipcContract'

interface Props {
  /** 候选模型 */
  candidates: ProviderModelCandidate[]
  /** 已选模型 id 集合（决定勾选状态） */
  selectedIds: ReadonlySet<string>
  /** 勾选 / 取消勾选 */
  onToggle: (candidate: ProviderModelCandidate) => void
}

/** 获取模型结果：按钮下方展开的可搜索多选面板（不弹窗） */
export default function ModelPickerPanel({
  candidates,
  selectedIds,
  onToggle
}: Props): React.JSX.Element {
  /** 搜索关键词 | 按 id / name 过滤，不区分大小写 */
  const [keyword, setKeyword] = useState('')
  const filtered = useMemo(() => {
    const term = keyword.trim().toLowerCase()
    if (term === '') return candidates
    return candidates.filter(
      (candidate) =>
        candidate.id.toLowerCase().includes(term) || candidate.name.toLowerCase().includes(term)
    )
  }, [candidates, keyword])

  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-border p-2"
      data-role={UI_ROLES.settingsModelPicker}
    >
      <Input
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="搜索模型 id / 名称"
        aria-label="搜索模型"
        data-action={UI_ACTIONS.settingsModelSearch.name}
      />
      {filtered.length === 0 ? (
        <p className="px-1 py-3 text-center text-xs text-muted-foreground">没有匹配的模型</p>
      ) : (
        <div className="scrollbar-subtle flex max-h-56 flex-col gap-0.5 overflow-y-auto">
          {filtered.map((candidate) => (
            <div
              key={candidate.id}
              className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted/50"
              data-role={UI_ROLES.settingsModelPickerRow}
              data-hy-model-id={candidate.id}
            >
              <Checkbox
                checked={selectedIds.has(candidate.id)}
                onCheckedChange={() => onToggle(candidate)}
                aria-label={`选择模型 ${candidate.name}`}
                data-action={UI_ACTIONS.settingsModelSelect.name}
                data-hy-model-id={candidate.id}
              />
              <span className="min-w-0 flex-1 truncate text-xs">{candidate.id}</span>
              {candidate.name !== candidate.id && (
                <span className="shrink-0 truncate text-xs text-muted-foreground">
                  {candidate.name}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
