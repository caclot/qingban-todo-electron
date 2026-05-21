import path from 'path'
import fs from 'fs/promises'
import { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, Tray } from 'electron'
import { ensureDirExists, ensureWritableDirOrFallback, getDefaultListRootDir, getSettingsFilePath, getUserDataDir, getUserThemesDir, readSettings, writeSettings } from '@main/settings'
import {
  archiveListFile,
  createListFile,
  deleteListFile,
  listActiveLists,
  listArchivedLists,
  readListFile,
  renameListFile,
  restoreListFile,
  writeListFile
} from '@main/storage'
import type { AppSettings, TaskLine } from '@main/types'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let settings: AppSettings | null = null
let usedFallbackDir = false
let isQuitting = false
let autoSaveTimer: NodeJS.Timeout | null = null

function registerGlobalShortcut(shortcut: string) {
  try {
    globalShortcut.unregisterAll()
    if (shortcut) {
      const ok = globalShortcut.register(shortcut, toggleWindow)
      if (!ok) {
        console.warn('Shortcut registration failed:', shortcut)
      }
    }
  } catch (err) {
    console.error('Failed to register shortcut:', shortcut, err)
  }
}

function toggleWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    ensureTray()
    mainWindow.hide()
  } else {
    if (!mainWindow.isVisible()) {
      mainWindow.show()
    }
    mainWindow.focus()
  }
}


function getBuiltInThemesDir(): string {
  return path.join(app.getAppPath(), 'themes')
}

async function scanThemeDir(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    return entries
      .filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.css'))
      .map((e) => e.name.slice(0, -4))
  } catch {
    return []
  }
}

async function getThemeNames(): Promise<string[]> {
  const builtIn = await scanThemeDir(getBuiltInThemesDir())
  const userDir = getUserThemesDir()
  const user = await scanThemeDir(userDir)
  // user themes override built-in with same name; combine deduped
  const userSet = new Set(user)
  const merged = [...user, ...builtIn.filter((n) => !userSet.has(n))]
  return merged.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
}

async function getThemeCss(theme: string): Promise<string> {
  const safe = theme.replace(/[\\/]/g, '')
  // user themes take priority
  const userPath = path.join(getUserThemesDir(), `${safe}.css`)
  try {
    return await fs.readFile(userPath, 'utf-8')
  } catch {}
  const builtInPath = path.join(getBuiltInThemesDir(), `${safe}.css`)
  return fs.readFile(builtInPath, 'utf-8')
}

function getWindowIcon(): ReturnType<typeof nativeImage.createFromPath> | undefined {
  const iconPath = path.join(app.getAppPath(), 'src', 'icon', 'icon.png')
  const img = nativeImage.createFromPath(iconPath)
  if (img.isEmpty()) return undefined
  return img
}

function getTrayIcon(): ReturnType<typeof nativeImage.createFromPath> | undefined {
  const iconPath = path.join(app.getAppPath(), 'src', 'icon', 'tray-icon.png')
  const img = nativeImage.createFromPath(iconPath)
  if (img.isEmpty()) return undefined
  return img
}

async function ensureSettingsLoaded(): Promise<void> {
  if (settings) return
  // ensure user-data directories exist
  await ensureDirExists(getUserThemesDir())
  const wanted = getDefaultListRootDir()
  const resolved = await ensureWritableDirOrFallback(wanted)
  usedFallbackDir = resolved.usedFallback
  settings = await readSettings(resolved.dirPath)
  if (settings.listRootDir !== resolved.dirPath) {
    settings.listRootDir = resolved.dirPath
    await writeSettings(settings)
  }
}

async function refreshAutoSaveTimer(): Promise<void> {
  if (!settings) return
  if (autoSaveTimer) clearInterval(autoSaveTimer)
  autoSaveTimer = setInterval(async () => {
    await saveNow()
  }, Math.max(10, settings.autoSaveMinutes) * 60 * 1000)
}

async function saveNow(): Promise<void> {
  if (!settings) return
  try {
    if (settings.currentListId) {
      const detail = await readListFile(settings.listRootDir, settings.currentListId, false)
      await writeListFile(settings.listRootDir, detail.id, detail.title, detail.lines)
    }
  } catch {}
  try {
    await writeSettings(settings)
  } catch {}
}

