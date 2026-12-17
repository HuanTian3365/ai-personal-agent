/** 模型页 | 按模型类型分区：大语言模型区实现，视觉 / 音频区占位 */
import { useState } from 'react'
import { UI_ROLES } from '@renderer/constants/uiMark'
import { PROVIDER_KINDS } from '@shared/types/config/provider'
import type { ProviderEntry, ProviderKind } from '@shared/types/config/provider'
import { useProviderConfig } from './hooks/useProviderConfig'
import type { ProviderDraft } from './hooks/useProviderConfig'
import ModelProviderDeleteDialog from './components/ModelProviderDeleteDialog'
import ModelProviderDialog from './components/ModelProviderDialog'
import ModelProviderList from './components/ModelProviderList'
import ModelSectionHeader from './components/ModelSectionHeader'

/** 每种模型类型的区块文案与是否支持配置 | Record 保证每个类型都有 */
const MODEL_SECTION_META: Record<ProviderKind, { title: string; isSupported: boolean }> = {
  llm: { title: '大语言模型', isSupported: true },
  vision: { title: '视觉模型', isSupported: false },
  audio: { title: '音频模型', isSupported: false }
}

/** 模型类型分区 | 按 PROVIDER_KINDS 生成，不手写 kind 值 */
const MODEL_SECTIONS = PROVIDER_KINDS.map((kind) => ({ kind, ...MODEL_SECTION_META[kind] }))

export default function ModelIndex(): React.JSX.Element {
  const { providers, isLoading, loadError, save, remove, fetchModels, testModel } =
    useProviderConfig()
  /** 新增 / 编辑弹窗开关与编辑对象（null = 新增） */
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<ProviderEntry | null>(null)
  /** 每次打开递增，重挂载弹窗清掉上次的表单状态 */
  const [formKey, setFormKey] = useState(0)
  /** 删除确认弹窗开关与待删除对象 */
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<ProviderEntry | null>(null)
  const [deleteKey, setDeleteKey] = useState(0)

  function openCreate(): void {
    setEditingEntry(null)
    setFormKey((key) => key + 1)
    setIsFormOpen(true)
  }

  function openEdit(entry: ProviderEntry): void {
    setEditingEntry(entry)
    setFormKey((key) => key + 1)
    setIsFormOpen(true)
  }

  function openDelete(entry: ProviderEntry): void {
    setDeletingEntry(entry)
    setDeleteKey((key) => key + 1)
    setIsDeleteOpen(true)
  }

  async function handleSubmit(draft: ProviderDraft): Promise<string | null> {
    return save('llm', draft)
  }

  async function handleConfirmDelete(): Promise<string | null> {
    if (deletingEntry === null) return null
    return remove(deletingEntry.id)
  }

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
            onAdd={openCreate}
          />
          {section.isSupported ? (
            <ModelProviderList
              providers={providers}
              isLoading={isLoading}
              loadError={loadError}
              onEdit={openEdit}
              onDelete={openDelete}
            />
          ) : (
            <p className="rounded-lg border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
              {section.title}暂未支持
            </p>
          )}
        </section>
      ))}
      <ModelProviderDialog
        key={`form-${formKey}`}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        entry={editingEntry}
        onSubmit={handleSubmit}
        onFetchModels={fetchModels}
        onTestModel={testModel}
      />
      <ModelProviderDeleteDialog
        key={`delete-${deleteKey}`}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        entry={deletingEntry}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
