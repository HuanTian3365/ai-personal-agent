import { Field, FieldLabel } from '@renderer/components/ui/field'
import { UI_ROLES } from '@renderer/constants/uiMark'
import type { ProviderModel, ProviderProtocol } from '@shared/types/config/provider'
import type { ProviderTestModelReq, ProviderTestModelRes } from '@shared/types/ipcContract'
import ModelSelectedRow from './ModelSelectedRow'

interface Props {
  /** 已选模型 */
  models: ProviderModel[]
  /** 修改已选模型（字段编辑） */
  onChange: (models: ProviderModel[]) => void
  /** 当前表单的连接信息 | 测试用（不用先保存） */
  protocol: ProviderProtocol
  baseUrl: string
  apiKey: string
  /** 继承到的 provider 级默认值 | 模型行留空时 placeholder 显示它 */
  inheritedContextWindow: number
  inheritedMaxTokens: number
  /** 按协议测试一个模型 | 直接转发 Result */
  onTestModel: (request: ProviderTestModelReq) => Promise<ProviderTestModelRes>
}

/** 已选模型列表 | 空状态 + 一行一条（行内展开 / 测试在 ModelSelectedRow） */
export default function ModelSelectedList({
  models,
  onChange,
  protocol,
  baseUrl,
  apiKey,
  inheritedContextWindow,
  inheritedMaxTokens,
  onTestModel
}: Props): React.JSX.Element {
  if (models.length === 0) {
    return (
      <Field>
        <FieldLabel>已选模型</FieldLabel>
        <div
          className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
          data-role={UI_ROLES.settingsModelSelectedList}
        >
          还没有已选模型，点上方「获取模型」勾选
        </div>
      </Field>
    )
  }

  return (
    <Field>
      <FieldLabel>已选模型</FieldLabel>
      <div className="flex flex-col gap-2" data-role={UI_ROLES.settingsModelSelectedList}>
        {models.map((model, index) => (
          <ModelSelectedRow
            key={model.id}
            model={model}
            index={index}
            inheritedContextWindow={inheritedContextWindow}
            inheritedMaxTokens={inheritedMaxTokens}
            onChange={(patch) =>
              onChange(models.map((item) => (item.id === model.id ? { ...item, ...patch } : item)))
            }
            protocol={protocol}
            baseUrl={baseUrl}
            apiKey={apiKey}
            onTestModel={onTestModel}
          />
        ))}
      </div>
    </Field>
  )
}
