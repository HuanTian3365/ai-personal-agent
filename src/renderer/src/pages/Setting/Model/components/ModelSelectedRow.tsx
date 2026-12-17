import { useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { Field, FieldLabel } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import { ChevronDownIcon } from 'lucide-react'
import { toast } from 'sonner'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { ProviderModel, ProviderProtocol } from '@shared/types/config/provider'
import type { ProviderTestModelReq, ProviderTestModelRes } from '@shared/types/ipcContract'
import { formatTokenCount, parseTokenCount } from '../tokenCount'
import { errorMessage } from '../hooks/useProviderConfig'
import ModelReasoningEffortEditor from './ModelReasoningEffortEditor'

interface Props {
  /** 这一行的模型 */
  model: ProviderModel
  /** 行内输入框 id 后缀 | 同一弹窗里多行不撞 */
  index: number
  /** 继承到的 provider 级默认值 | 输入框留空时 placeholder 显示它 */
  inheritedContextWindow: number
  inheritedMaxTokens: number
  /** 修改该模型的字段 */
  onChange: (patch: Partial<ProviderModel>) => void
  /** 当前表单的连接信息 | 测试用（不用先保存） */
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
  /** 按协议测试该模型 | 直接转发 Result */
  onTestModel: (request: ProviderTestModelReq) => Promise<ProviderTestModelRes>
}

/** 每个模型的测试状态 | 只活在行内 */
type ModelTestState =
  | { status: 'testing' }
  | { status: 'success'; latencyMs: number }
  | { status: 'error'; message: string }

/** 已选模型列表里的一行 | 显示名/id、展开配置、复制模型 ID、测试与行内结果、思考强度 */
export default function ModelSelectedRow({
  model,
  index,
  inheritedContextWindow,
  inheritedMaxTokens,
  onChange,
  protocol,
  baseUrl,
  apiKey,
  onTestModel
}: Props): React.JSX.Element {
  /** 本行测试状态 */
  const [testState, setTestState] = useState<ModelTestState | null>(null)
  const displayName = model.alias || model.name || model.id

  /** token 输入：空 = 继承 provider 默认；带 K/M 的数字转成 token 数；非法忽略（受控值不变） */
  function handleNumberChange(field: 'contextWindow' | 'maxTokens', raw: string): void {
    const parsed = parseTokenCount(raw)
    if (parsed === undefined) return
    onChange(
      field === 'contextWindow'
        ? { contextWindow: parsed ?? undefined }
        : { maxTokens: parsed ?? undefined }
    )
  }

  function handleCopyId(): void {
    void navigator.clipboard.writeText(model.id).then(
      () => toast.success('已复制模型 ID'),
      () => toast.error('复制失败')
    )
  }

  async function handleTestModel(): Promise<void> {
    if (testState?.status === 'testing') return
    setTestState({ status: 'testing' })
    try {
      const res = await onTestModel({ protocol, baseUrl, apiKey, modelId: model.id })
      setTestState(
        res.success
          ? { status: 'success', latencyMs: res.data.latencyMs }
          : { status: 'error', message: res.error }
      )
    } catch (error) {
      // IPC reject（main 没注册通道 / preload 旧等）：不能停在「测试中…」
      setTestState({ status: 'error', message: `测试调用失败：${errorMessage(error)}` })
    }
  }

  return (
    <div
      className="rounded-lg border border-border"
      data-role={UI_ROLES.settingsModelSelectedRow}
      data-hy-model-id={model.id}
    >
      <Collapsible>
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-sm">{displayName}</span>
            {displayName !== model.id && (
              <span className="truncate text-xs text-muted-foreground">{model.id}</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CollapsibleTrigger
              className="group/collapsible inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              data-action={UI_ACTIONS.settingsModelExpand.name}
            >
              <ChevronDownIcon
                aria-hidden="true"
                className="size-3.5 transition-transform group-data-panel-open/collapsible:rotate-180"
              />
              展开配置
            </CollapsibleTrigger>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-action={UI_ACTIONS.settingsModelCopyId.name}
              onClick={handleCopyId}
            >
              复制模型 ID
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={testState?.status === 'testing'}
              data-action={UI_ACTIONS.settingsModelTest.name}
              onClick={() => void handleTestModel()}
            >
              {testState?.status === 'testing' ? '测试中…' : '测试'}
            </Button>
          </div>
        </div>
        <CollapsibleContent>
          <div className="flex flex-col gap-3 border-t border-border px-3 py-3">
            <div className="flex gap-3">
              <Field className="flex-1">
                <FieldLabel htmlFor={`model-alias-${index}`}>显示名</FieldLabel>
                <Input
                  id={`model-alias-${index}`}
                  value={model.alias ?? ''}
                  placeholder={model.name || model.id}
                  onChange={(e) =>
                    onChange({ alias: e.target.value === '' ? undefined : e.target.value })
                  }
                />
              </Field>
              <Field className="flex-1">
                <FieldLabel htmlFor={`model-context-${index}`}>上下文窗口</FieldLabel>
                <Input
                  id={`model-context-${index}`}
                  inputMode="numeric"
                  value={
                    model.contextWindow === undefined ? '' : formatTokenCount(model.contextWindow)
                  }
                  placeholder={formatTokenCount(inheritedContextWindow)}
                  onChange={(e) => handleNumberChange('contextWindow', e.target.value)}
                />
              </Field>
              <Field className="flex-1">
                <FieldLabel htmlFor={`model-max-tokens-${index}`}>最大输出</FieldLabel>
                <Input
                  id={`model-max-tokens-${index}`}
                  inputMode="numeric"
                  value={model.maxTokens === undefined ? '' : formatTokenCount(model.maxTokens)}
                  placeholder={formatTokenCount(inheritedMaxTokens)}
                  onChange={(e) => handleNumberChange('maxTokens', e.target.value)}
                />
              </Field>
            </div>
            <ModelReasoningEffortEditor
              efforts={model.reasoningEfforts ?? []}
              onChange={(efforts) =>
                onChange({ reasoningEfforts: efforts.length > 0 ? efforts : undefined })
              }
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
      {testState?.status === 'success' && (
        <p className="px-3 pb-2 text-xs text-muted-foreground">延迟 {testState.latencyMs} ms</p>
      )}
      {testState?.status === 'error' && (
        <p className="px-3 pb-2 text-xs break-all whitespace-pre-wrap text-destructive">
          {testState.message}
        </p>
      )}
    </div>
  )
}
