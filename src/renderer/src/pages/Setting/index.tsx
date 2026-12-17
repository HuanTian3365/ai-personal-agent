import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

/** 设置页 tab 配置 | 以后加一页只在这里加一行 */
// 临时做法：这组 tab 现在直接写在前端页面里；以后设置项/模型类型变多、需要按配置或动态来源生成时再搬出去。
const SETTING_TABS = [
  { key: 'model', label: '模型', placeholder: '模型配置（待实现）' },
  { key: 'appearance', label: '外观', placeholder: '外观配置（待实现）' },
  { key: 'conversation', label: '对话', placeholder: '对话配置（待实现）' },
  { key: 'data', label: '数据', placeholder: '数据管理（待实现）' },
  { key: 'about', label: '关于', placeholder: '关于信息（待实现）' }
] as const

const DEFAULT_TAB_KEY = SETTING_TABS[0].key

export default function SettingIndex(): React.JSX.Element {
  return (
    <Tabs defaultValue={DEFAULT_TAB_KEY} className="h-full gap-0 overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <p className="px-2 text-base font-bold">设置</p>
        <TabsList variant="line" data-role={UI_ROLES.settingsTabList}>
          {SETTING_TABS.map((tab) => (
            <TabsTrigger
              key={tab.key}
              value={tab.key}
              data-action={UI_ACTIONS.settingsTabSelect.name}
              data-hy-tab={tab.key}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {SETTING_TABS.map((tab) => (
          <TabsContent key={tab.key} value={tab.key} data-role={UI_ROLES.settingsPanel}>
            {tab.placeholder}
          </TabsContent>
        ))}
      </div>
    </Tabs>
  )
}
