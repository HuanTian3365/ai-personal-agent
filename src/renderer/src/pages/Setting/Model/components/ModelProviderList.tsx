import { UI_ROLES } from '@renderer/constants/uiMark'

/**
 * 大语言模型区配置列表 | 本期没有任何配置（不接存储），只展示空状态
 * 有配置后的卡片列表 / 编辑 / 删除属于步骤 B，不在这里预留
 */
export default function ModelProviderList(): React.JSX.Element {
  return (
    <div
      className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
      data-role={UI_ROLES.settingsModelList}
    >
      还没有大语言模型配置
    </div>
  )
}
