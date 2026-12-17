import type { ProviderProtocol } from '@shared/types/config/provider'

/** 协议下拉选项 | 内部值不变，界面显示中文友好名（目标文档 §3.3） */
export const PROTOCOL_OPTIONS: readonly { value: ProviderProtocol; label: string }[] = [
  { value: 'openai-completions', label: 'OpenAI 兼容' },
  { value: 'openai-responses', label: 'OpenAI Responses' },
  { value: 'anthropic-messages', label: 'Anthropic 兼容' }
]

/** 协议内部值 → 界面显示名 | 未知值原样显示 */
export function protocolLabel(protocol: ProviderProtocol): string {
  return PROTOCOL_OPTIONS.find((option) => option.value === protocol)?.label ?? protocol
}
