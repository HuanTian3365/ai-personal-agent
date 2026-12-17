import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  /** 区块标题 */
  title: string
  /** 点「新增」 */
  onAdd: () => void
  /** 暂未支持的区块禁用「新增」 */
  isAddDisabled?: boolean
}

/** 区块头 | 左标题 + 右「新增」 */
export default function ModelSectionHeader({
  title,
  onAdd,
  isAddDisabled = false
}: Props): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <Button
        type="button"
        size="sm"
        disabled={isAddDisabled}
        data-action={UI_ACTIONS.settingsModelAdd.name}
        onClick={onAdd}
      >
        新增
      </Button>
    </div>
  )
}
