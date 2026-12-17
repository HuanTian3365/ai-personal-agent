import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { FieldError, FieldGroup, FieldSet } from '@renderer/components/ui/field'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import type { ProviderEntry } from '@shared/types/config/provider'
import type {
  ProviderFetchModelsReq,
  ProviderFetchModelsRes,
  ProviderTestModelReq,
  ProviderTestModelRes
} from '@shared/types/ipcContract'
import { useProviderFetchModels } from '../hooks/useProviderFetchModels'
import { useProviderForm } from '../hooks/useProviderForm'
import type { ProviderDraft } from '../hooks/useProviderConfig'
import ModelProviderAdvancedFields from './ModelProviderAdvancedFields'
import ModelProviderFetchSection from './ModelProviderFetchSection'
import ModelProviderFields from './ModelProviderFields'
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

/** 新增 / 编辑模型配置弹窗 | 表单状态在 useProviderForm，保存走 provider:save */
export default function ModelProviderDialog({
  open,
  onOpenChange,
  entry,
  onSubmit,
  onFetchModels,
  onTestModel
}: Props): React.JSX.Element {
  const isEditing = entry !== null
  const form = useProviderForm({ entry, onOpenChange, onSubmit })
  const fetchModels = useProviderFetchModels({
    protocol: form.protocol,
    baseUrl: form.baseUrl,
    apiKey: form.apiKey,
    onFetchModels
  })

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
            <ModelProviderFields
              name={form.name}
              onChangeName={form.setName}
              protocol={form.protocol}
              onChangeProtocol={form.setProtocol}
              baseUrl={form.baseUrl}
              onChangeBaseUrl={form.setBaseUrl}
              apiKey={form.apiKey}
              onChangeApiKey={form.setApiKey}
            />

            <ModelProviderFetchSection
              isFetching={fetchModels.isFetching}
              fetchError={fetchModels.fetchError}
              candidates={fetchModels.candidates}
              selectedIds={form.selectedIds}
              onFetch={() => void fetchModels.handleFetchModels()}
              onToggleCandidate={form.handleToggleCandidate}
            />

            <ModelSelectedList
              models={form.models}
              onChange={form.setModels}
              protocol={form.protocol}
              baseUrl={form.baseUrl}
              apiKey={form.apiKey}
              inheritedContextWindow={form.inheritedContextWindow}
              inheritedMaxTokens={form.inheritedMaxTokens}
              onTestModel={onTestModel}
            />

            <ModelProviderAdvancedFields
              defaultContextWindow={form.defaultContextWindow}
              onChangeDefaultContextWindow={form.setDefaultContextWindow}
              defaultMaxTokens={form.defaultMaxTokens}
              onChangeDefaultMaxTokens={form.setDefaultMaxTokens}
            />
          </FieldGroup>
        </FieldSet>

        <FieldError>{form.formError}</FieldError>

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
            disabled={form.isSaving}
            data-action={UI_ACTIONS.settingsModelSave.name}
            onClick={() => void form.handleSave()}
          >
            {form.isSaving ? '保存中…' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
