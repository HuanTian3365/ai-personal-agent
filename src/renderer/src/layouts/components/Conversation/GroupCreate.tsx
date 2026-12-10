import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { expandApi } from '@renderer/lib/ipc'
import { FieldSet, FieldGroup, Field, FieldLabel } from '@renderer/components/ui/field'
import type { GroupCreateFun } from '@shared/types/ipcContract'
import type { ToAsync } from '@shared/types/ipcContract'
import { toast } from 'sonner'
import { useState } from 'react'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

/** 新建分组：文件夹可选、名称必填 */
interface Props {
  open: boolean
  /** 所属工作区名，只用于标题文案 */
  workspaceTitle: string
  onOpenChange: (open: boolean) => void
  /** 建成功弹窗自行关闭；失败的原话直接 toast，不再往下拆字段 */
  onSubmit: ToAsync<GroupCreateFun>
}

export default function CreateGroupDialog({
  open,
  workspaceTitle,
  onOpenChange,
  onSubmit
}: Props): React.JSX.Element {
  const [path, setPath] = useState('')
  const [title, setTitle] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // 能否提交
  const canSubmit = title.trim() !== ''

  /** 弹窗切切换状态 */
  const handleOpenChange = (next: boolean): void => {
    if (!next) {
      setPath('')
      setTitle('')
      setSubmitting(false)
    }
    onOpenChange(next)
  }

  /** 选择文件夹 */
  const handlePick = async (): Promise<void> => {
    const picked = await expandApi.pickDirectory()
    // 取消与出错都停在这 | 出错没什么可提示的 用户再点一次就行
    if (!picked.success || picked.data === null) return
    // 当前标题为空或者为上一次选择的文件夹时,使用文件夹名称
    if ((title === '' || title === path.split(/[\\/]/).pop()) ?? '') {
      setTitle(picked.data.split(/[\\/]/).pop() ?? '')
    }
    setPath(picked.data)
  }

  /** 提交 */
  const handleSubmit = async (): Promise<void> => {
    if (!canSubmit) return
    setSubmitting(true)
    const res = await onSubmit({ path: path.trim() || null, title: title })
    setSubmitting(false)
    if (!res.success) {
      toast.error(res.error)
      return
    }
    handleOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-role={UI_ROLES.dialogPanel}>
        <DialogHeader>
          <DialogTitle>{`在"${workspaceTitle}"下新建分组`}</DialogTitle>
        </DialogHeader>
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="path">分组路径</FieldLabel>
              <div className="flex flex-row gap-2">
                <Input id="path" value={path} onChange={(e) => setPath(e.target.value)} />
                <Button data-action={UI_ACTIONS.groupFolderPick.name} onClick={handlePick}>
                  选择
                </Button>
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor="title">分组名称</FieldLabel>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </FieldGroup>
        </FieldSet>
        <DialogFooter>
          <Button
            variant="ghost"
            data-action={UI_ACTIONS.dialogCancel.name}
            onClick={() => handleOpenChange(false)}
          >
            取消
          </Button>
          <Button
            disabled={!canSubmit}
            data-action={UI_ACTIONS.groupCreateSubmit.name}
            onClick={() => void handleSubmit()}
          >
            {submitting ? '创建中…' : '创建'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
