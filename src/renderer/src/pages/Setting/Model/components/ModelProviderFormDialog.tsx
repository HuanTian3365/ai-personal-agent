import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { FieldError, FieldGroup, FieldSet } from '@renderer/components/ui/field'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

interface Props {
  /** 弹窗开关 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 弹窗标题 | 各类型自己写措辞（如「编辑大语言模型配置」） */
  title: string
  /** 标题下一句说明 */
  description: string
  /** 保存失败原因 | null = 没出错 */
  error: string | null
  /** 保存中 | 防重复提交 */
  isSaving: boolean
  /** 点「保存」| 表单自己先校验再提交 */
  onSave: () => void
  /** 该类型的表单字段 */
  children: React.ReactNode
}

/**
 * 新增 / 编辑模型配置的弹窗外壳（各类型共用）
 *
 * 只负责弹窗、标题、字段区布局、错误位和底部按钮；字段与校验由各类型的表单自己提供。
 */
export default function ModelProviderFormDialog({
  open,
  onOpenChange,
  title,
  description,
  error,
  isSaving,
  onSave,
  children
}: Props): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="scrollbar-subtle max-h-[85vh] overflow-y-auto sm:max-w-lg"
        data-role={UI_ROLES.dialogPanel}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <FieldSet>
          <FieldGroup>{children}</FieldGroup>
        </FieldSet>

        <FieldError>{error}</FieldError>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            data-action={UI_ACTIONS.dialogCancel.name}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            data-action={UI_ACTIONS.settingsModelSave.name}
            onClick={onSave}
          >
            {isSaving ? '保存中…' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
