/**
 * 界面埋点常量 | 动作名与结构名的唯一登记处
 *
 * 规则见 docs/02-规范/07.界面埋点规范.md：
 * - 新增：§4.2 五问判定 → §3 起名 → 在这里登记 → 再埋点
 * - 改名 / 删除：走 §6.3（记 CHANGELOG、通知 MCP 侧），名字不回收
 * - 页面里引用这里的常量，不写裸字符串——拼错要能 typecheck 红
 */

/** 动作 | 点了 / 操作后会发生一件事的元素 */
export const UI_ACTIONS = {
  /** 输入区主按钮 | 发送 / 排队 / 停止 三态共用同一个 action，靠 data-mode 区分 */
  composerPrimary: {
    name: 'composer-primary',
    modes: ['send', 'queue', 'stop']
  },
  /** 排队区折叠头 */
  queueToggle: {
    name: 'queue-toggle'
  },
  /** 侧栏打开会话 | 挂在会话行本身（整行可点） */
  conversationOpen: {
    name: 'conversation-open'
  }
} as const

/** 结构 | 容器 / 区域，本身不可点（整行可点时另挂 data-action） */
export const UI_ROLES = {
  /** 侧栏一条会话 */
  conversationRow: 'conversation-row'
} as const

/** 所有已登记的动作名 */
export type UiActionName = (typeof UI_ACTIONS)[keyof typeof UI_ACTIONS]['name']

/** 所有已登记的结构名 */
export type UiRoleName = (typeof UI_ROLES)[keyof typeof UI_ROLES]
