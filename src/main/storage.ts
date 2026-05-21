import fs from 'fs/promises'
import path from 'path'
import { shell } from 'electron'
import type { ListFile, TaskLine } from '@main/types'
import { ensureDirExists } from '@main/settings'

const archiveDirName = '_archive'

export function getArchiveDir(listRootDir: string): string {
  return path.join(listRootDir, archiveDirName)
}

export function listIdToFileName(listId: string): string {
  return `${listId}.md`
}

export function fileNameToListId(fileName: string): string | null {
  if (!fileName.toLowerCase().endsWith('.md')) return null
  return fileName.slice(0, -3)
}

export async function ensureStorageDirs(listRootDir: string): Promise<void> {
  await ensureDirExists(listRootDir)
  await ensureDirExists(getArchiveDir(listRootDir))
}

export function parseMarkdownList(markdown: string, fallbackTitle: string): { title: string; lines: TaskLine[] } {
  const rawLines = markdown.replace(/\r\n/g, '\n').split('\n')
  const titleLine = rawLines.find((l) => l.trim().length > 0) ?? ''
  const title = titleLine.startsWith('#') ? titleLine.replace(/^#+\s*/, '').trim() : fallbackTitle
  const startIndex = titleLine.startsWith('#') ? rawLines.indexOf(titleLine) + 1 : 0
  const lines: TaskLine[] = []
  for (let i = startIndex; i < rawLines.length; i += 1) {
    const line = rawLines[i]
    if (/^\s*-\s*\[\s\]\s+/.test(line)) {
      lines.push({ kind: 'task', done: false, text: line.replace(/^\s*-\s*\[\s\]\s+/, '') })
    } else if (/^\s*-\s*\[[xX]\]\s+/.test(line)) {
      lines.push({ kind: 'task', done: true, text: line.replace(/^\s*-\s*\[[xX]\]\s+/, '') })
    } else {
      if (line.length === 0 && i === rawLines.length - 1) continue
      lines.push({ kind: 'note', text: line })
    }
  }
  return { title, lines }
}

export function serializeMarkdownList(title: string, lines: TaskLine[]): string {
  const out: string[] = [`# ${title}`]
  for (const l of lines) {
    if (l.kind === 'task') {
      out.push(`- [${l.done ? 'x' : ' '}] ${l.text}`)
    } else {
      out.push(l.text)
    }
  }
  return out.join('\n').replace(/\n+$/, '') + '\n'
}

export async function listActiveLists(listRootDir: string, listOrder?: string[]): Promise<{ id: string; filePath: string }[]> {
  await ensureStorageDirs(listRootDir)
  const entries = await fs.readdir(listRootDir, { withFileTypes: true })
  const out: { id: string; filePath: string }[] = []
  for (const e of entries) {
    if (!e.isFile()) continue
    const id = fileNameToListId(e.name)
    if (!id) continue
    out.push({ id, filePath: path.join(listRootDir, e.name) })
  }
  if (listOrder && listOrder.length > 0) {
    const orderMap = new Map(listOrder.map((id, idx) => [id, idx]))
    out.sort((a, b) => {
      const oa = orderMap.get(a.id)
      const ob = orderMap.get(b.id)
      if (oa !== undefined && ob !== undefined) return oa - ob
      if (oa !== undefined) return -1
      if (ob !== undefined) return 1
      return a.id.localeCompare(b.id, 'zh-Hans-CN')
    })
  } else {
    out.sort((a, b) => a.id.localeCompare(b.id, 'zh-Hans-CN'))
  }
  return out
}

export async function listArchivedLists(listRootDir: string): Promise<{ id: string; filePath: string }[]> {
  const dir = getArchiveDir(listRootDir)
  await ensureStorageDirs(listRootDir)
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const out: { id: string; filePath: string }[] = []
  for (const e of entries) {
    if (!e.isFile()) continue
    const id = fileNameToListId(e.name)
    if (!id) continue
    out.push({ id, filePath: path.join(dir, e.name) })
  }
  out.sort((a, b) => a.id.localeCompare(b.id, 'zh-Hans-CN'))
  return out
}

export async function readListFile(listRootDir: string, listId: string, archived: boolean): Promise<ListFile> {
  const filePath = path.join(archived ? getArchiveDir(listRootDir) : listRootDir, listIdToFileName(listId))
  const raw = await fs.readFile(filePath, 'utf-8')
  const parsed = parseMarkdownList(raw, listId)
  const stat = await fs.stat(filePath)
  return {
    id: listId,
    filePath,
    title: parsed.title,
    lines: parsed.lines,
    updatedAtMs: stat.mtimeMs
  }
}

export async function writeListFile(listRootDir: string, listId: string, title: string, lines: TaskLine[]): Promise<void> {
  await ensureStorageDirs(listRootDir)
  const filePath = path.join(listRootDir, listIdToFileName(listId))
  const tmpPath = `${filePath}.tmp`
  const markdown = serializeMarkdownList(title, lines)
  await fs.writeFile(tmpPath, markdown, 'utf-8')
  await fs.rename(tmpPath, filePath)
}

export async function createListFile(listRootDir: string, listId: string): Promise<void> {
  await writeListFile(listRootDir, listId, listId, [])
}

export async function renameListFile(listRootDir: string, fromId: string, toId: string): Promise<void> {
  await ensureStorageDirs(listRootDir)
  const fromPath = path.join(listRootDir, listIdToFileName(fromId))
  const toPath = path.join(listRootDir, listIdToFileName(toId))
  await fs.rename(fromPath, toPath)
  const list = await readListFile(listRootDir, toId, false)
  await writeListFile(listRootDir, toId, toId, list.lines)
}

export async function deleteListFile(listRootDir: string, listId: string): Promise<void> {
  const filePath = path.join(listRootDir, listIdToFileName(listId))
  await shell.trashItem(filePath)
}

export async function archiveListFile(listRootDir: string, listId: string): Promise<void> {
  await ensureStorageDirs(listRootDir)
  const fromPath = path.join(listRootDir, listIdToFileName(listId))
  const toPath = path.join(getArchiveDir(listRootDir), listIdToFileName(listId))
  await fs.rename(fromPath, toPath)
}

export async function restoreListFile(listRootDir: string, listId: string): Promise<void> {
  await ensureStorageDirs(listRootDir)
  const fromPath = path.join(getArchiveDir(listRootDir), listIdToFileName(listId))
  const toPath = path.join(listRootDir, listIdToFileName(listId))
  await fs.rename(fromPath, toPath)
}

