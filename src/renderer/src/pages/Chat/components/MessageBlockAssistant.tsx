import type { TMAssistant } from '@shared/types/message'
import MessageBlockReasoning from './MessageBlockReasoning'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface Props {
  context: TMAssistant
}

export default function MessageBlockAssistant({ context }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2" data-hy-message-id={context.id}>
      {/* 思考内容 */}
      {context.reasoning && <MessageBlockReasoning context={context.reasoning} />}
      {/* 正文 */}
      <div
        className={[
          'text-sm leading-relaxed wrap-break-word',
          // 段落：首尾不留外边距，避免气泡上下多出空隙
          '[&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
          // 标题
          '[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-lg [&_h1]:font-semibold',
          '[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold',
          '[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-sm [&_h3]:font-semibold',
          // 列表
          '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5',
          '[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5',
          '[&_li]:my-0.5',
          // 行内代码
          '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.85em]',
          // 代码块：整块背景，去掉行内代码的样式 | 超长行换行不横向滚动
          '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3',
          '[&_pre]:whitespace-pre-wrap [&_pre]:wrap-break-word',
          '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-xs',
          // 引用
          '[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground',
          // 表格（GFM）
          '[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs',
          '[&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_th]:text-left',
          '[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1',
          // 分割线与链接
          '[&_hr]:my-4 [&_hr]:border-border',
          '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2'
        ].join(' ')}
      >
        <Markdown remarkPlugins={[remarkGfm]}>{context.content}</Markdown>
      </div>
    </div>
  )
}
