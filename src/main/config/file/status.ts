/**
 * 生命周期状态文件：`~/.huanyu[-dev]/status.json`
 *
 * 只放重启恢复用的界面状态：窗口位置、最近 10 个会话（含聊天滚动锚点）、最近 5 个聚焦分组。
 * main 独占写：窗口事件直接改内存状态，防抖后整份原子写；renderer 以后通过 IPC 提交语义动作。
 *
 * 读时宽松：文件不存在 / JSON 坏 / 版本不认识 → 空状态并警告；单个字段非法丢该字段用默认。
 * 写时整份覆盖：临时文件 + rename，同值跳过。
 */
import { mkdir, lstat, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type {
  StatusRecentSession,
  StatusScroll,
  StatusSidebarState,
  StatusState,
  StatusWindowBounds,
  StatusWindowState
} from '@shared/types/config/status'
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN
} from '@shared/types/config/status'
import { paths } from '../paths'

export const STATUS_VERSION = 1
export const STATUS_PATH = join(paths.home, 'status.json')
const MAX_STATUS_BYTES = 64 * 1024
const MAX_RECENT_SESSIONS = 10
const MAX_FOCUSED_GROUPS = 5
const SAVE_DELAY_MS = 300
const WINDOWS_TRANSIENT_RENAME_ERRORS = new Set(['EACCES', 'EBUSY', 'EPERM'])
const WINDOWS_RENAME_RETRY_DELAYS_MS = [20, 40, 80]

export function emptyStatus(): StatusState {
  return {
    version: STATUS_VERSION,
    window: { bounds: null, maximized: false },
    recentSessions: [],
    focusedGroups: [],
    sidebar: { open: true, width: SIDEBAR_WIDTH_DEFAULT }
  }
}

function isSafeCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function isPositiveDimension(value: unknown): value is number {
  return isSafeCoordinate(value) && value > 0
}

function parseBounds(value: unknown): StatusWindowBounds | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const source = value as Record<string, unknown>
  if (!isSafeCoordinate(source.x) || !isSafeCoordinate(source.y)) return null
  if (!isPositiveDimension(source.width) || !isPositiveDimension(source.height)) return null
  return { x: source.x, y: source.y, width: source.width, height: source.height }
}

function parseWindow(value: unknown): StatusWindowState {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { bounds: null, maximized: false }
  }
  const source = value as Record<string, unknown>
  return {
    bounds: parseBounds(source.bounds),
    maximized: typeof source.maximized === 'boolean' ? source.maximized : false
  }
}

function parseScroll(value: unknown): StatusScroll | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  if (typeof source.anchorKey !== 'string' || source.anchorKey === '') return undefined
  if (typeof source.anchorTop !== 'number' || !Number.isFinite(source.anchorTop)) return undefined
  if (
    typeof source.scrollTop !== 'number' ||
    !Number.isFinite(source.scrollTop) ||
    source.scrollTop < 0
  ) {
    return undefined
  }
  return { anchorKey: source.anchorKey, anchorTop: source.anchorTop, scrollTop: source.scrollTop }
}

function parseRecentSessions(value: unknown): StatusRecentSession[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const sessions: StatusRecentSession[] = []
  for (const item of value) {
    if (sessions.length >= MAX_RECENT_SESSIONS) break
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
    const source = item as Record<string, unknown>
    if (typeof source.conversationId !== 'string' || source.conversationId === '') continue
    if (seen.has(source.conversationId)) continue
    seen.add(source.conversationId)
    const scroll = parseScroll(source.scroll)
    sessions.push(
      scroll === undefined
        ? { conversationId: source.conversationId }
        : { conversationId: source.conversationId, scroll }
    )
  }
  return sessions
}

function parseFocusedGroups(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const groups: string[] = []
  for (const item of value) {
    if (groups.length >= MAX_FOCUSED_GROUPS) break
    if (typeof item !== 'string' || item === '' || seen.has(item)) continue
    seen.add(item)
    groups.push(item)
  }
  return groups
}

function clampSidebarWidth(width: number): number {
  return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, Math.round(width)))
}

