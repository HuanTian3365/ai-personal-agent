import { app, shell, BrowserWindow, ipcMain, screen } from 'electron'
import path, { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import mount from './ipc'
import { disposeCore, initCore } from '../core/export'
import { closeDatabase, getDatabase, getRepository, openDatabase } from './database'
import { initConfig, getWindowState, updateWindowState, flushStatus } from './config'
import type { StatusWindowBounds, StatusWindowState } from './config'
import { ensureDirs, paths } from './config/paths'

const DEFAULT_WINDOW_WIDTH = 1000
const DEFAULT_WINDOW_HEIGHT = 600
const MIN_WINDOW_WIDTH = 1000
const MIN_WINDOW_HEIGHT = 600
const WINDOW_SAVE_DELAY_MS = 300

let mainWindow: BrowserWindow | null = null
let lastSettledWindowState: StatusWindowState | null = null
let windowSaveTimer: ReturnType<typeof setTimeout> | null = null
let quitting = false

/** 无记录时：默认尺寸，当前屏幕工作区居中 */
function defaultWindowBounds(workArea: Electron.Rectangle): StatusWindowBounds {
  const width = Math.min(DEFAULT_WINDOW_WIDTH, workArea.width)
  const height = Math.min(DEFAULT_WINDOW_HEIGHT, workArea.height)
  return {
    x: workArea.x + Math.max(0, Math.round((workArea.width - width) / 2)),
    y: workArea.y + Math.max(0, Math.round((workArea.height - height) / 2)),
    width,
    height
  }
}

/**
 * 把保存的窗口矩形夹到当前显示器工作区：
 * 宽高不小于最小尺寸、不超过工作区；位置保证至少有一段可见、顶部能抓到，否则夹回工作区内。
 */
function fitWindowBounds(
  bounds: StatusWindowBounds,
  workArea: Electron.Rectangle
): StatusWindowBounds {
  const width = Math.max(MIN_WINDOW_WIDTH, Math.min(bounds.width, workArea.width))
  const height = Math.max(MIN_WINDOW_HEIGHT, Math.min(bounds.height, workArea.height))
  const visibleWidth = Math.max(
    0,
    Math.min(bounds.x + width, workArea.x + workArea.width) - Math.max(bounds.x, workArea.x)
  )
  const topEdgeReachable =
    bounds.y >= workArea.y - 32 && bounds.y < workArea.y + workArea.height - 36
  if (
    width === bounds.width &&
    height === bounds.height &&
    visibleWidth >= Math.min(64, width) &&
    topEdgeReachable
  ) {
    return bounds
  }
  const maxX = workArea.x + Math.max(0, workArea.width - width)
  const maxY = workArea.y + Math.max(0, workArea.height - height)
  return {
    x: Math.min(maxX, Math.max(workArea.x, bounds.x)),
    y: Math.min(maxY, Math.max(workArea.y, bounds.y)),
    width,
    height
  }
}

/** 取窗口当前可保存的状态；不可见/最小化/全屏/已销毁时保留上一次正常状态 */
function captureWindowState(
  window: BrowserWindow,
  previous: StatusWindowState | null
): StatusWindowState | null {
  if (
    window.isDestroyed() ||
    !window.isVisible() ||
    window.isMinimized() ||
    window.isFullScreen()
  ) {
    return previous
  }
  const maximized = window.isMaximized()
  const bounds = window.getNormalBounds()
  return {
    bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
    maximized
  }
}

/** 立即把当前窗口状态写进内存并落盘 */
function persistWindowState(window: BrowserWindow): void {
  if (windowSaveTimer !== null) {
    clearTimeout(windowSaveTimer)
    windowSaveTimer = null
  }
  const state = captureWindowState(window, lastSettledWindowState)
  if (state === null) return
  lastSettledWindowState = state
  updateWindowState(state)
  void flushStatus()
}

/** 移动/缩放结束后防抖保存 */
function scheduleWindowStateSave(window: BrowserWindow): void {
  if (windowSaveTimer !== null) clearTimeout(windowSaveTimer)
  windowSaveTimer = setTimeout(() => {
    windowSaveTimer = null
    persistWindowState(window)
  }, WINDOW_SAVE_DELAY_MS)
  windowSaveTimer.unref?.()
}

function createWindow(): void {
  const saved = getWindowState()
  const workArea =
    saved.bounds === null
      ? screen.getPrimaryDisplay().workArea
      : screen.getDisplayMatching(saved.bounds).workArea
  const bounds =
    saved.bounds === null ? defaultWindowBounds(workArea) : fitWindowBounds(saved.bounds, workArea)
  const initialMaximized = saved.maximized

  const window = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    icon: path.join(__dirname, '../../resources/icon.png'),
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false
    }
  })
  mainWindow = window
  lastSettledWindowState = { bounds, maximized: initialMaximized }

  // 页面首帧准备好之后再显示窗口，避免白屏闪烁。
  window.on('ready-to-show', () => {
    if (initialMaximized) window.maximize()
    window.show()
    // if (is.dev) window.webContents.openDevTools()
  })

  window.on('move', () => scheduleWindowStateSave(window))
  window.on('resize', () => scheduleWindowStateSave(window))
  window.on('maximize', () => persistWindowState(window))
  window.on('unmaximize', () => persistWindowState(window))
  window.on('close', () => persistWindowState(window))
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })

  window.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.electron')
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // 准备用户数据目录（~/.huanyu，开发时 ~/.huanyu-dev），见 paths.ts
  await ensureDirs()
  // 加载配置：模型接入参数在 config.json、窗口与会话状态在 status.json，见 config/file/
  await initConfig()
  // 初始化数据库：业务表和 LangGraph 的 checkpoint 表共用同一个文件、同一个连接
  await openDatabase(paths.db)
  // 初始化 core：依赖全部由这里注入（连接、存储实现、日志目录），core 自己不碰 Electron
  initCore({ database: getDatabase(), store: getRepository(), logDir: paths.logs })
  // 崩溃修复：上次进程被杀留下的 running 轮判成中断（agent 层职责，见 04-待办/05）
  getRepository().turnAbortStale()

  // 通过注册中心给ipc添加事件
  mount(ipcMain)
  // 创建窗口
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// 所有窗口关闭时退出应用
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 退出前：先抓一次窗口状态，把 status.json 的防抖写入冲掉，再真正退出
app.on('before-quit', (event) => {
  if (quitting) return
  quitting = true
  event.preventDefault()
  if (mainWindow !== null && !mainWindow.isDestroyed()) persistWindowState(mainWindow)
  void flushStatus().finally(() => {
    app.quit()
  })
})

// 退出事件
app.on('will-quit', () => {
  // 先让 core 释放自己持有的引用，再关连接
  disposeCore()
  closeDatabase()
})
