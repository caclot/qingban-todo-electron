import fs from 'fs/promises'
import path from 'path'
import { app } from 'electron'
import type { AppSettings } from '@main/types'

function getExeDir(): string {
  if (app.isPackaged) return path.dirname(process.execPath)
  return app.getAppPath()
}

/** <exe_dir>/user-data/ — 用户唯一需要关心的目录 */
export function getUserDataDir(): string {
  return path.join(getExeDir(), 'user-data')
}

/** user-data/my_lists/ */
export function getDefaultListRootDir(): string {
  return path.join(getUserDataDir(), 'my_lists')
}

/** user-data/themes/ — 用户自定义主题 */
export function getUserThemesDir(): string {
  return path.join(getUserDataDir(), 'themes')
}

/** user-data/settings.json */
export function getSettingsFilePath(): string {
  return path.join(getUserDataDir(), 'settings.json')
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
    const fallback = path.join(app.getPath('documents'), 'qbtodo', 'user-data', 'my_lists')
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
  const settingsPath = getSettingsFilePath()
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
  const settingsPath = getSettingsFilePath()
  const tempPath = `${settingsPath}.tmp`
  await ensureDirExists(path.dirname(settingsPath))
  const json = JSON.stringify(settings, null, 2)
  await fs.writeFile(tempPath, json, 'utf-8')
  await fs.rename(tempPath, settingsPath)
}
