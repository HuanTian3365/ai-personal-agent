import { Field, FieldLabel } from '@renderer/components/ui/field'
import { UI_ROLES } from '@renderer/constants/uiMark'

/**
 * 已选模型列表 | 本期还没有模型可选，只展示空占位
 * 勾选同步 / 展开配置 / 测试 / 复制模型 ID 属于步骤 C、D，不在这里预留
 */
export default function ModelSelectedList(): React.JSX.Element {
  return (
    <Field>
      <FieldLabel>已选模型</FieldLabel>
      <div
        className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
        data-role={UI_ROLES.settingsModelSelectedList}
      >
        已选模型（暂未支持）
      </div>
    </Field>
  )
}
