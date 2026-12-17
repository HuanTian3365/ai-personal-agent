import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  /** 区块标题 */
  title: string
  /** 点「新增」| 不传 = 这个类型还没实现，按钮禁用 */
  onAdd?: () => void
}

/** 模型类型分区的区块头（各类型共用）| 左标题 + 右「新增」 */
export default function ModelSectionHeader({ title, onAdd }: Props): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <Button
        type="button"
        size="sm"
        disabled={onAdd === undefined}
        data-action={UI_ACTIONS.settingsModelAdd.name}
        onClick={onAdd}
      >
        新增
      </Button>
    </div>
  )
}