function parseSidebar(value: unknown): StatusSidebarState {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { open: true, width: SIDEBAR_WIDTH_DEFAULT }
  }
  const source = value as Record<string, unknown>
  return {
    open: typeof source.open === 'boolean' ? source.open : true,
    width:
      typeof source.width === 'number' && Number.isFinite(source.width)
        ? clampSidebarWidth(source.width)
        : SIDEBAR_WIDTH_DEFAULT
  }
}

/** 解析整份状态；顶层坏或版本不认识直接抛，字段级非法丢该字段用默认。 */
export function parseStatus(value: unknown): StatusState {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('status.json 顶层必须是对象')
  }
  const source = value as Record<string, unknown>
  if (source.version !== STATUS_VERSION) {
    throw new Error(`status.json 版本不支持：${String(source.version)}`)
  }
  return {
    version: STATUS_VERSION,
    window: parseWindow(source.window),
    recentSessions: parseRecentSessions(source.recentSessions),
    focusedGroups: parseFocusedGroups(source.focusedGroups),
    sidebar: parseSidebar(source.sidebar)
  }
}

/** 规范化的整份 JSON；同值比较与写盘共用这一份。 */
export function serializeStatus(state: StatusState): string {
  const window =
    state.window.bounds === null
      ? { maximized: state.window.maximized }
      : { bounds: state.window.bounds, maximized: state.window.maximized }
  return `${JSON.stringify(
    {
      version: STATUS_VERSION,
      window,
      recentSessions: state.recentSessions,
      focusedGroups: state.focusedGroups,
      sidebar: state.sidebar
    },
    null,
    2
  )}\n`
}

async function renameWithRetry(temp: string, target: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await rename(temp, target)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      const delay = WINDOWS_RENAME_RETRY_DELAYS_MS[attempt]
      if (
        process.platform !== 'win32' ||
        !WINDOWS_TRANSIENT_RENAME_ERRORS.has(code) ||
        delay === undefined
      ) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
}

