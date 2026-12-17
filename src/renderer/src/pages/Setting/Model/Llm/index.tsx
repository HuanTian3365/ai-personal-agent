/** 大语言模型区 | 分区头 + 配置列表 + 新增 / 编辑弹窗 + 删除二次确认 */
import { useState } from 'react'
import { UI_ROLES } from '@renderer/constants/uiMark'
import { LLM_KIND } from '@shared/types/config/provider'
import type { LlmProviderEntry } from '@shared/types/config/provider'
import ModelProviderDeleteDialog from '../components/ModelProviderDeleteDialog'
import ModelProviderListShell from '../components/ModelProviderListShell'
import ModelSectionHeader from '../components/ModelSectionHeader'
import { useLlmProviderConfig } from '../hooks/useLlmProviderConfig'
import LlmProviderDialog from './components/LlmProviderDialog'
import LlmProviderList from './components/LlmProviderList'

export default function LlmProviderSection(): React.JSX.Element {
  const { providers, isLoading, loadError, save, remove, fetchModels, testModel } =
    useLlmProviderConfig()
  /** 新增 / 编辑弹窗开关与编辑对象（null = 新增） */
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<LlmProviderEntry | null>(null)
  /** 每次打开递增，重挂载弹窗清掉上次的表单状态 */
  const [formKey, setFormKey] = useState(0)
  /** 删除确认弹窗开关与待删除对象 */
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<LlmProviderEntry | null>(null)
  const [deleteKey, setDeleteKey] = useState(0)

  function openCreate(): void {
    setEditingEntry(null)
    setFormKey((key) => key + 1)
    setIsFormOpen(true)
  }

  function openEdit(entry: LlmProviderEntry): void {
    setEditingEntry(entry)
    setFormKey((key) => key + 1)
    setIsFormOpen(true)
  }

  function openDelete(entry: LlmProviderEntry): void {
    setDeletingEntry(entry)
    setDeleteKey((key) => key + 1)
    setIsDeleteOpen(true)
  }

  async function handleConfirmDelete(): Promise<string | null> {
    if (deletingEntry === null) return null
    return remove(deletingEntry.id)
  }

  return (
    <section
      className="flex flex-col gap-3"
      data-role={UI_ROLES.settingsModelSection}
      data-hy-model-kind={LLM_KIND}
    >
      <ModelSectionHeader title="大语言模型" onAdd={openCreate} />
      <ModelProviderListShell
        isLoading={isLoading}
        loadError={loadError}
        isEmpty={providers.length === 0}
        emptyText="还没有大语言模型配置"
      >
        <LlmProviderList providers={providers} onEdit={openEdit} onDelete={openDelete} />
      </ModelProviderListShell>
      <LlmProviderDialog
        key={`form-${formKey}`}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        entry={editingEntry}
        onSubmit={save}
        onFetchModels={fetchModels}
        onTestModel={testModel}
      />
      <ModelProviderDeleteDialog
        key={`delete-${deleteKey}`}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        targetName={deletingEntry?.name ?? null}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}
