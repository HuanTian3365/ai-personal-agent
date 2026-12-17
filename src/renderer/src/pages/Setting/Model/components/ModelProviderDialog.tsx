import { useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { Field, FieldGroup, FieldLabel, FieldSet } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { ChevronDownIcon } from 'lucide-react'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import ModelApiKeyInput from './ModelApiKeyInput'
import ModelSelectedList from './ModelSelectedList'

/** 协议下拉选项 | 内部值不变，界面显示中文友好名（目标文档 §3.3） */
const PROTOCOL_OPTIONS = [
  { value: 'openai-completions', label: 'OpenAI 兼容' },
  { value: 'openai-responses', label: 'OpenAI Responses' },
  { value: 'anthropic-messages', label: 'Anthropic 兼容' }
] as const

type ModelProtocol = (typeof PROTOCOL_OPTIONS)[number]['value']

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * 新增 / 编辑模型配置弹窗 | 本期只做静态表单，不接保存、不接 IPC
 */
export default function ModelProviderDialog({ open, onOpenChange }: Props): React.JSX.Element {
  /** 名称 */
  const [name, setName] = useState('')
  /** 协议 | 默认选第一项，属于表单可见值，不是真实配置 */
  const [protocol, setProtocol] = useState<ModelProtocol>(PROTOCOL_OPTIONS[0].value)
  /** API 地址 */
  const [baseUrl, setBaseUrl] = useState('')
  /** 默认上下文窗口 | 仅输入框占位，E 步才接解析规则 */
  const [defaultContextWindow, setDefaultContextWindow] = useState('')
  /** 默认最大输出 | 仅输入框占位，E 步才接解析规则 */
  const [defaultMaxTokens, setDefaultMaxTokens] = useState('')

  /** 保存 / 取消 | 本期都不落盘，只关闭弹窗（B 步接保存） */
  const handleClose = (): void => onOpenChange(false)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="scrollbar-subtle max-h-[85vh] overflow-y-auto sm:max-w-lg"
        data-role={UI_ROLES.dialogPanel}
      >
        <DialogHeader>
          <DialogTitle>新增大语言模型配置</DialogTitle>
          <DialogDescription>本期只展示表单，保存不会写入配置。</DialogDescription>
        </DialogHeader>

        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="model-name">名称</FieldLabel>
              <Input
                id="model-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如 DeepSeek"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="model-protocol">协议</FieldLabel>
              <Select
                items={PROTOCOL_OPTIONS}
                value={protocol}
                onValueChange={(value) => {
                  if (value !== null) setProtocol(value)
                }}
              >
                <SelectTrigger
                  id="model-protocol"
                  className="w-full"
                  data-action={UI_ACTIONS.settingsModelProtocolSelect.name}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROTOCOL_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="model-base-url">API 地址</FieldLabel>
              <Input
                id="model-base-url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.example.com/v1"
                spellCheck={false}
              />
            </Field>

            <ModelApiKeyInput />

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                data-action={UI_ACTIONS.settingsModelFetch.name}
              >
                获取模型
              </Button>
              <p className="text-xs text-muted-foreground">本期占位，暂不请求模型列表。</p>
            </div>

            <ModelSelectedList />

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
                      inputMode="numeric"
                      value={defaultContextWindow}
                      onChange={(e) => setDefaultContextWindow(e.target.value)}
                      placeholder="1M"
                    />
                  </Field>
                  <Field className="flex-1">
                    <FieldLabel htmlFor="model-default-max-tokens">默认最大输出</FieldLabel>
                    <Input
                      id="model-default-max-tokens"
                      inputMode="numeric"
                      value={defaultMaxTokens}
                      onChange={(e) => setDefaultMaxTokens(e.target.value)}
                      placeholder="128K"
                    />
                  </Field>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </FieldGroup>
        </FieldSet>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            data-action={UI_ACTIONS.dialogCancel.name}
            onClick={handleClose}
          >
            取消
          </Button>
          <Button
            type="button"
            data-action={UI_ACTIONS.settingsModelSave.name}
            onClick={handleClose}
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
