import { UI_ROLES } from '@renderer/constants/uiMark'

interface Props {
  /** 首次读取中 */
  isLoading: boolean
  /** 读列表失败原因 | null = 没出错 */
  loadError: string | null
  /** 这个类型下一条配置都没有 */
  isEmpty: boolean
  /** 空列表时显示的话 */
  emptyText: string
  /** 有配置时的行列表 */
  children: React.ReactNode
}

/** 模型配置列表外框（各类型共用）| 读取中 / 读失败 / 空状态三种占位，有数据时渲染行 */
export default function ModelProviderListShell({
  isLoading,
  loadError,
  isEmpty,
  emptyText,
  children
}: Props): React.JSX.Element {
  const boxClass = 'rounded-lg border border-dashed px-4 py-6 text-center text-sm'

  if (loadError !== null) {
    return (
      <div
        className={`${boxClass} border-destructive/40 text-destructive`}
        data-role={UI_ROLES.settingsModelList}
      >
        {loadError}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div
        className={`${boxClass} border-border text-muted-foreground`}
        data-role={UI_ROLES.settingsModelList}
      >
        读取中…
      </div>
    )
  }

  if (isEmpty) {
    return (
      <div
        className={`${boxClass} border-border text-muted-foreground`}
        data-role={UI_ROLES.settingsModelList}
      >
        {emptyText}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2" data-role={UI_ROLES.settingsModelList}>
      {children}
    </div>
  )
}