async function writeStatusFile(text: string): Promise<void> {
  await mkdir(dirname(STATUS_PATH), { recursive: true })
  const temp = `${STATUS_PATH}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, text, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    await renameWithRetry(temp, STATUS_PATH)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

let state: StatusState = emptyStatus()
let lastWritten = ''
let saveTimer: ReturnType<typeof setTimeout> | null = null
let writing: Promise<void> = Promise.resolve()
let loaded = false

/** 启动时读一次；必须在 `ensureDirs()` 之后调用。读失败不阻塞启动。 */
export async function initStatus(): Promise<void> {
  if (loaded) return
  loaded = true
  try {
    const info = await lstat(STATUS_PATH)
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('status.json 必须是普通文件')
    if (info.size > MAX_STATUS_BYTES) throw new Error(`status.json 超过 ${MAX_STATUS_BYTES} 字节`)
    const text = await readFile(STATUS_PATH, 'utf8')
    state = parseStatus(JSON.parse(text.replace(/^\uFEFF/, '')))
    lastWritten = serializeStatus(state)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'ENOENT') console.warn('[status] 读取失败，使用默认状态：', error)
    state = emptyStatus()
    lastWritten = ''
  }
}

export function getStatus(): StatusState {
  return state
}

export function getWindowState(): StatusWindowState {
  return state.window
}

export function getSidebarState(): StatusSidebarState {
  return state.sidebar
}

function sameWindowState(left: StatusWindowState, right: StatusWindowState): boolean {
  if (left.maximized !== right.maximized) return false
  if (left.bounds === null || right.bounds === null) return left.bounds === right.bounds
  return (
    left.bounds.x === right.bounds.x &&
    left.bounds.y === right.bounds.y &&
    left.bounds.width === right.bounds.width &&
    left.bounds.height === right.bounds.height
  )
}

/** 窗口状态变化：更新内存并安排防抖写盘。 */
export function updateWindowState(next: StatusWindowState): void {
  if (sameWindowState(state.window, next)) return
  state = { ...state, window: next }
  scheduleStatusWrite()
}

/** 侧边栏展开状态/宽度变化：更新内存并安排防抖写盘。 */
export function updateSidebarState(patch: { open?: boolean; width?: number }): void {
  const next: StatusSidebarState = {
    open: patch.open ?? state.sidebar.open,
    width: patch.width === undefined ? state.sidebar.width : clampSidebarWidth(patch.width)
  }
  if (next.open === state.sidebar.open && next.width === state.sidebar.width) return
  state = { ...state, sidebar: next }
  scheduleStatusWrite()
}

function sameScroll(left: StatusScroll | undefined, right: StatusScroll | undefined): boolean {
  if (left === undefined || right === undefined) return left === right
  return (
    left.anchorKey === right.anchorKey &&
    left.anchorTop === right.anchorTop &&
    left.scrollTop === right.scrollTop
  )
}

function sameRecentSessions(left: StatusRecentSession[], right: StatusRecentSession[]): boolean {
  if (left.length !== right.length) return false
  return left.every((item, index) => {
    const other = right[index]
    return (
      other !== undefined &&
      item.conversationId === other.conversationId &&
      sameScroll(item.scroll, other.scroll)
    )
  })
}

/** 打开会话：移到最近 10 条最前；已存在则保留它的滚动位置。 */
export function statusSessionOpen(conversationId: string): void {
  const existing = state.recentSessions.find((item) => item.conversationId === conversationId)
  const rest = state.recentSessions.filter((item) => item.conversationId !== conversationId)
  const recentSessions = [existing ?? { conversationId }, ...rest].slice(0, MAX_RECENT_SESSIONS)
  if (sameRecentSessions(state.recentSessions, recentSessions)) return
  state = { ...state, recentSessions }
  scheduleStatusWrite()
}

/** 归档 / 失效：从最近 10 条移除，连同滚动位置。 */
export function statusSessionArchive(conversationId: string): void {
  const recentSessions = state.recentSessions.filter(
    (item) => item.conversationId !== conversationId
  )
  if (recentSessions.length === state.recentSessions.length) return
  state = { ...state, recentSessions }
  scheduleStatusWrite()
}

/**
 * 更新会话的聊天滚动位置；`scroll = null` 表示跟随底部（删掉 scroll）。
 * 只更新已记录在最近 10 条里的会话——未记录的会话（草稿、归档会话）不写入。
 */
export function statusScrollUpdate(conversationId: string, scroll: StatusScroll | null): void {
  const index = state.recentSessions.findIndex((item) => item.conversationId === conversationId)
  if (index === -1) return
  const current = state.recentSessions[index]
  if (current === undefined) return
  const next: StatusRecentSession =
    scroll === null ? { conversationId } : { conversationId, scroll }
  if (sameScroll(current.scroll, next.scroll)) return
  const recentSessions = state.recentSessions.map((item, at) => (at === index ? next : item))
  state = { ...state, recentSessions }
  scheduleStatusWrite()
}

/** 聚焦分组：移到最近 5 个最前，去重。 */
export function statusFocusGroup(groupKey: string): void {
  const focusedGroups = [groupKey, ...state.focusedGroups.filter((key) => key !== groupKey)].slice(
    0,
    MAX_FOCUSED_GROUPS
  )
  if (
    focusedGroups.length === state.focusedGroups.length &&
    focusedGroups.every((key, index) => key === state.focusedGroups[index])
  ) {
    return
  }
  state = { ...state, focusedGroups }
  scheduleStatusWrite()
}

function scheduleStatusWrite(delay = SAVE_DELAY_MS): void {
  if (saveTimer !== null) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void flushStatus()
  }, delay)
  saveTimer.unref?.()
}

/** 立即把当前内存状态写盘；并发调用串行，同值跳过。 */
export function flushStatus(): Promise<void> {
  if (saveTimer !== null) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  writing = writing
    .then(async () => {
      const text = serializeStatus(state)
      if (text === lastWritten) return
      await writeStatusFile(text)
      lastWritten = text
    })
    .catch((error) => {
      console.warn('[status] 写入失败：', error)
    })
  return writing
}
