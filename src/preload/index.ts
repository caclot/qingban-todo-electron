import { contextBridge, ipcRenderer } from 'electron'

export type TaskLine =
  | { kind: 'task'; text: string; done: boolean }
  | { kind: 'note'; text: string }

export type ListSummary = { id: string; title: string }

export type ListDetail = { id: string; title: string; lines: TaskLine[] }

export type SettingsSnapshot = {
  currentListId: string | null
  theme: string
  glassEnabled: boolean
  autoSaveMinutes: number
  pinnedToDesktop: boolean
  topmost: boolean
  collapsed: boolean
  animationEnabled: boolean
  shortcut: string
  listRootDir: string
  usedFallbackDir: boolean
}

const api = {
  getBootstrap: (): Promise<{ settings: SettingsSnapshot; lists: ListSummary[]; archived: ListSummary[] }> =>
    ipcRenderer.invoke('qb:get-bootstrap'),
  readList: (listId: string, archived: boolean): Promise<ListDetail> => ipcRenderer.invoke('qb:read-list', listId, archived),
  setCurrentList: (listId: string | null): Promise<void> => ipcRenderer.invoke('qb:set-current-list', listId),
  addTask: (listId: string, text: string): Promise<ListDetail> => ipcRenderer.invoke('qb:add-task', listId, text),
  editTaskText: (listId: string, index: number, newText: string): Promise<ListDetail> =>
    ipcRenderer.invoke('qb:edit-task-text', listId, index, newText),
  toggleTask: (listId: string, index: number): Promise<ListDetail> => ipcRenderer.invoke('qb:toggle-task', listId, index),
  reorderTasks: (listId: string, sourceIndex: number, targetIndex: number): Promise<void> =>
    ipcRenderer.invoke('qb:reorder-tasks', listId, sourceIndex, targetIndex),
  reorderLists: (sourceIndex: number, targetIndex: number): Promise<void> =>
    ipcRenderer.invoke('qb:reorder-lists', sourceIndex, targetIndex),
  markAllDone: (listId: string): Promise<ListDetail> => ipcRenderer.invoke('qb:mark-all-done', listId),
  createList: (listId: string): Promise<void> => ipcRenderer.invoke('qb:create-list', listId),
  renameList: (fromId: string, toId: string): Promise<void> => ipcRenderer.invoke('qb:rename-list', fromId, toId),
  deleteList: (listId: string): Promise<void> => ipcRenderer.invoke('qb:delete-list', listId),
  archiveList: (listId: string): Promise<void> => ipcRenderer.invoke('qb:archive-list', listId),
  restoreList: (listId: string): Promise<void> => ipcRenderer.invoke('qb:restore-list', listId),
  getThemes: (): Promise<string[]> => ipcRenderer.invoke('qb:get-themes'),
  getThemeCss: (theme: string): Promise<string> => ipcRenderer.invoke('qb:get-theme-css', theme),
  setTheme: (theme: string): Promise<void> => ipcRenderer.invoke('qb:set-theme', theme),
  setGlassEnabled: (enabled: boolean): Promise<void> => ipcRenderer.invoke('qb:set-glass-enabled', enabled),
  saveNow: (): Promise<void> => ipcRenderer.invoke('qb:save-now'),
  setCollapsed: (collapsed: boolean): Promise<void> => ipcRenderer.invoke('qb:set-collapsed', collapsed),
  setAnimationEnabled: (enabled: boolean): Promise<void> => ipcRenderer.invoke('qb:set-animation-enabled', enabled),
  setShortcut: (shortcut: string): Promise<void> => ipcRenderer.invoke('qb:set-shortcut', shortcut),
  setTopmost: (enabled: boolean): Promise<void> => ipcRenderer.invoke('qb:set-topmost', enabled),
  setPinned: (enabled: boolean): Promise<void> => ipcRenderer.invoke('qb:set-pinned', enabled),
  minimizeToTray: (): Promise<void> => ipcRenderer.invoke('qb:minimize-to-tray'),
  pickListRootDir: (): Promise<string> => ipcRenderer.invoke('qb:pick-list-root-dir'),
  requestQuit: (): Promise<void> => ipcRenderer.invoke('qb:request-quit'),
  onListsChanged: (handler: () => void): (() => void) => {
    const listener = () => handler()
    ipcRenderer.on('qb:lists-changed', listener)
    return () => ipcRenderer.removeListener('qb:lists-changed', listener)
  },
  onReorderDone: (handler: (detail: ListDetail) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, detail: ListDetail) => handler(detail)
    ipcRenderer.on('qb:reorder-done', listener)
    return () => ipcRenderer.removeListener('qb:reorder-done', listener)
  }
}

contextBridge.exposeInMainWorld('qbtodo', api)

export type QbTodoApi = typeof api
