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
  composerSubmit: {
    name: 'composer-submit',
    modes: ['send', 'queue', 'stop']
  },
  /** 排队区折叠头 */
  queueToggle: {
    name: 'queue-toggle'
  },
  /** 侧栏打开会话 | 挂在会话行本身（整行可点） */
  conversationOpen: {
    name: 'conversation-open'
  },
  /** 新建草稿会话 | 侧栏头与分组行两处同语义 */
  conversationCreate: {
    name: 'conversation-create'
  },
  /** 会话行「更多」菜单 Trigger */
  conversationMenuOpen: {
    name: 'conversation-menu-open'
  },
  /** 会话行「重命名」菜单项 | 打开重命名弹窗 */
  conversationRename: {
    name: 'conversation-rename'
  },
  /** 重命名对话弹窗「确定」 */
  conversationRenameSubmit: {
    name: 'conversation-rename-submit'
  },
  /** 会话行「分叉」菜单项 */
  conversationFork: {
    name: 'conversation-fork'
  },
  /** 会话行「复制会话 ID」菜单项 */
  conversationCopyId: {
    name: 'conversation-copy-id'
  },
  /** 会话行归档按钮 | 正反状态走 data-hy-archived */
  conversationArchive: {
    name: 'conversation-archive'
  },
  /** 会话行置顶按钮 | 正反状态走 data-hy-pinned */
  conversationPin: {
    name: 'conversation-pin'
  },
  /** 分组标题行 | 展开 / 收起 */
  groupToggle: {
    name: 'group-toggle'
  },
  /** 分组「更多」菜单 Trigger */
  groupMenuOpen: {
    name: 'group-menu-open'
  },
  /** 分组「重命名」菜单项 | 打开重命名弹窗 */
  groupRename: {
    name: 'group-rename'
  },
  /** 重命名分组弹窗「确定」 */
  groupRenameSubmit: {
    name: 'group-rename-submit'
  },
  /** 分组「显示在文件夹」菜单项 */
  groupFolderReveal: {
    name: 'group-folder-reveal'
  },
  /** 分组「删除分组」菜单项 | 打开删除弹窗 */
  groupDelete: {
    name: 'group-delete'
  },
  /** 删除分组弹窗「删除」 */
  groupDeleteSubmit: {
    name: 'group-delete-submit'
  },
  /** 工作区头「新建分组」 */
  groupCreate: {
    name: 'group-create'
  },
  /** 新建分组弹窗「创建」 */
  groupCreateSubmit: {
    name: 'group-create-submit'
  },
  /** 新建分组弹窗「选择」目录 */
  groupFolderPick: {
    name: 'group-folder-pick'
  },
  /** 弹窗「取消」 | 四个弹窗同语义 */
  dialogCancel: {
    name: 'dialog-cancel'
  },
  /** 工作区「视图设置」下拉 Trigger */
  workspaceMenuOpen: {
    name: 'workspace-menu-open'
  },
  /** 工作区排序方式选项 | 值走 data-hy-sort-mode */
  workspaceSortSelect: {
    name: 'workspace-sort-select'
  },
  /** 工作区归档筛选选项 | 值走 data-hy-archive-filter */
  workspaceArchiveSelect: {
    name: 'workspace-archive-select'
  },
  /** 进设置页 | Logo 与侧栏底部「设置」同语义 */
  settingsOpen: {
    name: 'settings-open'
  },
  /** 设置页 tab | 值走 data-hy-tab */
  settingsTabSelect: {
    name: 'settings-tab-select'
  },
  /** 侧栏折叠把手 */
  sidebarToggle: {
    name: 'sidebar-toggle'
  },
  /** 侧栏宽度拖拽条 */
  sidebarResize: {
    name: 'sidebar-resize'
  },
  /** 聊天页 tab | 值走 data-tab */
  chatTabSelect: {
    name: 'chat-tab-select'
  },
  /** 模型选择下拉 Trigger */
  composerModelOpen: {
    name: 'composer-model-open'
  },
  /** 模型选项 | 值走 data-model */
  composerModelSelect: {
    name: 'composer-model-select'
  },
  /** 思考强度下拉 Trigger */
  composerReasoningOpen: {
    name: 'composer-reasoning-open'
  },
  /** 思考强度选项 | 值走 data-effort */
  composerReasoningSelect: {
    name: 'composer-reasoning-select'
  },
  /** 排队行「改文案」 */
  queueItemEdit: {
    name: 'queue-item-edit'
  },
  /** 排队行编辑态「保存」 */
  queueItemSave: {
    name: 'queue-item-save'
  },
  /** 排队行编辑态「取消」 */
  queueItemCancel: {
    name: 'queue-item-cancel'
  },
  /** 排队行「删除」 */
  queueItemRemove: {
    name: 'queue-item-remove'
  },
  /** 排队行「发送 / 插队」 | 空闲=发送新一轮，生成中=插队，靠 data-mode 区分 */
  queueItemInsert: {
    name: 'queue-item-insert',
    modes: ['insert', 'send']
  },
  /** 回到底部 */
  chatScrollBottom: {
    name: 'chat-scroll-bottom'
  },
  /** 复制消息正文 | 用户消息与本轮正文同语义 */
  messageCopy: {
    name: 'message-copy'
  },
  /** 折叠思考块 */
  messageReasoningToggle: {
    name: 'message-reasoning-toggle'
  },
  /** 折叠提示块 */
  messageTipsToggle: {
    name: 'message-tips-toggle'
  },
  /** 折叠工具块 */
  messageToolToggle: {
    name: 'message-tool-toggle'
  },
  /** 折叠未知块 */
  messageUnknownToggle: {
    name: 'message-unknown-toggle'
  },
  /** 用量浮层 Trigger */
  turnUsageOpen: {
    name: 'turn-usage-open'
  },
  /** 模型页「新增」 | 空状态与有配置时组内新增同语义 */
  settingsModelAdd: {
    name: 'settings-model-add'
  },
  /** 模型配置表单「保存」 */
  settingsModelSave: {
    name: 'settings-model-save'
  },
  /** 模型配置表单「获取模型」 | 按当前协议 / 地址 / 密钥拉模型列表 */
  settingsModelFetch: {
    name: 'settings-model-fetch'
  },
  /** 模型配置表单 API 密钥眼睛 | 正反状态走 data-hy-visible */
  settingsModelKeyToggle: {
    name: 'settings-model-key-toggle'
  },
  /** 模型配置表单「高级」折叠 Trigger */
  settingsModelAdvancedToggle: {
    name: 'settings-model-advanced-toggle'
  },
  /** 模型配置表单协议下拉 | 值走 select 的 value */
  settingsModelProtocolSelect: {
    name: 'settings-model-protocol-select'
  },
  /** 模型配置行「编辑」 | 打开编辑弹窗 */
  settingsModelEdit: {
    name: 'settings-model-edit'
  },
  /** 模型配置行「删除」 | 打开删除二次确认 */
  settingsModelDelete: {
    name: 'settings-model-delete'
  },
  /** 删除模型配置弹窗「删除」 | 确认删除 */
  settingsModelDeleteConfirm: {
    name: 'settings-model-delete-confirm'
  },
  /** 候选模型面板搜索框 | 按 id / 名称过滤 */
  settingsModelSearch: {
    name: 'settings-model-search'
  },
  /** 候选模型勾选框 | 勾选状态走 Checkbox 自己的 aria-checked，模型 id 走 data-hy-model-id */
  settingsModelSelect: {
    name: 'settings-model-select'
  },
  /** 已选模型行「展开配置 / 收起」 | 展开状态走 aria-expanded */
  settingsModelExpand: {
    name: 'settings-model-expand'
  },
  /** 已选模型行「复制模型 ID」 */
  settingsModelCopyId: {
    name: 'settings-model-copy-id'
  },
  /** 思考强度「添加档位」 */
  settingsModelReasoningAdd: {
    name: 'settings-model-reasoning-add'
  },
  /** 思考强度「删除档位」 | 行位置走 data-hy-index */
  settingsModelReasoningRemove: {
    name: 'settings-model-reasoning-remove'
  },
  /** 已选模型行「测试」 | 进行中与结果走行内状态，模型 id 走 data-hy-model-id */
  settingsModelTest: {
    name: 'settings-model-test'
  }
} as const

