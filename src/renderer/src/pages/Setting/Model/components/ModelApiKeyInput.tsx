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

/**
 * API 密钥输入框 | 默认密码框掩码，眼睛按钮在输入框内部右侧，点眼睛切明文
 * 本期只维护表单本地态，不读写任何存储
 */
export default function ModelApiKeyInput(): React.JSX.Element {
  /** 输入的密钥原文 */
  const [apiKey, setApiKey] = useState('')
  /** 是否显示明文 */
  const [isVisible, setIsVisible] = useState(false)

  return (
    <Field>
      <FieldLabel htmlFor="model-api-key">API 密钥</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id="model-api-key"
          type={isVisible ? 'text' : 'password'}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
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
