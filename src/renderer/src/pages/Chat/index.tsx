import { useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { fallbackToRecentSession } from '@renderer/lib/statusFallback'
import { cn } from 'cn'
import ChatHeader from './components/ChatHeader'
import ChatHero from './components/ChatHero'
import TurnList from './components/TurnList'
import { useTurns } from './hooks/useTurns'
import { useHeroTransition } from './hooks/useHeroTransition'
import InputBox from './components/InputBox'
import InputQueue from './components/InputQueue'

/**
 * 对话页：读历史 + 发送 + 流式 + 排队。
 *
 * 新会话（草稿、还没发出第一条）是 hero 形态：header 隐藏、页面中部是 logo + 标题 +
 * 输入框；发送第一条（send 受理成功即触发）时输入框 FLIP 移到底部、header 从上方
 * 展开，进入正常对话布局。
 *
 * 设计见 docs/99-归档/计划/04.已完成-排队与插队/V1/01.开发.md
 */
export default function ChatIndex(): React.JSX.Element {
  const navigate = useNavigate()
  const { conversationId } = useParams<{ conversationId: string }>()
  /**
   * 草稿的归属分组 | 真会话没有这个 query 所以是 null
   *
   * 放 query 而不是路由 state：刷新后草稿页还在时，归属分组也还能恢复。
   */
  const [searchParams] = useSearchParams()
  const draftGroupKey = searchParams.get('groupKey')
  const {
    turns,
    conversation,
    isLoading,
    error,
    send,
    abort,
    isReplying,
    queue,
    insert,
    sendQueueItem,
    editQueue,
    removeQueue
  } = useTurns(conversationId ?? null, draftGroupKey)

  /**
   * 空会话 hero | 草稿还没落库（conversation === null）且没有消息
   *
   * 读取出错时不算 hero（维持在旧视图），真会话 0 轮也不算（conversation 非 null）。
   */
  const isHero = !isLoading && conversation === null && turns.length === 0 && error === null

  const headerWrapRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)
  useHeroTransition(isHero, isLoading, composerRef, headerWrapRef)

  // 无轮错误（读历史/会话失败）用轻提示：带「确定」按钮、不自动消失；「会话不存在」由会话记录回退接管
  useEffect(() => {
    if (error === null) return
    if (error === '会话不存在') {
      void fallbackToRecentSession(navigate)
      return
    }
    const id = toast.error(error, {
      duration: Infinity,
      action: { label: '确定', onClick: () => toast.dismiss(id) }
    })
  }, [error, navigate])

  return (
    <div className="w-full h-screen flex flex-col overflow-hidden">
      {/* 聊天头部 | hero 时折叠，离开 hero 时从上往下展开 */}
      <div
        ref={headerWrapRef}
        className={cn('overflow-hidden', isHero && 'h-0')}
        aria-hidden={isHero ? true : undefined}
        inert={isHero}
      >
        <div className="border-b border-border px-5 pt-5">
          <ChatHeader title={conversation?.title ?? '新的对话'} />
        </div>
      </div>
      {/* 消息列表 */}
      <div className="flex-1 h-full overflow-hidden">
        <TurnList
          turns={turns}
          follow={isReplying}
          conversationId={conversationId ?? null}
          ready={!isLoading}
          hero={isHero}
        >
          {isHero && <ChatHero />}
          <div ref={composerRef}>
            {/* 排队框 */}
            <InputQueue
              queue={queue}
              isReplying={isReplying}
              onInsert={(itemId) => void insert(itemId)}
              onSend={(itemId) => void sendQueueItem(itemId)}
              onEdit={(itemId, text) => void editQueue(itemId, text)}
              onRemove={(itemId) => void removeQueue(itemId)}
            />
            {/* 输入框 | 生成中再发一条默认进排队 | 已归档的会话不给发 */}
            <InputBox
              isSending={isReplying}
              disabled={conversation?.archivedFlag === true}
              onSend={send}
              onQueue={(text) => void send({ content: text }, 'next-turn')}
              onAbort={abort}
            />
          </div>
        </TurnList>
      </div>
    </div>
  )
}
