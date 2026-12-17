import { ChevronDownIcon } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { Field, FieldLabel } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  /** 默认上下文窗口输入文本 | 支持数字 / K / M，留空用默认 */
  defaultContextWindow: string
  onChangeDefaultContextWindow: (value: string) => void
  /** 默认最大输出输入文本 | 支持数字 / K / M，留空用默认 */
  defaultMaxTokens: string
  onChangeDefaultMaxTokens: (value: string) => void
}

/** 模型配置弹窗「高级」区 | 默认上下文窗口 / 默认最大输出 */
export default function ModelProviderAdvancedFields({
  defaultContextWindow,
  onChangeDefaultContextWindow,
  defaultMaxTokens,
  onChangeDefaultMaxTokens
}: Props): React.JSX.Element {
  return (
    <Collapsible>
      <CollapsibleTrigger
        className="group/collapsible flex w-fit items-center gap-1 rounded-md py-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        data-action={UI_ACTIONS.settingsModelAdvancedToggle.name}
      >
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 transition-transform group-data-panel-open/collapsible:rotate-180"
        />
        高级
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex gap-4 pt-3">
          <Field className="flex-1">
            <FieldLabel htmlFor="model-default-context">默认上下文窗口</FieldLabel>
            <Input
              id="model-default-context"
              value={defaultContextWindow}
              onChange={(e) => onChangeDefaultContextWindow(e.target.value)}
              placeholder="1M"
            />
          </Field>
          <Field className="flex-1">
            <FieldLabel htmlFor="model-default-max-tokens">默认最大输出</FieldLabel>
            <Input
              id="model-default-max-tokens"
              value={defaultMaxTokens}
              onChange={(e) => onChangeDefaultMaxTokens(e.target.value)}
              placeholder="128K"
            />
          </Field>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
