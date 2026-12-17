import { NavLink, Outlet, useLocation } from 'react-router'
import { Tabs, TabsList, TabsTrigger } from '@renderer/components/ui/tabs'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

/** 设置页 tab 配置 | 以后加一个 tab = 这里加一行 + routers.tsx 加一条子路由 */
const SETTING_TABS = [
  { key: 'model', label: '模型', to: '/setting/model' },
  { key: 'appearance', label: '外观', to: '/setting/appearance' },
  { key: 'conversation', label: '对话', to: '/setting/conversation' },
  { key: 'data', label: '数据', to: '/setting/data' },
  { key: 'about', label: '关于', to: '/setting/about' }
] as const

/** 从当前路由取 tab key | /setting 与 /setting/model 都算模型页 */
function resolveTabKey(pathname: string): string {
  const segment = pathname.replace(/^\/setting\/?/, '').split('/')[0]
  return SETTING_TABS.some((tab) => tab.key === segment) ? segment : 'model'
}

/** 设置布局页 | 顶部标题 + tabs + 子页面内容 */
export default function SettingLayout(): React.JSX.Element {
  const { pathname } = useLocation()
  const activeTab = resolveTabKey(pathname)

  return (
    <Tabs value={activeTab} className="h-full gap-0 overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <p className="px-2 text-base font-bold">设置</p>
        <TabsList variant="line" data-role={UI_ROLES.settingsTabList}>
          {SETTING_TABS.map((tab) => (
            <TabsTrigger
              key={tab.key}
              value={tab.key}
              nativeButton={false}
              data-action={UI_ACTIONS.settingsTabSelect.name}
              data-hy-tab={tab.key}
              render={<NavLink to={tab.to} />}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div
        className="scrollbar-subtle flex-1 overflow-y-auto px-5 py-4"
        data-role={UI_ROLES.settingsPanel}
      >
        <Outlet />
      </div>
    </Tabs>
  )
}
