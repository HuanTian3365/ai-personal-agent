import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

/** 动画时长 | 用户交给 agent 定，见计划 11 讨论记录 §八 */
export const HERO_ANIM_MS = 280
/** 缓动 | 减速型，收尾轻 */
const HERO_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 空会话 hero ↔ 正常对话布局的过渡
 *
 * 只在同一个会话里「hero → 非 hero」（发出第一条）这一种转变上播动画：输入框用
 * FLIP 从 hero 处的位置位移到底部，header 高度从 0 展开。切到别的会话（草稿 →
 * 已有内容的会话，此时 isLoading 会先变 true）不播；反向（切到草稿）与首帧也不播。
 * 输入框保持挂载（不重挂载）——草稿文本 / 焦点不丢。
 */
export function useHeroTransition(
  isHero: boolean,
  isLoading: boolean,
  composerRef: RefObject<HTMLDivElement | null>,
  headerWrapRef: RefObject<HTMLDivElement | null>
): void {
  const prevHeroRef = useRef(isHero)
  const heroRectRef = useRef<DOMRect | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)

  // hero 时持续记输入框位置，离开 hero 时拿它当 FLIP 起点
  useLayoutEffect(() => {
    if (!isHero) return
    const el = composerRef.current
    if (el) heroRectRef.current = el.getBoundingClientRect()
  })

  useLayoutEffect(() => {
    cleanupRef.current?.()
    cleanupRef.current = null

    const wasHero = prevHeroRef.current
    prevHeroRef.current = isHero
    if (wasHero === isHero) return
    if (isHero) {
      // 进入 hero（切到草稿）：不播动画，位置留给下一次离开时当 FLIP 起点
      heroRectRef.current = null
      return
    }
    // 切到别的会话（草稿 → 已有内容的会话）：isLoading 会先变 true，不播
    if (isLoading) {
      heroRectRef.current = null
      return
    }

    // wasHero && !isHero：同一个会话里发出第一条，离开 hero
    const before = heroRectRef.current
    heroRectRef.current = null
    const composer = composerRef.current
    const wrap = headerWrapRef.current
    if (prefersReducedMotion()) return

    const timers: number[] = []
    // 输入框：FLIP——先反向位移到 hero 时站的位置，再过渡回 0
    if (composer && before) {
      const after = composer.getBoundingClientRect()
      const dy = before.top - after.top
      if (Math.abs(dy) > 1) {
        composer.style.transition = 'none'
        composer.style.transform = `translateY(${dy}px)`
        void composer.offsetHeight
        composer.style.transition = `transform ${HERO_ANIM_MS}ms ${HERO_EASE}`
        composer.style.transform = 'translateY(0)'
        timers.push(
          window.setTimeout(() => {
            composer.style.transition = ''
            composer.style.transform = ''
          }, HERO_ANIM_MS + 50)
        )
      }
    }
    // header：高度 0 → 实际高度，内容从上往下露出来
    if (wrap) {
      const target = wrap.scrollHeight
      if (target > 0) {
        wrap.style.height = '0px'
        void wrap.offsetHeight
        wrap.style.transition = `height ${HERO_ANIM_MS}ms ${HERO_EASE}`
        wrap.style.height = `${target}px`
        timers.push(
          window.setTimeout(() => {
            wrap.style.transition = ''
            wrap.style.height = ''
          }, HERO_ANIM_MS + 50)
        )
      }
    }
    cleanupRef.current = () => {
      for (const id of timers) window.clearTimeout(id)
      if (composer) {
        composer.style.transition = ''
        composer.style.transform = ''
      }
      if (wrap) {
        wrap.style.transition = ''
        wrap.style.height = ''
      }
    }
  }, [isHero, isLoading, composerRef, headerWrapRef])

  // 卸载时清掉计时器与内联样式
  useLayoutEffect(() => () => cleanupRef.current?.(), [])
}
