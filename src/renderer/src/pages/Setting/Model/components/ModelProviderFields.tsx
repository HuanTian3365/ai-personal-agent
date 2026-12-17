import { Field, FieldLabel } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { UI_ACTIONS } from '@renderer/constants/uiMark'
import type { ProviderProtocol } from '@shared/types/config/provider'
import { PROTOCOL_OPTIONS } from '../protocols'
import ModelApiKeyInput from './ModelApiKeyInput'

interface Props {
  /** 名称 */
  name: string
  onChangeName: (value: string) => void
  /** 协议 | 内部值，界面显示中文名 */
  protocol: ProviderProtocol
  onChangeProtocol: (value: ProviderProtocol) => void
  /** API 地址 */
  baseUrl: string
  onChangeBaseUrl: (value: string) => void
  /** API 密钥（受控传值，默认掩码） */
  apiKey: string
  onChangeApiKey: (value: string) => void
}

/** 模型配置弹窗的基本信息区 | 名称 / 协议 / API 地址 / API 密钥 */
export default function ModelProviderFields({
  name,
  onChangeName,
  protocol,
  onChangeProtocol,
  baseUrl,
  onChangeBaseUrl,
  apiKey,
  onChangeApiKey
}: Props): React.JSX.Element {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="model-name">名称</FieldLabel>
        <Input
          id="model-name"
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="例如 DeepSeek"
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="model-protocol">协议</FieldLabel>
        <Select
          items={PROTOCOL_OPTIONS}
          value={protocol}
          onValueChange={(value) => {
            if (value !== null) onChangeProtocol(value)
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
          onChange={(e) => onChangeBaseUrl(e.target.value)}
          placeholder="https://api.example.com/v1"
          spellCheck={false}
        />
      </Field>

      <ModelApiKeyInput value={apiKey} onChange={onChangeApiKey} />
    </>
  )
}
