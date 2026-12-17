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
import type { ProviderEntry, ProviderModel, ProviderProtocol } from '@shared/types/config/provider'
import {
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_MAX_TOKENS,
  DEFAULT_REASONING_EFFORTS
} from '@shared/types/config/provider'
import type {
  ProviderFetchModelsReq,
  ProviderFetchModelsRes,
  ProviderModelCandidate,
  ProviderTestModelReq,
  ProviderTestModelRes
} from '@shared/types/ipcContract'
import { formatTokenCount, parseTokenCount } from '../tokenCount'
import { PROTOCOL_OPTIONS } from '../protocols'
import { errorMessage } from '../hooks/useProviderConfig'
import type { ProviderDraft } from '../hooks/useProviderConfig'
import ModelApiKeyInput from './ModelApiKeyInput'
import ModelPickerPanel from './ModelPickerPanel'
import ModelSelectedList from './ModelSelectedList'

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 编辑的条目 | null = 新增；每次打开由父组件重挂载，用它做表单初始值 */
  entry: ProviderEntry | null
  /** 点保存 | 成功返回 null，失败返回给用户看的错误文案 */
  onSubmit: (draft: ProviderDraft) => Promise<string | null>
  /** 按协议拉模型列表 | 不落盘 */
  onFetchModels: (request: ProviderFetchModelsReq) => Promise<ProviderFetchModelsRes>
  /** 按协议测试一个模型 | 直接转发 Result */
  onTestModel: (request: ProviderTestModelReq) => Promise<ProviderTestModelRes>
}

/** 新增 / 编辑模型配置弹窗 | 保存走 provider:save，失败保留弹窗内容并提示原因 */
export default function ModelProviderDialog({
  open,
  onOpenChange,
  entry,
  onSubmit,
  onFetchModels,
  onTestModel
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
  /** 已选模型 | 编辑时回填 */
  const [models, setModels] = useState<ProviderModel[]>(entry?.models ?? [])
  /** 拉回的候选模型 | null = 面板还没展开 */
  const [candidates, setCandidates] = useState<ProviderModelCandidate[] | null>(null)
  /** 正在拉模型列表 */
  const [isFetching, setIsFetching] = useState(false)
  /** 拉模型列表失败原因 | null = 没出错 */
  const [fetchError, setFetchError] = useState<string | null>(null)
  /** 默认上下文窗口 | 输入文本，支持数字 / K / M；留空用默认 */
  const [defaultContextWindow, setDefaultContextWindow] = useState(
    entry === null ? '' : formatTokenCount(entry.defaultContextWindow)
  )
  /** 默认最大输出 | 输入文本，支持数字 / K / M；留空用默认 */
  const [defaultMaxTokens, setDefaultMaxTokens] = useState(
    entry === null ? '' : formatTokenCount(entry.defaultMaxTokens)
  )
  /** 保存失败的原因 | null = 没出错 */
  const [formError, setFormError] = useState<string | null>(null)
  /** 保存中 | 防重复提交 */
  const [isSaving, setIsSaving] = useState(false)

  /** 解析高级区两个输入 | undefined = 非法，null = 留空（用默认） */
  const parsedDefaultContextWindow = parseTokenCount(defaultContextWindow)
  const parsedDefaultMaxTokens = parseTokenCount(defaultMaxTokens)
  /** 模型行 placeholder 用的继承值 | 非法 / 留空时回落到默认 */
  const inheritedContextWindow =
    parsedDefaultContextWindow === undefined || parsedDefaultContextWindow === null
      ? DEFAULT_CONTEXT_WINDOW
      : parsedDefaultContextWindow
  const inheritedMaxTokens =
    parsedDefaultMaxTokens === undefined || parsedDefaultMaxTokens === null
      ? DEFAULT_MAX_TOKENS
      : parsedDefaultMaxTokens

  /** 当前已选模型 id 集合 | 给候选面板决定勾选状态 */
  const selectedIds = new Set(models.map((model) => model.id))

  async function handleFetchModels(): Promise<void> {
    if (isFetching) return
    setIsFetching(true)
    setFetchError(null)
    try {
      const res = await onFetchModels({ protocol, baseUrl, apiKey })
      if (!res.success) {
        // 失败保留已选模型与已有候选
        setFetchError(res.error)
        return
      }
      setCandidates(res.data)
    } catch (error) {
      // IPC reject：复位 loading 并把原因显示在按钮下方
      setFetchError(`获取模型调用失败：${errorMessage(error)}`)
    } finally {
      setIsFetching(false)
    }
  }

  function handleToggleCandidate(candidate: ProviderModelCandidate): void {
    if (selectedIds.has(candidate.id)) {
      setModels((current) => current.filter((model) => model.id !== candidate.id))
      return
    }
    setModels((current) => [
      ...current,
      {
        id: candidate.id,
        name: candidate.name,
        // 新建模型默认带 4 项预设：默认(null) / Low / High / Max
        reasoningEfforts: DEFAULT_REASONING_EFFORTS.map((effort) => ({ ...effort }))
      }
    ])
  }

  async function handleSave(): Promise<void> {
    if (isSaving) return
    // 高级区两个输入先解析校验：非法就不发保存，弹窗内容保留
    if (parsedDefaultContextWindow === undefined) {
      setFormError('上下文窗口格式不对：支持数字或 128K / 1M')
      return
    }
    if (parsedDefaultMaxTokens === undefined) {
      setFormError('最大输出格式不对：支持数字或 128K / 1M')
      return
    }
    setIsSaving(true)
    setFormError(null)
    try {
      const error = await onSubmit({
        id: entry?.id ?? null,
        name,
        protocol,
        baseUrl,
        apiKey,
        models,
        defaultContextWindow: parsedDefaultContextWindow ?? DEFAULT_CONTEXT_WINDOW,
        defaultMaxTokens: parsedDefaultMaxTokens ?? DEFAULT_MAX_TOKENS
      })
      if (error !== null) {
        setFormError(error)
        return
      }
      onOpenChange(false)
    } catch (error) {
      // IPC reject：复位保存中，把原因显示在原有错误位，弹窗内容保留
      setFormError(`保存调用失败：${errorMessage(error)}`)
    } finally {
      setIsSaving(false)
    }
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
                disabled={isFetching}
                data-action={UI_ACTIONS.settingsModelFetch.name}
                onClick={() => void handleFetchModels()}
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
                  onToggle={handleToggleCandidate}
                />
              )}
            </div>

            <ModelSelectedList
              models={models}
              onChange={setModels}
              protocol={protocol}
              baseUrl={baseUrl}
              apiKey={apiKey}
              inheritedContextWindow={inheritedContextWindow}
              inheritedMaxTokens={inheritedMaxTokens}
              onTestModel={onTestModel}
            />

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
