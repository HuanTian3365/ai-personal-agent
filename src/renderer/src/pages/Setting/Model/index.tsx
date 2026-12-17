/** 模型页 | 按模型类型分区：大语言模型区已实现，视觉 / 音频只在界面上占位（不落盘） */
import { UI_ROLES } from '@renderer/constants/uiMark'
import ModelSectionHeader from './components/ModelSectionHeader'
import LlmProviderSection from './Llm'

/** 还没实现的模型类型 | 只有界面占位，provider.json 里没有它们 */
const UNSUPPORTED_SECTIONS = [
  { kind: 'vision', title: '视觉模型' },
  { kind: 'audio', title: '音频模型' }
] as const

export default function ModelIndex(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-6" data-role={UI_ROLES.settingsModelPage}>
      <LlmProviderSection />
      {UNSUPPORTED_SECTIONS.map((section) => (
        <section
          key={section.kind}
          className="flex flex-col gap-3"
          data-role={UI_ROLES.settingsModelSection}
          data-hy-model-kind={section.kind}
        >
          <ModelSectionHeader title={section.title} />
          <p className="rounded-lg border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
            {section.title}暂未支持
          </p>
        </section>
      ))}
    </div>
  )
}
