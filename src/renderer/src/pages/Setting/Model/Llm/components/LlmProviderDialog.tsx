import { useLlmFetchModels } from '../../hooks/useLlmFetchModels'
import { useLlmForm } from '../../hooks/useLlmForm'
import type { LlmProviderEntry, LlmProviderEntryInput } from '@shared/types/config/provider'
import type {
  LlmFetchModelsReq,
  LlmFetchModelsRes,
  LlmTestModelReq,
  LlmTestModelRes
} from '@shared/types/ipcContract'
import ModelProviderFormDialog from '../../components/ModelProviderFormDialog'
import LlmProviderAdvancedFields from './LlmProviderAdvancedFields'
import LlmProviderFetchSection from './LlmProviderFetchSection'
import LlmProviderFields from './LlmProviderFields'
import LlmSelectedList from './LlmSelectedList'

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 编辑的条目 | null = 新增；每次打开由父组件重挂载，用它做表单初始值 */
  entry: LlmProviderEntry | null
  /** 点保存 | 成功返回 null，失败返回给用户看的错误文案 */
  onSubmit: (draft: LlmProviderEntryInput) => Promise<string | null>
  /** 按协议拉模型列表 | 不落盘 */
  onFetchModels: (request: LlmFetchModelsReq) => Promise<LlmFetchModelsRes>
  /** 按协议测试一个模型 | 直接转发 Result */
  onTestModel: (request: LlmTestModelReq) => Promise<LlmTestModelRes>
}

/** 新增大语言模型配置弹窗 | 表单状态在 useLlmForm，保存走 provider:save */
export default function LlmProviderDialog({
  open,
  onOpenChange,
  entry,
  onSubmit,
  onFetchModels,
  onTestModel
}: Props): React.JSX.Element {
  const isEditing = entry !== null
  const form = useLlmForm({ entry, onOpenChange, onSubmit })
  const fetchModels = useLlmFetchModels({
    protocol: form.protocol,
    baseUrl: form.baseUrl,
    apiKey: form.apiKey,
    onFetchModels
  })

  return (
    <ModelProviderFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? '编辑大语言模型配置' : '新增大语言模型配置'}
      description="配置保存在本机，本期不接入对话。"
      error={form.formError}
      isSaving={form.isSaving}
      onSave={() => void form.handleSave()}
    >
      <LlmProviderFields
        name={form.name}
        onChangeName={form.setName}
        protocol={form.protocol}
        onChangeProtocol={form.setProtocol}
        baseUrl={form.baseUrl}
        onChangeBaseUrl={form.setBaseUrl}
        apiKey={form.apiKey}
        onChangeApiKey={form.setApiKey}
      />

      <LlmProviderFetchSection
        isFetching={fetchModels.isFetching}
        fetchError={fetchModels.fetchError}
        candidates={fetchModels.candidates}
        selectedIds={form.selectedIds}
        onFetch={() => void fetchModels.handleFetchModels()}
        onToggleCandidate={form.handleToggleCandidate}
      />

      <LlmSelectedList
        models={form.models}
        onChange={form.setModels}
        protocol={form.protocol}
        baseUrl={form.baseUrl}
        apiKey={form.apiKey}
        inheritedContextWindow={form.inheritedContextWindow}
        inheritedMaxTokens={form.inheritedMaxTokens}
        onTestModel={onTestModel}
      />

      <LlmProviderAdvancedFields
        defaultContextWindow={form.defaultContextWindow}
        onChangeDefaultContextWindow={form.setDefaultContextWindow}
        defaultMaxTokens={form.defaultMaxTokens}
        onChangeDefaultMaxTokens={form.setDefaultMaxTokens}
      />
    </ModelProviderFormDialog>
  )
}
