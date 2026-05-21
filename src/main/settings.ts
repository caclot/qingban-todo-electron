import fs from 'fs/promises'
import path from 'path'
import { app } from 'electron'
import type { AppSettings } from '@main/types'

export function getDefaultListRootDir(): string {
  if (app.isPackaged) {
    return path.join(path.dirname(process.execPath), 'my_lists')
  }
  return path.join(app.getAppPath(), 'my_lists')
}

export function getSettingsFilePath(listRootDir: string): string {
  return path.join(path.dirname(listRootDir), 'settings.json')
}

export async function ensureDirExists(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true })
}

export async function ensureWritableDirOrFallback(dirPath: string): Promise<{ dirPath: string; usedFallback: boolean }> {
  try {
    await ensureDirExists(dirPath)
    const testFile = path.join(dirPath, '.__write_test__')
    await fs.writeFile(testFile, 'ok', 'utf-8')
    await fs.unlink(testFile)
    return { dirPath, usedFallback: false }
  } catch {
    const fallback = path.join(app.getPath('documents'), 'qbtodo', 'my_lists')
    await ensureDirExists(fallback)
    return { dirPath: fallback, usedFallback: true }
  }
}

export function createDefaultSettings(listRootDir: string): AppSettings {
  return {
    listRootDir,
    currentListId: null,
    theme: 'orange',
    glassEnabled: true,
    autoSaveMinutes: 10,
    window: {
      x: null,
      y: null,
      width: 480,
      height: 600
    },
    pinnedToDesktop: false,
    topmost: false,
    collapsed: false,
    animationEnabled: true,
    listOrder: [],
    shortcut: 'Alt+Q'
  }
}

export async function readSettings(listRootDir: string): Promise<AppSettings> {
  const settingsPath = getSettingsFilePath(listRootDir)
  try {
    const raw = await fs.readFile(settingsPath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    const base = createDefaultSettings(listRootDir)
    return {
      ...base,
      ...parsed,
      listRootDir,
      window: { ...base.window, ...(parsed.window ?? {}) }
    }
  } catch {
    return createDefaultSettings(listRootDir)
  }
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  const settingsPath = getSettingsFilePath(settings.listRootDir)
  const tempPath = `${settingsPath}.tmp`
  const json = JSON.stringify(settings, null, 2)
  await ensureDirExists(path.dirname(settingsPath))
  await fs.writeFile(tempPath, json, 'utf-8')
  await fs.rename(tempPath, settingsPath)
}

