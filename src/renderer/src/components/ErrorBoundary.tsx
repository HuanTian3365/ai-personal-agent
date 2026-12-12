import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** 渲染错误边界 | 捕获子树渲染异常，显示兜底 UI 而不是白屏 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] 渲染异常：', error, info)
  }

  render(): ReactNode {
    const { error } = this.state
    if (error === null) return this.props.children
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-bold text-red-600">界面出错了</p>
        <p className="max-w-xl text-sm text-gray-400 break-all">{error.message}</p>
        <button
          type="button"
          className="px-4 py-2 text-sm rounded bg-[#aaaaaa33] hover:bg-[#aaaaaa55]"
          onClick={() => window.location.reload()}
        >
          刷新
        </button>
      </div>
    )
  }
}
