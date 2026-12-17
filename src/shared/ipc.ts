/**
 * IPC 通道名 | main和renderer约定用哪些字符串
 *
 * 按域分块: agent 对话执行 | workspace/group/conversation 侧栏三层 | message 对话正文 | expand 杂项
 */
export const IPC = {
  /** 测试用 */
  ping: 'ping',
  /** 对话执行 */
  agent: {
    /** 受理即返回 不等整轮跑完 进度靠事件推 */
    send: 'agent:send',
    /** 中断正在生成的一轮 */
    abort: 'agent:abort',
    /** main -> renderer */
    event: 'agent:event',
    /** 取进行中那一轮的快照 */
    snapshot: 'agent:snapshot',
    /** 把排队里的一条立刻推进当前轮 */
    insert: 'agent:insert',
    /** 取该对话的排队内容 */
    queue: 'agent:queue',
    /** 改排队里的一条 | 改文案或删除 */
    queueUpdate: 'agent:queue:update'
  },
  /** 侧栏第一层 */
  workspace: {
    list: 'workspace:list',
    /** 改视图偏好（排序方式 / 归档筛选） */
    updateView: 'workspace:updateView'
  },
  /** 侧栏第二层 */
  group: {
    list: 'group:list',
    create: 'group:create',
    expand: 'group:expand',
    delete: 'group:delete',
    rename: 'group:rename',
    folder: 'group:folder',
    /** 按给定顺序整段重写该工作区的分组顺序 */
    reorder: 'group:reorder'
  },
  /** 侧栏第三层 */
  conversation: {
    list: 'conversation:list',
    info: 'conversation:info',
    /** 改标题 | 成功后推 title 事件，侧栏与对话页同一处更新 */
    updateTitle: 'conversation:updateTitle',
    /** 置顶 / 取消置顶 */
    pin: 'conversation:pin',
    /** 按给定顺序整段重写该分组内对话的顺序 */
    reorder: 'conversation:reorder',
    /** 归档 | 先写列再掐断，见 handler 里的顺序说明 */
    archive: 'conversation:archive',
    /** 分叉 | 整条会话复制成一条新会话 */
    fork: 'conversation:fork'
  },
  /** 对话正文 */
  message: {
    /** 值挂在conversation下 因为消息属于对话 */
    list: 'conversation:message:list'
  },
  /** 杂项 | 不属于对话本身的能力 */
  expand: {
    /** 选一个目录 */
    pickDirectory: 'expand:pickDirectory',
    /** 校验路径是否存在 返回boolean */
    validPath: 'expand:validPath'
  },
  /** 生命周期状态 | 窗口/最近会话/聚焦分组 由 main 独占写 status.json */
  status: {
    /** 读整份状态（启动恢复用） */
    read: 'status:read',
    /** 打开会话 | 记入最近 10 条 */
    sessionOpen: 'status:sessionOpen',
    /** 归档/失效 | 从最近 10 条移除 */
    sessionArchive: 'status:sessionArchive',
    /** 更新聊天滚动位置 | scroll=null 表示跟随底部 */
    scrollUpdate: 'status:scrollUpdate',
    /** 聚焦分组 | 记入最近 5 个 */
    focusGroup: 'status:focusGroup',
    /** 侧边栏展开状态/宽度 */
    sidebarUpdate: 'status:sidebarUpdate'
  },
  /** 模型配置 | 读写 provider.json（本期不接 core） */
  provider: {
    /** 读全部配置（含明文 apiKey，供编辑回填） */
    list: 'provider:list',
    /** 保存一条 | 按 id 替换或新增（id 为空 = 新增，main 生成） */
    save: 'provider:save',
    /** 按 id 删除一条 */
    delete: 'provider:delete',
    /** 按协议拉模型列表（不落盘） */
    fetchModels: 'provider:fetchModels',
    /** 按协议发一条极短请求测试模型（不落盘） */
    testModel: 'provider:testModel'
  }
} as const
