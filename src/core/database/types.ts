/**
 * core要存储层做什么
 *
 * 只有这一个store | 新能力往Store加方法 不新增xxxStore 不动注入点
 * 方法只登记core真正调用的 多了是抄表 | 实现由main在initCore时注入
 * 方法名与签名一律引用storageContract的xxxF | 数据库本身同步 返回不包Promise
 */

import type {
  ConversationReadTitleFun,
  ConversationUpdateTitleFun
} from '@shared/types/storageContract'

/** 改会话标题 | 标题生成后由core回写 */
export interface Store {
  conversationUpdateTitle: ConversationUpdateTitleFun
  /** 读会话标题 | 判「标题还是空的吗」 生成之前先问一次 */
  conversationReadTitle: ConversationReadTitleFun
}