/** 结构 | 容器 / 区域，本身不可点（整行可点时另挂 data-action） */
export const UI_ROLES = {
  /** 侧栏一条会话 */
  conversationRow: 'conversation-row',
  /** 分组下的会话列表 */
  conversationList: 'conversation-list',
  /** 一个分组（标题行 + 展开内容） */
  groupRow: 'group-row',
  /** 工作区下的分组列表 */
  groupList: 'group-list',
  /** 侧栏内容区（所有工作区） */
  workspaceList: 'workspace-list',
  /** 一个工作区区块 */
  workspacePanel: 'workspace-panel',
  /** 排队区 */
  queueList: 'queue-list',
  /** 一条排队 */
  queueRow: 'queue-row',
  /** 轮列表滚动区 */
  turnList: 'turn-list',
  /** 一轮 */
  turnRow: 'turn-row',
  /** 轮内消息块列表 */
  messageList: 'message-list',
  /** 输入区（框 + 工具条） */
  composerPanel: 'composer-panel',
  /** 聊天页 tab 条 */
  chatTabList: 'chat-tab-list',
  /** 设置页 tab 条 */
  settingsTabList: 'settings-tab-list',
  /** 设置页 tab 内容区 */
  settingsPanel: 'settings-panel',
  /** 新会话 hero 区（logo + 标题；输入框在它下方） */
  chatHero: 'chat-hero',
  /** 弹窗面板 | 各弹窗共用，靠内部 submit action 区分 */
  dialogPanel: 'dialog-panel',
  /** 模型页主体（各类型分区的容器） */
  settingsModelPage: 'settings-model-page',
  /** 模型页里的一个类型分区 */
  settingsModelSection: 'settings-model-section',
  /** 大语言模型区的配置列表 / 空状态容器 */
  settingsModelList: 'settings-model-list',
  /** 大语言模型区的一条配置 */
  settingsModelRow: 'settings-model-row',
  /** 已选模型列表 */
  settingsModelSelectedList: 'settings-model-selected-list',
  /** 已选模型列表里的一条 */
  settingsModelSelectedRow: 'settings-model-selected-row',
  /** 获取模型结果：可搜索多选面板 */
  settingsModelPicker: 'settings-model-picker',
  /** 多选面板里的一条候选 */
  settingsModelPickerRow: 'settings-model-picker-row',
  /** 思考强度选项列表 */
  settingsModelReasoningList: 'settings-model-reasoning-list',
  /** 思考强度里的一行（显示名 + 发送值 + 删除） */
  settingsModelReasoningRow: 'settings-model-reasoning-row'
} as const

/** 所有已登记的动作名 */
export type UiActionName = (typeof UI_ACTIONS)[keyof typeof UI_ACTIONS]['name']

/** 所有已登记的结构名 */
export type UiRoleName = (typeof UI_ROLES)[keyof typeof UI_ROLES]
