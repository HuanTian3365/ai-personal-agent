import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS } from '@renderer/constants/uiMark'
import type { ProviderModelCandidate } from '@shared/types/ipcContract'
import ModelPickerPanel from './ModelPickerPanel'

interface Props {
  /** 正在拉模型列表 */
  isFetching: boolean
  /** 拉模型列表失败原因 | null = 没出错 */
  fetchError: string | null
  /** 拉回的候选模型 | null = 面板还没展开 */
  candidates: ProviderModelCandidate[] | null
  /** 已选模型 id 集合（决定面板勾选状态） */
  selectedIds: ReadonlySet<string>
  /** 点「获取模型」 */
  onFetch: () => void
  /** 勾选 / 取消勾选候选 */
  onToggleCandidate: (candidate: ProviderModelCandidate) => void
}

/** 模型配置弹窗「获取模型」区 | 按钮 + 失败原因 + 按钮下方可搜索多选面板 */
export default function ModelProviderFetchSection({
  isFetching,
  fetchError,
  candidates,
  selectedIds,
  onFetch,
  onToggleCandidate
}: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={isFetching}
        data-action={UI_ACTIONS.settingsModelFetch.name}
        onClick={onFetch}
      >
        {isFetching ? '获取中…' : '获取模型'}
      </Button>
      {fetchError !== null && (
        <p role="alert" className="text-xs text-destructive">
          {fetchError}
        </p>
      )}
      {candidates !== null && (
        <ModelPickerPanel
          candidates={candidates}
          selectedIds={selectedIds}
          onToggle={onToggleCandidate}
        />
      )}
    </div>
  )
}
