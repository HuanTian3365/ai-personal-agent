import { LLM_PROTOCOLS } from '@shared/types/config/provider'
import type { LlmProviderProtocol } from '@shared/types/config/provider'

/** 协议内部值 → 界面显示名 | Record 保证以后加协议 typecheck 会红 */
const LLM_PROTOCOL_LABELS: Record<LlmProviderProtocol, string> = {
  'openai-completions': 'OpenAI 兼容',
  'openai-responses': 'OpenAI Responses',
  'anthropic-messages': 'Anthropic 兼容'
}

/** 协议下拉选项 | 由 LLM_PROTOCOLS 派生，不手写值 */
export const LLM_PROTOCOL_OPTIONS: readonly { value: LlmProviderProtocol; label: string }[] =
  LLM_PROTOCOLS.map((value) => ({ value, label: LLM_PROTOCOL_LABELS[value] }))

/** 协议内部值 → 界面显示名 | 未知值原样显示 */
export function llmProtocolLabel(protocol: LlmProviderProtocol): string {
  return LLM_PROTOCOL_LABELS[protocol] ?? protocol
}
