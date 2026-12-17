import iconUrl from '@renderer/assets/icon.png'
import { UI_ROLES } from '@renderer/constants/uiMark'

/**
 * 新会话 hero：logo + 标题（占位）
 *
 * 以后这块可能会换成可自定义的内容（Rive 2D / 视频 / 图片等）；先都收在这一个
 * 组件里，换的时候只动这里。
 */
export default function ChatHero(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-4 pb-2" data-role={UI_ROLES.chatHero}>
      <img className="size-16 rounded-2xl object-cover" src={iconUrl} alt="" aria-hidden="true" />
      <p className="text-2xl font-medium tracking-tight">今天想做点什么？</p>
    </div>
  )
}
