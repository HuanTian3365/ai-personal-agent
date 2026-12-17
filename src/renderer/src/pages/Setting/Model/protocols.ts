import { PROVIDER_PROTOCOLS } from '@shared/types/config/provider'
import type { ProviderProtocol } from '@shared/types/config/provider'

/** 协议内部值 → 界面显示名 | Record 保证以后加协议 typecheck 会红 */
const PROTOCOL_LABELS: Record<ProviderProtocol, string> = {
  'openai-completions': 'OpenAI 兼容',
  'openai-responses': 'OpenAI Responses',
  'anthropic-messages': 'Anthropic 兼容'
}

/** 协议下拉选项 | 由 PROVIDER_PROTOCOLS 派生，不手写值 */
export const PROTOCOL_OPTIONS: readonly { value: ProviderProtocol; label: string }[] =
  PROVIDER_PROTOCOLS.map((value) => ({ value, label: PROTOCOL_LABELS[value] }))

/** 协议内部值 → 界面显示名 | 未知值原样显示 */
export function protocolLabel(protocol: ProviderProtocol): string {
  return PROTOCOL_LABELS[protocol] ?? protocol
}
