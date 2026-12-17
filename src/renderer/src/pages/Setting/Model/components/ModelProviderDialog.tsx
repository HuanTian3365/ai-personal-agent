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
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from '@renderer/components/ui/field'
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
import type { ProviderEntry, ProviderProtocol } from '@shared/types/config/provider'
import { PROTOCOL_OPTIONS } from '../protocols'
import type { ProviderDraft } from '../hooks/useProviderConfig'
import ModelApiKeyInput from './ModelApiKeyInput'
import ModelSelectedList from './ModelSelectedList'

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 编辑的条目 | null = 新增；每次打开由父组件重挂载，用它做表单初始值 */
  entry: ProviderEntry | null
  /** 点保存 | 成功返回 null，失败返回给用户看的错误文案 */
  onSubmit: (draft: ProviderDraft) => Promise<string | null>
}

/** 新增 / 编辑模型配置弹窗 | 保存走 provider:save，失败保留弹窗内容并提示原因 */
export default function ModelProviderDialog({
  open,
  onOpenChange,
  entry,
  onSubmit
}: Props): React.JSX.Element {
  const isEditing = entry !== null
  /** 名称 */
  const [name, setName] = useState(entry?.name ?? '')
  /** 协议 | 新增默认选第一项 */
  const [protocol, setProtocol] = useState<ProviderProtocol>(
    entry?.protocol ?? PROTOCOL_OPTIONS[0].value
  )
  /** API 地址 */
  const [baseUrl, setBaseUrl] = useState(entry?.baseUrl ?? '')
  /** API 密钥 | 编辑时回填，默认掩码 */
  const [apiKey, setApiKey] = useState(entry?.apiKey ?? '')
  /** 默认上下文窗口 | 占位，E 步才接解析规则与保存 */
  const [defaultContextWindow, setDefaultContextWindow] = useState('')
  /** 默认最大输出 | 占位，E 步才接解析规则与保存 */
  const [defaultMaxTokens, setDefaultMaxTokens] = useState('')
  /** 保存失败的原因 | null = 没出错 */
  const [formError, setFormError] = useState<string | null>(null)
  /** 保存中 | 防重复提交 */
  const [isSaving, setIsSaving] = useState(false)

  async function handleSave(): Promise<void> {
    if (isSaving) return
    setIsSaving(true)
    setFormError(null)
    const error = await onSubmit({
      id: entry?.id ?? null,
      name,
      protocol,
      baseUrl,
      apiKey
    })
    setIsSaving(false)
    if (error !== null) {
      setFormError(error)
      return
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="scrollbar-subtle max-h-[85vh] overflow-y-auto sm:max-w-lg"
        data-role={UI_ROLES.dialogPanel}
      >
        <DialogHeader>
          <DialogTitle>{isEditing ? '编辑大语言模型配置' : '新增大语言模型配置'}</DialogTitle>
          <DialogDescription>配置保存在本机，本期不接入对话。</DialogDescription>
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

            <ModelApiKeyInput value={apiKey} onChange={setApiKey} />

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

        <FieldError>{formError}</FieldError>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            data-action={UI_ACTIONS.dialogCancel.name}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            data-action={UI_ACTIONS.settingsModelSave.name}
            onClick={() => void handleSave()}
          >
            {isSaving ? '保存中…' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