async function createMainWindow(): Promise<BrowserWindow> {
  await ensureSettingsLoaded()
  const s = settings!
  const win = new BrowserWindow({
    width: s.window.width,
    height: s.window.height,
    x: s.window.x ?? undefined,
    y: s.window.y ?? undefined,
    minWidth: 400,
    minHeight: 300,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    icon: getWindowIcon(),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.mjs'),
      sandbox: false
    }
  })

  win.on('ready-to-show', () => win.show())

  win.on('move', async () => {
    if (!settings || settings.pinnedToDesktop) return
    const [x, y] = win.getPosition()
    settings.window.x = x
    settings.window.y = y
    await writeSettings(settings)
  })

  win.on('resize', async () => {
    if (!settings || settings.collapsed) return
    const [width, height] = win.getSize()
    settings.window.width = width
    settings.window.height = height
    await writeSettings(settings)
  })

  win.on('close', async (e) => {
    if (isQuitting) return
    e.preventDefault()
    await handleRequestQuit()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    await win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    await win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  return win
}

function ensureTray(): void {
  if (tray) return
  const icon = getTrayIcon() ?? getWindowIcon()
  tray = new Tray(icon ?? nativeImage.createEmpty())
  tray.setToolTip('轻办')
  tray.on('click', () => {
    if (!mainWindow) return
    mainWindow.show()
    mainWindow.focus()
  })

  const menu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏',
      click: () => {
        if (!mainWindow) return
        if (mainWindow.isVisible()) mainWindow.hide()
        else {
          mainWindow.show()
          mainWindow.focus()
        }
      }
    },
    {
      label: '退出',
      click: async () => {
        await handleRequestQuit()
      }
    }
  ])
  tray.setContextMenu(menu)
}

async function handleRequestQuit(): Promise<void> {
  await saveNow()
  isQuitting = true
  app.quit()
}

async function rebuildListSummaries(): Promise<{ lists: { id: string; title: string }[]; archived: { id: string; title: string }[] }> {
  await ensureSettingsLoaded()
  const root = settings!.listRootDir
  let lists = await listActiveLists(root, settings!.listOrder)
  if (lists.length === 0) {
    await createListFile(root, '收集箱')
    lists = await listActiveLists(root, settings!.listOrder)
  }
  const archived = await listArchivedLists(root)
  const listSummaries: { id: string; title: string }[] = []
  for (const l of lists) {
    try {
      const detail = await readListFile(root, l.id, false)
      listSummaries.push({ id: l.id, title: detail.title })
    } catch {
      listSummaries.push({ id: l.id, title: l.id })
    }
  }
  const archivedSummaries: { id: string; title: string }[] = []
  for (const l of archived) {
    try {
      const detail = await readListFile(root, l.id, true)
      archivedSummaries.push({ id: l.id, title: detail.title })
    } catch {
      archivedSummaries.push({ id: l.id, title: l.id })
    }
  }
  return { lists: listSummaries, archived: archivedSummaries }
}

async function setTopmost(enabled: boolean): Promise<void> {
  await ensureSettingsLoaded()
  if (!mainWindow || !settings) return
  settings.topmost = enabled
  await writeSettings(settings)
  if (!settings.pinnedToDesktop) {
    mainWindow.setAlwaysOnTop(enabled)
  } else {
    mainWindow.setAlwaysOnTop(enabled, 'screen-saver')
  }
}

async function setPinned(enabled: boolean): Promise<void> {
  await ensureSettingsLoaded()
  if (!mainWindow || !settings) return
  const wasTopmost = settings.topmost
  settings.pinnedToDesktop = enabled
  if (enabled && wasTopmost) {
    settings.topmost = false
    mainWindow.setAlwaysOnTop(false)
  }
  mainWindow.setMovable(!enabled)
  mainWindow.setSkipTaskbar(enabled)
  await writeSettings(settings)
}

