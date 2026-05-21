export type ThemeName = string

export type TaskLine =
  | {
      kind: 'task'
      text: string
      done: boolean
    }
  | {
      kind: 'note'
      text: string
    }

export type ListFile = {
  id: string
  filePath: string
  title: string
  lines: TaskLine[]
  updatedAtMs: number
}

export type AppSettings = {
  listRootDir: string
  currentListId: string | null
  theme: ThemeName
  glassEnabled: boolean
  autoSaveMinutes: number
  window: {
    x: number | null
    y: number | null
    width: number
    height: number
  }
  pinnedToDesktop: boolean
  topmost: boolean
  collapsed: boolean
  animationEnabled: boolean
  listOrder: string[]
  shortcut: string
}

