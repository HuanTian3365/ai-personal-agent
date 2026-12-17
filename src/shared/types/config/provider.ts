/**
 * `provider.json` 的形状与默认值常量
 *
 * 放：模型配置持久化的形状（按模型类型分组：大语言模型一组，视觉 / 音频以后各自一组）、默认值常量
 * 不放：解析 / 序列化 / 读写（在 `main/config/file/provider.ts`）、IPC 一次请求/响应（在 `ipcContract.ts`）
 *
 * 命名归属：描述「这份配置文件」的通用符号不带前缀（`ProviderState` / `ProviderKind`）；
 * 只对某一种模型成立的符号带类型前缀（`Llm…`）——视觉 / 音频的字段和 LLM 不一样，名字先分开。
 */

/** ====================  通用  ==================== */

/** 大语言模型在 provider.json 里的键 | 也是 IPC 保存时的 kind 值 */
export const LLM_KIND = 'llm' as const

/** 已实现的模型类型（真源）| 与 provider.json 顶层数组一一对应 */
export const PROVIDER_KINDS = [LLM_KIND] as const

/** 模型类型 */
export type ProviderKind = (typeof PROVIDER_KINDS)[number]

/** provider.json 顶层 | 只含已实现的类型，视觉 / 音频暂不落盘 */
export interface ProviderState {
  version: 1
  llm: LlmProviderEntry[]
}

/** ====================  大语言模型  ==================== */

/** 大语言模型协议枚举（真源）| 界面显示中文友好名（见 Model/Llm/protocols.ts） */
export const LLM_PROTOCOLS = [
  'openai-completions',
  'openai-responses',
  'anthropic-messages'
] as const

/** 协议内部值 */
export type LlmProviderProtocol = (typeof LLM_PROTOCOLS)[number]

/** 一个思考强度档位 | label 界面显示名，value 真发给协议的值（null = 不传，服务端默认） */
export interface LlmProviderReasoningEffort {
  label: string
  value: string | null
}

/** 新建模型默认带的思考强度预设（代码常量，不落盘） */
export const DEFAULT_LLM_REASONING_EFFORTS: readonly LlmProviderReasoningEffort[] = [
  { label: '默认', value: null },
  { label: 'Low', value: 'low' },
  { label: 'High', value: 'high' },
  { label: 'Max', value: 'max' }
]

/** 大语言模型默认上下文窗口（1M） */
export const DEFAULT_LLM_CONTEXT_WINDOW = 1048576
/** 大语言模型默认最大输出（128K） */
export const DEFAULT_LLM_MAX_TOKENS = 131072

export interface LlmProviderModel {
  /** 模型名，发请求用；「复制模型 ID」复制它 */
  id: string
  /** 拉取到的展示名，没有就用 id */
  name: string
  /** 可空，本地显示名；显示优先级 alias > name > id */
  alias?: string
  /** 可空；解析：模型 ?? provider ?? DEFAULT_LLM_CONTEXT_WINDOW */
  contextWindow?: number
  /** 可空；解析：模型 ?? provider ?? DEFAULT_LLM_MAX_TOKENS */
  maxTokens?: number
  /** 可空；这个模型的思考强度选项列表；空 / 缺省 = 不支持思考强度 */
  reasoningEfforts?: LlmProviderReasoningEffort[]
}

export interface LlmProviderEntry {
  /** `prv-llm-<随机串>`，整份文件内唯一 */
  id: string
  /** 必填，用户备注 */
  name: string
  protocol: LlmProviderProtocol
  /** 必填，原样存；`/models` 等路径由协议自己拼 */
  baseUrl: string
  /** 可空（本地模型没有 key，空则不带鉴权头）；明文存 */
  apiKey: string
  /** 只存勾选的模型；允许为空 */
  models: LlmProviderModel[]
  /** provider 级默认值，缺省用 DEFAULT_LLM_CONTEXT_WINDOW */
  defaultContextWindow: number
  /** provider 级默认值，缺省用 DEFAULT_LLM_MAX_TOKENS */
  defaultMaxTokens: number
}

/** 保存入参的条目 | id 为 null 表示新增（main 生成） */
export type LlmProviderEntryInput = Omit<LlmProviderEntry, 'id'> & { id: string | null }
