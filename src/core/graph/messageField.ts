/**
 * LangChain 消息的行级字段与业务自定义字段（类型增强）| 只有 core（node 侧）用得到 BaseMessage
 *
 * 从 `shared/types/hyExpand.ts` 挪来：`shared` 是 core/main/preload/renderer 三层共用的，
 * 不该为了挂这两个字段去依赖 `@langchain`。这两个字段只有 core 读写，声明放这里——
 * web 侧（tsconfig 不含 core）就不会被这条全局增强绑上 `@langchain`。
 *
 * 见 `docs/04-待办/16.发起-TODO-shared-types分组规则未成文.md` 第二项。
 */
import type { HYMessage } from '@shared/types/hyEntity'
import type { HYEMessageCustom } from '@shared/types/hyExpand'

declare module '@langchain/core/messages' {
  interface BaseMessage {
    HYMessage?: HYMessage
    HYEMessageCustom?: HYEMessageCustom
  }
}

export {}
