import { Field, FieldLabel } from '@renderer/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@renderer/components/ui/input-group'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState } from 'react'
import { UI_ACTIONS } from '@renderer/constants/uiMark'

interface Props {
  /** 密钥值（由弹窗表单持有，编辑时回填） */
  value: string
  onChange: (value: string) => void
}

/**
 * API 密钥输入框 | 默认密码框掩码，眼睛按钮在输入框内部右侧，点眼睛切明文
 */
export default function ModelApiKeyInput({ value, onChange }: Props): React.JSX.Element {
  /** 是否显示明文 | 每次弹窗打开重新挂载，默认掩码 */
  const [isVisible, setIsVisible] = useState(false)

  return (
    <Field>
      <FieldLabel htmlFor="model-api-key">API 密钥</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id="model-api-key"
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="本地模型可留空"
          autoComplete="off"
          spellCheck={false}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="icon-xs"
            aria-label={isVisible ? '隐藏 API 密钥' : '显示 API 密钥'}
            aria-pressed={isVisible}
            data-action={UI_ACTIONS.settingsModelKeyToggle.name}
            data-hy-visible={isVisible ? 'true' : 'false'}
            onClick={() => setIsVisible((visible) => !visible)}
          >
            {isVisible ? <EyeOffIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  )
}
