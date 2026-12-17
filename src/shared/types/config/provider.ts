/**
 * `provider.json` 的形状与默认值常量
 *
 * 放：模型 provider 配置持久化的形状（provider 条目、模型、协议枚举、默认值常量）
 * 不放：解析 / 序列化 / 读写（在 `main/config/file/provider.ts`）、IPC 一次请求/响应（在 `ipcContract.ts`）
 */

/** provider 级默认上下文窗口（1M） */
export const DEFAULT_CONTEXT_WINDOW = 1048576
/** provider 级默认最大输出（128K） */
export const DEFAULT_MAX_TOKENS = 131072

/** 模型类型枚举（真源）| 与 provider.json 顶层三个数组一一对应 */
export const PROVIDER_KINDS = ['llm', 'vision', 'audio'] as const

/** 模型类型 */
export type ProviderKind = (typeof PROVIDER_KINDS)[number]

/** 协议枚举（真源）| 界面显示中文友好名（见 Model/protocols.ts） */
export const PROVIDER_PROTOCOLS = [
  'openai-completions',
  'openai-responses',
  'anthropic-messages'
] as const

/** 协议内部值 */
export type ProviderProtocol = (typeof PROVIDER_PROTOCOLS)[number]

/** 一个思考强度档位 | label 界面显示名，value 真发给协议的值（null = 不传，服务端默认） */
export interface ProviderReasoningEffort {
  label: string
  value: string | null
}

/** 新建模型默认带的思考强度预设（代码常量，不落盘） */
export const DEFAULT_REASONING_EFFORTS: readonly ProviderReasoningEffort[] = [
  { label: '默认', value: null },
  { label: 'Low', value: 'low' },
  { label: 'High', value: 'high' },
  { label: 'Max', value: 'max' }
]

export interface ProviderModel {
  /** 模型名，发请求用；「复制模型 ID」复制它 */
  id: string
  /** 拉取到的展示名，没有就用 id */
  name: string
  /** 可空，本地显示名；显示优先级 alias > name > id */
  alias?: string
  /** 可空；解析：模型 ?? provider ?? DEFAULT_CONTEXT_WINDOW */
  contextWindow?: number
  /** 可空；解析：模型 ?? provider ?? DEFAULT_MAX_TOKENS */
  maxTokens?: number
  /** 可空；这个模型的思考强度选项列表；空 / 缺省 = 不支持思考强度 */
  reasoningEfforts?: ProviderReasoningEffort[]
}

export interface ProviderEntry {
  /** `prv-<分类>-<随机串>`，整份文件内唯一 */
  id: string
  /** 必填，用户备注 */
  name: string
  protocol: ProviderProtocol
  /** 必填，原样存；`/models` 等路径由协议自己拼 */
  baseUrl: string
  /** 可空（本地模型没有 key，空则不带鉴权头）；明文存 */
  apiKey: string
  /** 只存勾选的模型；允许为空 */
  models: ProviderModel[]
  /** provider 级默认值，缺省用 DEFAULT_CONTEXT_WINDOW */
  defaultContextWindow: number
  /** provider 级默认值，缺省用 DEFAULT_MAX_TOKENS */
  defaultMaxTokens: number
}

export interface ProviderState {
  version: 1
  llm: ProviderEntry[]
  vision: ProviderEntry[]
  audio: ProviderEntry[]
}

/** 保存入参的条目 | id 为 null 表示新增（main 生成） */
export type ProviderEntryInput = Omit<ProviderEntry, 'id'> & { id: string | null }
