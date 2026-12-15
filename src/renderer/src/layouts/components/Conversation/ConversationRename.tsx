import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { FieldSet, FieldGroup, Field, FieldLabel, FieldError } from '@renderer/components/ui/field'
import type { ConversationUpdateTitleFun, ToAsync } from '@shared/types/ipcContract'
import { useState } from 'react'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

/** 重命名对话：名称必填 失败原因回显在输入框下 */
interface Props {
  open: boolean
  conversationId: string
  /** 当前标题 | 空串由调用方先兜底 */
  title: string
  onOpenChange: (open: boolean) => void
  onSubmit: ToAsync<ConversationUpdateTitleFun>
}

export default function ConversationRename({
  open,
  conversationId,
  title,
  onOpenChange,
  onSubmit
}: Props): React.JSX.Element {
  // draft=null 表示没编辑过 显示props里的标题 | 关闭时置null 下次打开自动回填最新标题 不用effect同步
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  /** 显示名称 */
  const name = draft ?? title
  /** 能否提交 */
  const canSubmit = name.trim() !== ''

  /** 弹窗开关切换状态 | 关闭时清掉草稿与残留错误 */
  const handleOpenChange = (next: boolean): void => {
    setError('')
    if (!next) {
      setDraft(null)
    }
    onOpenChange(next)
  }

  /** 提交 */
  const handleSubmit = async (): Promise<void> => {
    if (!canSubmit || submitting) return
    setSubmitting(true)
    const res = await onSubmit({ id: conversationId, title: name.trim() })
    setSubmitting(false)
    if (res.success) {
      handleOpenChange(false)
      return
    }
    setError(res.error ?? '重命名失败')
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-role={UI_ROLES.dialogPanel}>
        <DialogHeader>
          <DialogTitle>重命名对话</DialogTitle>
        </DialogHeader>
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="conversation-title">对话名称</FieldLabel>
              <div className="flex flex-row gap-2">
                <Input
                  id="conversation-title"
                  value={name}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    // 输入法组合中的回车是在选词 不能当提交
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                    e.preventDefault()
                    void handleSubmit()
                  }}
                />
              </div>
              {error && <FieldError>{error}</FieldError>}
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
            disabled={!canSubmit || submitting}
            data-action={UI_ACTIONS.conversationRenameSubmit.name}
            onClick={() => void handleSubmit()}
          >
            确定
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