function registerIpc(): void {
  ipcMain.handle('qb:get-bootstrap', async () => {
    await ensureSettingsLoaded()
    const { lists, archived } = await rebuildListSummaries()
    return {
      settings: {
        currentListId: settings!.currentListId,
        theme: settings!.theme,
        glassEnabled: settings!.glassEnabled,
        autoSaveMinutes: settings!.autoSaveMinutes,
        pinnedToDesktop: settings!.pinnedToDesktop,
        topmost: settings!.topmost,
        collapsed: settings!.collapsed,
        animationEnabled: settings!.animationEnabled,
        shortcut: settings!.shortcut,
        listRootDir: settings!.listRootDir,
        usedFallbackDir
      },
      lists,
      archived
    }
  })

  ipcMain.handle('qb:read-list', async (_e, listId: string, archived: boolean) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, archived)
    return { id: detail.id, title: detail.title, lines: detail.lines }
  })

  ipcMain.handle('qb:set-current-list', async (_e, listId: string | null) => {
    await ensureSettingsLoaded()
    settings!.currentListId = listId
    await writeSettings(settings!)
  })

  ipcMain.handle('qb:add-task', async (_e, listId: string, text: string) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, false)
    const nextLines: TaskLine[] = [...detail.lines, { kind: 'task', done: false, text }]
    await writeListFile(settings!.listRootDir, listId, detail.title, nextLines)
    const next = await readListFile(settings!.listRootDir, listId, false)
    return { id: next.id, title: next.title, lines: next.lines }
  })

  ipcMain.handle('qb:edit-task-text', async (_e, listId: string, index: number, newText: string) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, false)
    const nextLines = detail.lines.map((l, i) => {
      if (i !== index) return l
      if (l.kind !== 'task') return l
      return { ...l, text: newText }
    })
    await writeListFile(settings!.listRootDir, listId, detail.title, nextLines)
    const next = await readListFile(settings!.listRootDir, listId, false)
    return { id: next.id, title: next.title, lines: next.lines }
  })

  ipcMain.handle('qb:toggle-task', async (_e, listId: string, index: number) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, false)
    const nextLines = detail.lines.map((l, i) => {
      if (i !== index) return l
      if (l.kind !== 'task') return l
      return { ...l, done: !l.done }
    })
    await writeListFile(settings!.listRootDir, listId, detail.title, nextLines)
    const next = await readListFile(settings!.listRootDir, listId, false)
    return { id: next.id, title: next.title, lines: next.lines }
  })

  ipcMain.handle('qb:reorder-tasks', async (_e, listId: string, sourceIndex: number, targetIndex: number) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, false)
    const nextLines = [...detail.lines]
    const [moved] = nextLines.splice(sourceIndex, 1)
    nextLines.splice(targetIndex, 0, moved)
    await writeListFile(settings!.listRootDir, listId, detail.title, nextLines)
    const next = await readListFile(settings!.listRootDir, listId, false)
    mainWindow?.webContents.send('qb:reorder-done', { id: next.id, title: next.title, lines: next.lines })
  })

  ipcMain.handle('qb:reorder-lists', async (_e, sourceIndex: number, targetIndex: number) => {
    await ensureSettingsLoaded()
    const root = settings!.listRootDir
    const current = await listActiveLists(root, settings!.listOrder)
    if (sourceIndex < 0 || sourceIndex >= current.length || targetIndex < 0 || targetIndex >= current.length) return
    const ids = current.map((l) => l.id)
    const [moved] = ids.splice(sourceIndex, 1)
    ids.splice(targetIndex, 0, moved)
    settings!.listOrder = ids
    await writeSettings(settings!)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:mark-all-done', async (_e, listId: string) => {
    await ensureSettingsLoaded()
    const detail = await readListFile(settings!.listRootDir, listId, false)
    const nextLines = detail.lines.map((l) => (l.kind === 'task' ? { ...l, done: true } : l))
    await writeListFile(settings!.listRootDir, listId, detail.title, nextLines)
    const next = await readListFile(settings!.listRootDir, listId, false)
    return { id: next.id, title: next.title, lines: next.lines }
  })

  ipcMain.handle('qb:create-list', async (_e, listId: string) => {
    await ensureSettingsLoaded()
    await createListFile(settings!.listRootDir, listId)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:rename-list', async (_e, fromId: string, toId: string) => {
    await ensureSettingsLoaded()
    await renameListFile(settings!.listRootDir, fromId, toId)
    if (settings!.currentListId === fromId) settings!.currentListId = toId
    await writeSettings(settings!)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:delete-list', async (_e, listId: string) => {
    await ensureSettingsLoaded()
    await deleteListFile(settings!.listRootDir, listId)
    if (settings!.currentListId === listId) settings!.currentListId = null
    await writeSettings(settings!)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:archive-list', async (_e, listId: string) => {
    await ensureSettingsLoaded()
    await archiveListFile(settings!.listRootDir, listId)
    if (settings!.currentListId === listId) settings!.currentListId = null
    await writeSettings(settings!)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:restore-list', async (_e, listId: string) => {
    await ensureSettingsLoaded()
    await restoreListFile(settings!.listRootDir, listId)
    mainWindow?.webContents.send('qb:lists-changed')
  })

  ipcMain.handle('qb:get-themes', async () => getThemeNames())
  ipcMain.handle('qb:get-theme-css', async (_e, theme: string) => getThemeCss(theme))

  ipcMain.handle('qb:set-theme', async (_e, theme: string) => {
    await ensureSettingsLoaded()
    settings!.theme = theme
    await writeSettings(settings!)
  })

  ipcMain.handle('qb:set-glass-enabled', async (_e, enabled: boolean) => {
    await ensureSettingsLoaded()
    settings!.glassEnabled = enabled
    await writeSettings(settings!)
  })

  ipcMain.handle('qb:save-now', async () => {
    await ensureSettingsLoaded()
    await saveNow()
  })

  function animateCollapse(
    win: BrowserWindow,
    w: number,
    fromH: number,
    targetH: number,
    durationMs: number = 200
  ): Promise<void> {
    return new Promise((resolve) => {
      if (fromH === targetH) { resolve(); return }
      const startMs = Date.now()
      const tick = () => {
        const elapsed = Date.now() - startMs
        const t = Math.min(elapsed / durationMs, 1)
        const ease = 1 - Math.pow(1 - t, 3)
        const curH = Math.round(fromH + (targetH - fromH) * ease)
        win.setContentSize(w, curH)
        if (t < 1) setTimeout(tick, 10)
        else resolve()
      }
      tick()
    })
  }

  ipcMain.handle('qb:set-collapsed', async (_e, collapsed: boolean) => {
    await ensureSettingsLoaded()
    if (!mainWindow) return
    const w = settings!.window.width
    const normalH = settings!.window.height
    if (collapsed) {
      // 先标记再改尺寸，屏蔽 resize 事件保存中间值
      settings!.collapsed = true
      await writeSettings(settings!)
      mainWindow.setMinimumSize(300, 42)
      if (settings!.animationEnabled) {
        await animateCollapse(mainWindow, w, normalH, 42)
      } else {
        mainWindow.setContentSize(w, 42)
      }
    } else {
      mainWindow.setMinimumSize(400, 300)
      if (settings!.animationEnabled) {
        await animateCollapse(mainWindow, w, 42, normalH)
      } else {
        mainWindow.setContentSize(w, normalH)
      }
      // 展开完成后再标记，让 resize 正常记录尺寸
      settings!.collapsed = false
      await writeSettings(settings!)
    }
  })

  ipcMain.handle('qb:set-animation-enabled', async (_e, enabled: boolean) => {
    await ensureSettingsLoaded()
    settings!.animationEnabled = enabled
    await writeSettings(settings!)
  })

  ipcMain.handle('qb:set-shortcut', async (_e, shortcut: string) => {
    await ensureSettingsLoaded()
    settings!.shortcut = shortcut
    await writeSettings(settings!)
    registerGlobalShortcut(shortcut)
  })

  ipcMain.handle('qb:set-topmost', async (_e, enabled: boolean) => {
    await setTopmost(enabled)
  })

  ipcMain.handle('qb:set-pinned', async (_e, enabled: boolean) => {
    await setPinned(enabled)
  })

  ipcMain.handle('qb:pick-list-root-dir', async () => {
    await ensureSettingsLoaded()
    if (!mainWindow) return settings!.listRootDir
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择清单存储目录',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return settings!.listRootDir
    const newDir = result.filePaths[0]
    const resolved = await ensureWritableDirOrFallback(newDir)
    const oldSettingsFile = getSettingsFilePath()
    try {
      if (await fs.stat(oldSettingsFile).then(() => true).catch(() => false)) {
        const raw = await fs.readFile(oldSettingsFile, 'utf-8')
        const newSettingsFile = getSettingsFilePath()
        await fs.writeFile(newSettingsFile, raw, 'utf-8')
      }
    } catch {}
    settings!.listRootDir = resolved.dirPath
    usedFallbackDir = resolved.usedFallback
    await writeSettings(settings!)
    mainWindow?.webContents.send('qb:lists-changed')
    return resolved.dirPath
  })

  ipcMain.handle('qb:minimize-to-tray', async () => {
    ensureTray()
    mainWindow?.hide()
  })

  ipcMain.handle('qb:request-quit', async () => {
    await handleRequestQuit()
  })
}

app.on('before-quit', () => {
  isQuitting = true
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.setAppUserModelId('com.qingban.qbtodo')

app.whenReady().then(async () => {
  await ensureSettingsLoaded()
  await refreshAutoSaveTimer()
  mainWindow = await createMainWindow()
  if (settings) {
    mainWindow.setAlwaysOnTop(settings.topmost, settings.pinnedToDesktop ? 'screen-saver' : undefined)
    mainWindow.setMovable(!settings.pinnedToDesktop)
    mainWindow.setSkipTaskbar(settings.pinnedToDesktop)
    if (settings.collapsed) {
      mainWindow.setMinimumSize(300, 42)
      mainWindow.setContentSize(settings.window.width, 42)
    }
  }
  ensureTray()
  registerIpc()

  registerGlobalShortcut(settings!.shortcut)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
