import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import { errorMessage } from '@renderer/utils/error'

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 待删除条目的显示名 | null = 没选中（各类型都只用到名字） */
  targetName: string | null
  /** 确认删除 | 成功返回 null，失败返回给用户看的错误文案 */
  onConfirm: () => Promise<string | null>
}

/** 删除模型配置的二次确认弹窗（各类型共用）| 只按名字确认，不认识具体条目形状 */
export default function ModelProviderDeleteDialog({
  open,
  onOpenChange,
  targetName,
  onConfirm
}: Props): React.JSX.Element {
  /** 删除中 | 防重复提交 */
  const [isDeleting, setIsDeleting] = useState(false)
  /** 删除失败的原因 | null = 没出错 */
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm(): Promise<void> {
    if (isDeleting) return
    setIsDeleting(true)
    setError(null)
    try {
      const message = await onConfirm()
      if (message !== null) {
        setError(message)
        return
      }
      onOpenChange(false)
    } catch (error) {
      // IPC reject：复位删除中，把原因显示在弹窗里
      setError(`删除调用失败：${errorMessage(error)}`)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-role={UI_ROLES.dialogPanel}>
        <AlertDialogHeader>
          <AlertDialogTitle>删除模型配置</AlertDialogTitle>
          <AlertDialogDescription>
            确定删除「{targetName ?? ''}」吗？删除后不可恢复。
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel data-action={UI_ACTIONS.dialogCancel.name}>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isDeleting}
            data-action={UI_ACTIONS.settingsModelDeleteConfirm.name}
            onClick={() => void handleConfirm()}
          >
            {isDeleting ? '删除中…' : '删除'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
