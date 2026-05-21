import React, { useEffect, useMemo, useRef, useState } from 'react'
import { IconCheck, IconClose, IconEdit, IconMenu, IconMinimize, IconPin, IconSettings, IconSparkle, IconTop } from '@renderer/ui/icons'

type TaskLine =
  | { kind: 'task'; text: string; done: boolean }
  | { kind: 'note'; text: string }

type ListSummary = { id: string; title: string }
type ListDetail = { id: string; title: string; lines: TaskLine[] }

type SettingsSnapshot = {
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

type MenuState =
  | null
  | {
      x: number
      y: number
      target: { kind: 'blank' } | { kind: 'list'; listId: string }
    }

export function App() {
  const [booted, setBooted] = useState(false)
  const [settings, setSettings] = useState<SettingsSnapshot | null>(null)
  const [lists, setLists] = useState<ListSummary[]>([])
  const [archived, setArchived] = useState<ListSummary[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [menu, setMenu] = useState<MenuState>(null)
  const [activeDetail, setActiveDetail] = useState<ListDetail | null>(null)
  const [addText, setAddText] = useState('')
  const [editingTaskIndex, setEditingTaskIndex] = useState<number | null>(null)
  const [editTaskValue, setEditTaskValue] = useState('')
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleEditValue, setTitleEditValue] = useState('')
  const [addingInline, setAddingInline] = useState(false)
  const [inlineAddText, setInlineAddText] = useState('')
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const [listDragIdx, setListDragIdx] = useState<number | null>(null)
  const [listDragOverIdx, setListDragOverIdx] = useState<number | null>(null)
  const [celebrationOpen, setCelebrationOpen] = useState(false)
  const [shortcutCapture, setShortcutCapture] = useState<null | { title: string; current: string; onConfirm: (v: string) => void }>(null)
  const [prompt, setPrompt] = useState<null | { title: string; initial: string; confirmText: string; onConfirm: (v: string) => void }>(
    null
  )
  const [confirm, setConfirm] = useState<null | { title: string; message: string; danger?: boolean; onConfirm: () => void }>(null)
  const themeStyleRef = useRef<HTMLStyleElement | null>(null)
  const addInputRef = useRef<HTMLInputElement | null>(null)
  const editTaskRef = useRef<HTMLInputElement | null>(null)
  const editTitleRef = useRef<HTMLInputElement | null>(null)
  const inlineAddRef = useRef<HTMLInputElement | null>(null)

  const activeId = settings?.currentListId ?? null

  const undoneCount = useMemo(() => {
    if (!activeDetail) return 0
    return activeDetail.lines.filter((l) => l.kind === 'task' && !l.done).length
  }, [activeDetail])

  const titleText = useMemo(() => {
    if (!activeDetail) return '轻办'
    return activeDetail.title
  }, [activeDetail])

  const countText = useMemo(() => {
    if (!activeDetail) return '没有待办'
    if (undoneCount === 0) return '没有待办'
    return `${undoneCount} 条待办`
  }, [activeDetail, undoneCount])

  async function applyTheme(theme: string) {
    const css = await window.qbtodo.getThemeCss(theme)
    const el = themeStyleRef.current ?? document.createElement('style')
    themeStyleRef.current = el
    el.setAttribute('id', 'qb-theme')
    el.textContent = css
    if (!el.parentNode) document.head.appendChild(el)
  }

  async function reloadBootstrap() {
    const data = await window.qbtodo.getBootstrap()
    setSettings(data.settings)
    setLists(data.lists)
    setArchived(data.archived)
    if (data.settings.theme) await applyTheme(data.settings.theme)
    const nextActive =
      data.settings.currentListId && data.lists.some((l) => l.id === data.settings.currentListId)
        ? data.settings.currentListId
        : data.lists[0]?.id ?? null
    if (nextActive !== data.settings.currentListId) {
      await window.qbtodo.setCurrentList(nextActive)
      setSettings((s) => (s ? { ...s, currentListId: nextActive } : s))
    }
    if (nextActive) {
      const detail = await window.qbtodo.readList(nextActive, false)
      setActiveDetail(detail)
    } else {
      setActiveDetail(null)
    }
  }

  useEffect(() => {
    reloadBootstrap()
      .then(() => setBooted(true))
      .catch(() => setBooted(true))
    const off = window.qbtodo.onListsChanged(() => {
      reloadBootstrap()
    })
    const offReorder = window.qbtodo.onReorderDone((detail) => {
      setActiveDetail(detail)
    })
    return () => { off(); offReorder() }
  }, [])

  useEffect(() => {
    if (!booted) return
    if (!activeId) return
    window.qbtodo.readList(activeId, false).then(setActiveDetail).catch(() => {})
  }, [activeId, booted])

  useEffect(() => {
    function onDocClick() {
      setMenu(null)
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [])

  useEffect(() => {
    if (editingTaskIndex !== null) {
      requestAnimationFrame(() => editTaskRef.current?.focus())
    }
  }, [editingTaskIndex])

  useEffect(() => {
    if (editingTitle) {
      requestAnimationFrame(() => editTitleRef.current?.focus())
    }
  }, [editingTitle])

  useEffect(() => {
    if (addingInline) {
      requestAnimationFrame(() => inlineAddRef.current?.focus())
    }
  }, [addingInline])

  async function selectList(listId: string) {
    setSettingsOpen(false)
    setEditingTaskIndex(null)
    setAddingInline(false)
    await window.qbtodo.setCurrentList(listId)
    setSettings((s) => (s ? { ...s, currentListId: listId } : s))
    const detail = await window.qbtodo.readList(listId, false)
    setActiveDetail(detail)
  }

  async function createListFlow() {
    setPrompt({
      title: '新建清单',
      initial: '',
      confirmText: '创建',
      onConfirm: async (v) => {
        const id = v.trim()
        if (!id) return
        await window.qbtodo.createList(id)
        await selectList(id)
      }
    })
  }

  async function renameListFlow(listId: string) {
    setPrompt({
      title: '重命名清单',
      initial: listId,
      confirmText: '保存',
      onConfirm: async (v) => {
        const to = v.trim()
        if (!to || to === listId) return
        await window.qbtodo.renameList(listId, to)
        await selectList(to)
      }
    })
  }

  async function deleteListFlow(listId: string) {
    setConfirm({
      title: '删除清单',
      message: `确定要删除「${listId}」吗？将移入回收站。`,
      danger: true,
      onConfirm: async () => {
        await window.qbtodo.deleteList(listId)
      }
    })
  }

  async function archiveListFlow(listId: string) {
    await window.qbtodo.archiveList(listId)
  }

  async function markAllDoneFlow(listId: string) {
    const next = await window.qbtodo.markAllDone(listId)
    setActiveDetail(next)
  }

  async function toggleTask(index: number) {
    if (!activeId) return
    const next = await window.qbtodo.toggleTask(activeId, index)
    setActiveDetail(next)
  }

  function startEditTask(index: number, text: string) {
    setEditingTaskIndex(index)
    setEditTaskValue(text)
    setAddingInline(false)
  }

  async function commitEditTask() {
    if (editingTaskIndex === null || !activeId) return
    const newText = editTaskValue.trim()
    const idx = editingTaskIndex
    setEditingTaskIndex(null)
    if (newText.length === 0) return
    const next = await window.qbtodo.editTaskText(activeId, idx, newText)
    setActiveDetail(next)
  }

  function startEditTitle() {
    if (!activeDetail) return
    setEditingTitle(true)
    setTitleEditValue(activeDetail.title)
  }

  async function commitEditTitle() {
    if (!activeId || !activeDetail) return
    const newTitle = titleEditValue.trim()
    setEditingTitle(false)
    if (!newTitle || newTitle === activeDetail.title) return
    await window.qbtodo.renameList(activeId, newTitle)
    const detail = await window.qbtodo.readList(newTitle, false)
    setActiveDetail(detail)
    setSettings((s) => (s ? { ...s, currentListId: newTitle } : s))
  }

  function startInlineAdd() {
    setAddingInline(true)
    setInlineAddText('')
    setEditingTaskIndex(null)
  }

  async function commitInlineAdd() {
    if (!activeId) return
    const t = inlineAddText.trim()
    if (!t) {
      setAddingInline(false)
      return
    }
    setInlineAddText('')
    const next = await window.qbtodo.addTask(activeId, t)
    setActiveDetail(next)
    requestAnimationFrame(() => inlineAddRef.current?.focus())
  }

  async function addTask() {
    if (!activeId) return
    const t = addText.trim()
    if (!t) return
    setAddText('')
    const next = await window.qbtodo.addTask(activeId, t)
    setActiveDetail(next)
    requestAnimationFrame(() => addInputRef.current?.focus())
  }

  async function toggleCollapsed() {
    if (!settings) return
    const next = !settings.collapsed
    // 先改窗口尺寸，再改 React 状态，避免 UI 在旧尺寸的窗口中闪现
    await window.qbtodo.setCollapsed(next)
    if (!next) {
      setDrawerOpen(false)
      setSettingsOpen(false)
      setEditingTaskIndex(null)
      setEditingTitle(false)
      setAddingInline(false)
    }
    setSettings({ ...settings, collapsed: next })
  }

  async function toggleTopmost() {
    if (!settings) return
    const next = !settings.topmost
    setSettings({ ...settings, topmost: next })
    await window.qbtodo.setTopmost(next)
  }

  async function togglePinned() {
    if (!settings) return
    const next = !settings.pinnedToDesktop
    const nextTopmost = next && settings.topmost ? false : settings.topmost
    setSettings({ ...settings, pinnedToDesktop: next, topmost: nextTopmost })
    await window.qbtodo.setPinned(next)
    if (next && settings.topmost) await window.qbtodo.setTopmost(false)
  }

  async function changeTheme(theme: string) {
    if (!settings) return
    setSettings({ ...settings, theme })
    await applyTheme(theme)
    await window.qbtodo.setTheme(theme)
  }

  async function toggleGlass() {
    if (!settings) return
    const next = !settings.glassEnabled
    setSettings({ ...settings, glassEnabled: next })
    await window.qbtodo.setGlassEnabled(next)
  }

  async function toggleAnimation() {
    if (!settings) return
    const next = !settings.animationEnabled
    setSettings({ ...settings, animationEnabled: next })
    await window.qbtodo.setAnimationEnabled(next)
  }

  // 清单目录固定位于安装目录下 user-data/，不再开放修改入口
  // async function changeListRootDir() {
  //   const newDir = await window.qbtodo.pickListRootDir()
  //   if (settings && newDir !== settings.listRootDir) {
  //     setSettings({ ...settings, listRootDir: newDir })
  //   }
  // }

  async function bindShortcut() {
    setShortcutCapture({
      title: '按下快捷键组合',
      current: settings?.shortcut ?? 'Alt+Q',
      onConfirm: async (sc) => {
        if (!sc) return
        if (settings) {
          setSettings({ ...settings, shortcut: sc })
          await window.qbtodo.setShortcut(sc)
        }
      }
    })
  }

  function handleDragStart(e: React.DragEvent, index: number) {
    if (editingTaskIndex !== null || addingInline) return
    const line = activeDetail?.lines[index]
    if (!line || line.kind !== 'task') return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(index))
    setDragIdx(index)
  }

  function handleDragOver(e: React.DragEvent, index: number) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverIdx(index)
  }

  function handleDragLeave() {
    setDragOverIdx(null)
  }

  async function handleDrop(e: React.DragEvent, targetIndex: number) {
    e.preventDefault()
    const sourceIdx = dragIdx
    setDragIdx(null)
    setDragOverIdx(null)
    if (sourceIdx === null || !activeId || sourceIdx === targetIndex) return
    const line = activeDetail?.lines[sourceIdx]
    if (!line || line.kind !== 'task') return
    await window.qbtodo.reorderTasks(activeId, sourceIdx, targetIndex)
  }

  function handleListDragStart(e: React.DragEvent, index: number) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(index))
    setListDragIdx(index)
  }

  function handleListDragOver(e: React.DragEvent, index: number) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setListDragOverIdx(index)
  }

  function handleListDragLeave() {
    setListDragOverIdx(null)
  }

  async function handleListDrop(e: React.DragEvent, targetIndex: number) {
    e.preventDefault()
    const sourceIdx = listDragIdx
    setListDragIdx(null)
    setListDragOverIdx(null)
    if (sourceIdx === null || sourceIdx === targetIndex) return
    await window.qbtodo.reorderLists(sourceIdx, targetIndex)
  }

  const windowClass = `qb-window ${settings?.glassEnabled ? 'glass' : ''}`

  return (
    <div
      className={windowClass}
      onContextMenu={(e) => {
        if (!drawerOpen) return
        e.preventDefault()
        setMenu({ x: e.clientX, y: e.clientY, target: { kind: 'blank' } })
      }}
    >
      <div className="qb-titlebar" onClick={() => setSettingsOpen(false)}>
        <button className={`btn ${drawerOpen ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); settings && !settings.collapsed && setDrawerOpen((v) => !v) }} title="清单">
          <IconMenu />
        </button>
        <button
          className={`btn ${settingsOpen ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            if (!settings) return
            if (settings.collapsed) toggleCollapsed()
            else setSettingsOpen((v) => !v)
            setDrawerOpen(false)
          }}
          title="设置"
        >
          <IconSettings />
        </button>
        <button className={`btn ${settings?.pinnedToDesktop ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); togglePinned() }} title="固定到桌面">
          <IconPin />
        </button>
        <button className={`btn ${settings?.topmost ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); toggleTopmost() }} title="置顶">
          <IconTop />
        </button>
        <div className="qb-title">{titleText}</div>
        <div className="chip" onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); toggleCollapsed() }} title="折叠/展开">
          <strong>{countText}</strong>
        </div>
        <button className="btn" onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); window.qbtodo.minimizeToTray() }} title="最小化到托盘">
          <IconMinimize />
        </button>
        <button className="btn danger" onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); window.qbtodo.requestQuit() }} title="退出">
          <IconClose />
        </button>
      </div>

      <div className="qb-body" onClick={() => setSettingsOpen(false)}>
        {!settings?.collapsed && drawerOpen ? (
          <div
            className="drawer"
            onContextMenu={(e) => {
              e.preventDefault()
              setMenu({ x: e.clientX, y: e.clientY, target: { kind: 'blank' } })
            }}
          >
            <div className="drawer-title">清单列表</div>
            <div className="drawer-scroll">
               {lists.map((l, i) => (
                <div
                  key={l.id}
                  className={`list-item ${l.id === activeId ? 'active' : ''}${listDragIdx === i ? ' dragging' : ''}${listDragOverIdx === i ? ' drag-over' : ''}`}
                  draggable
                  onClick={() => selectList(l.id)}
                  onDragStart={(e) => handleListDragStart(e, i)}
                  onDragOver={(e) => handleListDragOver(e, i)}
                  onDragLeave={handleListDragLeave}
                  onDrop={(e) => handleListDrop(e, i)}
                  onDragEnd={() => { setListDragIdx(null); setListDragOverIdx(null) }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setMenu({ x: e.clientX, y: e.clientY, target: { kind: 'list', listId: l.id } })
                  }}
                >
                  <div className="dot" />
                  <div className="list-text">
                    <div className="list-name">{l.id}</div>
                    <div className="list-sub">{l.title}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="drawer-footer">
              <div className="panel-sub" style={{ padding: '0 8px' }}>
                右键新建/管理
              </div>
            </div>
          </div>
        ) : null}

        {!settings?.collapsed ? (
          <div className="content" onClick={() => setSettingsOpen(false)}>
            {settingsOpen && settings ? (
              <div className="panel" onClick={(e) => e.stopPropagation()}>
                <div
                  className="panel-row"
                  onClick={async () => {
                    await window.qbtodo.saveNow()
                    setSettingsOpen(false)
                  }}
                >
                  <div>
                    <div className="panel-label">立即保存</div>
                    <div className="panel-sub">写入清单与配置</div>
                  </div>
                  <div className="btn" style={{ width: 34, height: 30 }}>
                    <IconCheck size={16} />
                  </div>
                </div>
                <div className="panel-row">
                  <div>
                    <div className="panel-label">主题</div>
                    <div className="panel-sub">{settings.theme}</div>
                  </div>
                  <ThemeSelect value={settings.theme} onChange={changeTheme} />
                </div>
                <div className="panel-row" onClick={toggleGlass}>
                  <div>
                    <div className="panel-label">玻璃效果</div>
                    <div className="panel-sub">{settings.glassEnabled ? '开启' : '关闭'}</div>
                  </div>
                  <div className={`switch ${settings.glassEnabled ? 'on' : ''}`} />
                </div>
                <div className="panel-row" onClick={toggleAnimation}>
                  <div>
                    <div className="panel-label">折叠动画</div>
                    <div className="panel-sub">{settings.animationEnabled ? '开启' : '关闭'}</div>
                  </div>
                  <div className={`switch ${settings.animationEnabled ? 'on' : ''}`} />
                </div>
                <div
                  className="panel-row"
                  onClick={bindShortcut}
                >
                  <div>
                    <div className="panel-label">快捷键</div>
                    <div className="panel-sub">{settings.shortcut}</div>
                  </div>
                  <div className="btn" style={{ width: 34, height: 30 }}>
                    <IconEdit size={16} />
                  </div>
                </div>
                <div
                  className="panel-row"
                  onClick={() => {
                    setArchiveOpen(true)
                    setSettingsOpen(false)
                  }}
                >
                  <div>
                    <div className="panel-label">归档库</div>
                    <div className="panel-sub">查看与恢复归档清单</div>
                  </div>
                  <div className="btn" style={{ width: 34, height: 30 }}>
                    <IconMenu size={16} />
                  </div>
                </div>
                <div className="panel-row">
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div className="panel-label">清单目录</div>
                    <div className="panel-sub" style={{ wordBreak: 'break-all' }}>{settings.listRootDir}</div>
                  </div>
                  {/* <div className="btn" style={{ width: 34, height: 30, flexShrink: 0 }} onClick={changeListRootDir}>
                     <IconEdit size={16} />
                  </div> */}
                </div>
                {settings.usedFallbackDir ? (
                  <div className="panel-sub" style={{ padding: '0 8px 4px 8px' }}>
                    已切换到可写目录
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="content-inner">
              <div className="header-row">
                <button
                  className="sparkle-btn"
                  onClick={() => {
                    if (activeId) setCelebrationOpen(true)
                  }}
                  title="全部标记为已完成"
                >
                  <IconSparkle size={20} />
                </button>
                {editingTitle ? (
                  <input
                    ref={editTitleRef}
                    className="input title-input"
                    value={titleEditValue}
                    onChange={(e) => setTitleEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEditTitle()
                      if (e.key === 'Escape') setEditingTitle(false)
                    }}
                    onBlur={() => commitEditTitle()}
                  />
                ) : (
                  <div className="big-title clickable" onClick={startEditTitle} title="点击编辑标题">
                    {activeDetail?.title ?? '还没有清单'}
                  </div>
                )}
              </div>

              <div className="content-scroll" onKeyDown={(e) => {
                if (e.key === 'Enter' && editingTaskIndex === null && !addingInline && activeId) {
                  e.preventDefault()
                  startInlineAdd()
                }
              }}>
                {activeDetail?.lines.map((l, i) => {
                  if (l.kind === 'task') {
                    const isEditing = editingTaskIndex === i
                    const isDragging = dragIdx === i
                    const isOver = dragOverIdx === i
                    return (
                      <div
                        className={`task-row${isDragging ? ' dragging' : ''}${isOver ? ' drag-over' : ''}`}
                        key={i}
                        draggable={!isEditing && !addingInline}
                        onDragStart={(e) => handleDragStart(e, i)}
                        onDragOver={(e) => handleDragOver(e, i)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, i)}
                        onDragEnd={() => { setDragIdx(null); setDragOverIdx(null) }}
                      >
                        <div className={`chk ${l.done ? 'checked' : ''}`} onClick={() => toggleTask(i)}>
                          {l.done ? <IconCheck /> : null}
                        </div>
                        {isEditing ? (
                          <input
                            ref={editTaskRef}
                            className="input task-input"
                            value={editTaskValue}
                            onChange={(e) => setEditTaskValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEditTask()
                              if (e.key === 'Escape') setEditingTaskIndex(null)
                            }}
                            onBlur={() => commitEditTask()}
                          />
                        ) : (
                          <div
                            className={`task-text ${l.done ? 'done' : ''}`}
                            onDoubleClick={() => startEditTask(i, l.text)}
                            title="双击编辑，拖拽排序"
                          >
                            {l.text}
                          </div>
                        )}
                      </div>
                    )
                  }
                  return (
                    <div className="note" key={i}>
                      {l.text}
                    </div>
                  )
                })}

                {addingInline ? (
                  <div className="task-row">
                    <div className="chk" style={{ visibility: 'hidden' }} />
                    <input
                      ref={inlineAddRef}
                      className="input task-input"
                      placeholder="新待办…"
                      value={inlineAddText}
                      onChange={(e) => setInlineAddText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitInlineAdd()
                        if (e.key === 'Escape') setAddingInline(false)
                      }}
                      onBlur={() => {
                        if (!inlineAddText.trim()) setAddingInline(false)
                      }}
                    />
                  </div>
                ) : null}
              </div>

              <div className="add-bar">
                <input
                  ref={addInputRef}
                  className="input"
                  placeholder={activeId ? '添加一个待办…' : '先新建一个清单…'}
                  value={addText}
                  onChange={(e) => setAddText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addTask()
                  }}
                  disabled={!activeId}
                />
                <button className="fab" onClick={addTask} disabled={!activeId || addText.trim().length === 0}>
                  +
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {menu ? (
        <div
          className="menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          {menu.target.kind === 'blank' ? (
            <div className="menu-item" onClick={() => (setMenu(null), createListFlow())}>
              新建清单
            </div>
          ) : (
            <>
              <div className="menu-item" onClick={() => (setMenu(null), createListFlow())}>
                新建清单
              </div>
              <div className="menu-item" onClick={() => (setMenu(null), renameListFlow(menu.target.listId))}>
                重命名
              </div>
              <div className="menu-item" onClick={() => (setMenu(null), archiveListFlow(menu.target.listId))}>
                归档
              </div>
              <div className="menu-item" onClick={() => (setMenu(null), markAllDoneFlow(menu.target.listId))}>
                已完成（全部标记）
              </div>
              <div className="menu-item danger" onClick={() => (setMenu(null), deleteListFlow(menu.target.listId))}>
                删除
              </div>
            </>
          )}
        </div>
      ) : null}

      {prompt ? (
        <PromptModal
          title={prompt.title}
          initial={prompt.initial}
          confirmText={prompt.confirmText}
          onCancel={() => setPrompt(null)}
          onConfirm={async (v) => {
            await prompt.onConfirm(v)
            setPrompt(null)
          }}
        />
      ) : null}

      {shortcutCapture ? (
        <ShortcutCaptureModal
          title={shortcutCapture.title}
          current={shortcutCapture.current}
          onCancel={() => setShortcutCapture(null)}
          onConfirm={(v) => {
            shortcutCapture.onConfirm(v)
            setShortcutCapture(null)
          }}
        />
      ) : null}

      {celebrationOpen ? (
        <CelebrationModal
          onReally={async () => {
            setCelebrationOpen(false)
            if (activeId) {
              const next = await window.qbtodo.markAllDone(activeId)
              setActiveDetail(next)
            }
          }}
          onJoke={() => setCelebrationOpen(false)}
        />
      ) : null}

      {confirm ? (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          danger={confirm.danger}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await confirm.onConfirm()
            setConfirm(null)
          }}
        />
      ) : null}

      {archiveOpen ? (
        <ArchiveModal
          archived={archived}
          onClose={() => setArchiveOpen(false)}
          onRestore={async (id) => {
            await window.qbtodo.restoreList(id)
          }}
          onView={async (id) => {
            const detail = await window.qbtodo.readList(id, true)
            setConfirm({
              title: `归档预览：${detail.title}`,
              message: renderPreview(detail),
              onConfirm: () => {},
              danger: false
            })
          }}
        />
      ) : null}
    </div>
  )
}

