/** 模型页 | 按模型类型分区：大语言模型区实现，视觉 / 音频区占位 */
import { useState } from 'react'
import { UI_ROLES } from '@renderer/constants/uiMark'
import ModelProviderDialog from './components/ModelProviderDialog'
import ModelProviderList from './components/ModelProviderList'
import ModelSectionHeader from './components/ModelSectionHeader'

/** 模型类型分区 | 以后加一个类型 = 这里加一项 */
const MODEL_SECTIONS = [
  { kind: 'llm', title: '大语言模型', isSupported: true },
  { kind: 'vision', title: '视觉模型', isSupported: false },
  { kind: 'audio', title: '音频模型', isSupported: false }
] as const

export default function ModelIndex(): React.JSX.Element {
  /** 新增配置弹窗开关 | 本期只有大语言模型区能打开 */
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  return (
    <div className="flex flex-col gap-6" data-role={UI_ROLES.settingsModelPage}>
      {MODEL_SECTIONS.map((section) => (
        <section
          key={section.kind}
          className="flex flex-col gap-3"
          data-role={UI_ROLES.settingsModelSection}
          data-hy-model-kind={section.kind}
        >
          <ModelSectionHeader
            title={section.title}
            isAddDisabled={!section.isSupported}
            onAdd={() => setIsDialogOpen(true)}
          />
          {section.isSupported ? (
            <ModelProviderList />
          ) : (
            <p className="rounded-lg border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
              {section.title}暂未支持
            </p>
          )}
        </section>
      ))}
      <ModelProviderDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
    </div>
  )
}
