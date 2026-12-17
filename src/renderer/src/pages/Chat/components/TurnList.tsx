import type { TurnMessage } from '@shared/types/message'
import TurnItem from './TurnItem'
import { useTurnScroll } from '../hooks/useTurnScroll'
import { ArrowDownIcon } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'
import { cn } from 'cn'

interface Props {
  turns: TurnMessage[]
  /** 流式进行中 | true时内容变高跟随底部 */
  follow?: boolean
  /** 当前会话 id | 聊天滚动位置按会话记录 */
  conversationId?: string | null
  /** 历史是否加载完成 | 滚动位置恢复要等它 */
  ready?: boolean
  /** 空会话 hero：内容居中、输入区不贴底（header 由 Chat 页折叠） */
  hero?: boolean
  children?: React.ReactNode
}

/** 历史轮列表：一轮一块，轮与轮之间留出间隔 */
export default function TurnList({
  turns,
  follow = false,
  conversationId = null,
  ready = true,
  hero = false,
  children
}: Props): React.JSX.Element {
  const { viewportRef, contentRef, showButton, handleScroll, scrollToBottom } = useTurnScroll({
    follow,
    conversationId,
    ready
  })

  return (
    <div
      ref={viewportRef}
      onScroll={handleScroll}
      className="scrollbar-subtle h-full overflow-y-auto overscroll-contain pt-4"
      data-role={UI_ROLES.turnList}
    >
      <div
        ref={contentRef}
        className={cn('flex min-h-full flex-col gap-3 px-10', hero && 'justify-center')}
      >
        {turns.map((turn, index) => (
          <div
            key={turn.id}
            className="min-w-0 shrink-0"
            data-role={UI_ROLES.turnRow}
            data-hy-turn-id={turn.id}
          >
            <TurnItem turn={turn} isLast={index === turns.length - 1} />
          </div>
        ))}
        <div
          className={cn(
            hero
              ? '-mx-10 px-10 pb-16'
              : 'sticky bottom-0 z-10 -mx-10 mt-auto bg-background px-10 pb-5'
          )}
        >
          {!hero && <ScrollToBottomButton visible={showButton} onClick={() => scrollToBottom()} />}
          {children}
        </div>
      </div>
    </div>
  )
}

/** 回到底部按钮 | 浮在输入框上方 | 离底超过阈值才出现 */
function ScrollToBottomButton({
  visible,
  onClick
}: {
  /** 是否显示 */
  visible: boolean
  /** 点击回到底部 */
  onClick: () => void
}): React.JSX.Element {
  return (
    <Button
      variant="secondary"
      size="icon-sm"
      aria-label="回到底部"
      data-action={UI_ACTIONS.chatScrollBottom.name}
      tabIndex={visible ? 0 : -1}
      onClick={onClick}
      className={[
        'absolute left-1/2 bottom-[calc(100%+0.75rem)] -translate-x-1/2 border-border bg-background text-foreground hover:bg-muted',
        'transition-[translate,scale,opacity] duration-200',
        visible
          ? 'translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none translate-y-2 scale-95 opacity-0'
      ].join(' ')}
    >
      <ArrowDownIcon />
    </Button>
  )
}