function ThemeSelect(props: { value: string; onChange: (v: string) => void }) {
  const [themes, setThemes] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    window.qbtodo.getThemes().then(setThemes).catch(() => {})
  }, [])
  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [open])
  return (
    <div className="custom-select" ref={ref}>
      <div className="custom-select-trigger" onClick={() => setOpen((v) => !v)}>
        <span>{props.value}</span>
        <svg className="custom-select-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none">
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {open ? (
        <div className="custom-select-drop">
          {themes.map((t) => (
            <div
              key={t}
              className={`custom-select-opt ${t === props.value ? 'active' : ''}`}
              onClick={() => {
                props.onChange(t)
                setOpen(false)
              }}
            >
              {t}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function PromptModal(props: {
  title: string
  initial: string
  confirmText: string
  onCancel: () => void
  onConfirm: (v: string) => void
}) {
  const [value, setValue] = useState(props.initial)
  const ref = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    requestAnimationFrame(() => ref.current?.focus())
  }, [])
  return (
    <div className="overlay" style={{ zIndex: 70 }} onClick={props.onCancel}>
      <div className="modal prompt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">{props.title}</div>
        <input
          ref={ref}
          className="input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') props.onConfirm(value)
          }}
        />
        <div className="modal-actions centered">
          <button className="btn-wide" onClick={props.onCancel}>
            取消
          </button>
          <button className="btn-wide primary" onClick={() => props.onConfirm(value)}>
            {props.confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

function ConfirmModal(props: {
  title: string
  message: string
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="overlay" style={{ zIndex: 70 }} onClick={props.onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">{props.title}</div>
        <div className="note" style={{ maxHeight: '48vh', overflow: 'auto', userSelect: 'text' }}>
          {props.message}
        </div>
        <div className="modal-actions">
          <button className="btn-wide" onClick={props.onCancel}>
            取消
          </button>
          <button className={`btn-wide ${props.danger ? 'danger' : 'primary'}`} onClick={props.onConfirm}>
            确认
          </button>
        </div>
      </div>
    </div>
  )
}

function CelebrationModal(props: { onReally: () => void; onJoke: () => void }) {
  return (
    <div className="overlay" style={{ zIndex: 70 }} onClick={props.onJoke}>
      <div className="modal celebration" onClick={(e) => e.stopPropagation()}>
        <div className="celebration-emoji">🎉</div>
        <div className="celebration-title">真的全部完成了吗！</div>
        <div className="celebration-sub">这么棒！！</div>
        <div className="celebration-actions">
          <button className="btn-wide celebration-really" onClick={props.onReally}>
            真的！！
          </button>
          <button className="btn-wide" onClick={props.onJoke}>
            骗你的
          </button>
        </div>
      </div>
    </div>
  )
}

function keyEventToShortcut(e: React.KeyboardEvent): string {
  const parts: string[] = []
  if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(key)) return ''
  parts.push(key)
  return parts.join('+')
}

function ShortcutCaptureModal(props: {
  title: string
  current: string
  onCancel: () => void
  onConfirm: (v: string) => void
}) {
  const [captured, setCaptured] = useState('')
  useEffect(() => {
    const t = setTimeout(() => {
      if (!captured && props.current) {
        setCaptured(props.current)
      }
    }, 80)
    return () => clearTimeout(t)
  }, [props.current])
  return (
    <div className="overlay" style={{ zIndex: 70 }} onClick={props.onCancel}>
      <div className="modal prompt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">{props.title}</div>
        <div
          className="shortcut-display"
          tabIndex={0}
          ref={(el) => el?.focus()}
          onKeyDown={(e) => {
            e.preventDefault()
            const sc = keyEventToShortcut(e)
            if (sc) setCaptured(sc)
          }}
          onKeyUp={(e) => {
            e.preventDefault()
          }}
        >
          {captured || '按下组合键…'}
        </div>
        <div className="modal-actions centered">
          <button className="btn-wide" onClick={props.onCancel}>取消</button>
          <button className={`btn-wide ${captured ? 'primary' : ''}`} onClick={() => captured && props.onConfirm(captured)} disabled={!captured}>
            确认
          </button>
        </div>
      </div>
    </div>
  )
}

function ArchiveModal(props: {
  archived: ListSummary[]
  onClose: () => void
  onRestore: (id: string) => void
  onView: (id: string) => void
}) {
  return (
    <div className="overlay" style={{ zIndex: 60 }} onClick={props.onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">归档库</div>
        <div style={{ maxHeight: '52vh', overflow: 'auto' }}>
          {props.archived.length === 0 ? (
            <div className="note">还没有归档清单</div>
          ) : (
            props.archived.map((l) => (
              <div key={l.id} className="panel-row">
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div className="panel-label" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {l.id}
                  </div>
                  <div className="panel-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {l.title}
                  </div>
                </div>
                <button className="btn-wide" onClick={() => props.onView(l.id)}>
                  查看
                </button>
                <button className="btn-wide primary" onClick={() => props.onRestore(l.id)}>
                  恢复
                </button>
              </div>
            ))
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-wide" onClick={props.onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}

function renderPreview(detail: ListDetail): string {
  const lines = detail.lines
    .map((l) => {
      if (l.kind === 'task') return `${l.done ? '[x]' : '[ ]'} ${l.text}`
      return l.text
    })
    .join('\n')
  return lines.trim().length === 0 ? '（空清单）' : lines
}
