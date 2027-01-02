// The TODO list: reading, writing, archiving and exporting its file.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { TodoItem } from '../../types'
import { PANE, PANE_TITLE } from '../about'
import { splitPath } from '../format'
import { copyTextArgv } from '../platform'
import { FIRST_FOLDED, memory, NO_HOST, NO_TODO } from '../state'
import { textsFor } from '../texts'
import {
  addTodo,
  archivePathOf,
  archiveTodos,
  changeTodo,
  clearDoneTodos,
  dayStamp,
  exportPathOf,
  parseTodos,
  todosAsJson,
  todosAsText,
} from '../todo'
import { languageNow, loadText, queued, RUN_TIMEOUT_MS, runHost } from './common'

const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)

// Key of the text field of the TODO list, there is never more than one
export const TODO_INPUT = 'todo:input'

// A second press on the same text within this time counts as a double click
const DOUBLE_PRESS_MS = 600

const inTodoQueue = queued()

/** True if the folder of the file belongs to a git repo. The tasks must never end up in a history. */
export async function isInRepo($: EngineInterface, path: string): Promise<boolean> {
  const dir = splitPath(path).dir
  if (dir.length === 0) return false

  const answer = await $.process
    .run(['git', '-C', dir, 'rev-parse', '--is-inside-work-tree'], { timeoutMs: RUN_TIMEOUT_MS })
    .then(result => result.stdout)
    .catch(() => '')

  return answer.trim() === 'true'
}

/** Reads the TODO list from its file. */
export async function readTodos($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return

  const content = await loadText($, state.path)
  const checkedAt = await $.clock.now()
  if (memory.isDemo) return

  await update($, todo, now => ({
    ...now,
    list: content === undefined ? [] : parseTodos(content),
    note: content === undefined ? 'unreadable' : '',
    checkedAt,
  }))
}

/** Reads the file, applies the change and writes it back. The file is read anew every time. */
export function writeTodos($: EngineInterface, change: (content: string) => string): Promise<boolean> {
  return inTodoQueue(() => writeTodosNow($, change))
}

/** The writing itself, only for work that already stands in the queue. */
async function writeTodosNow($: EngineInterface, change: (content: string) => string): Promise<boolean> {
  if (memory.isDemo) return false

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return false

  const content = await loadText($, state.path)
  if (content === undefined) {
    await update($, todo, now => ({ ...now, note: 'unreadable' }))

    return false
  }

  const next = change(content)
  const isWritten =
    next === content ||
    (await $.fs
      .write(state.path, next)
      .then(() => true)
      .catch(() => false))
  if (!isWritten) await update($, todo, now => ({ ...now, note: 'unreadable' }))
  else await readTodos($)

  return isWritten
}

/** Sets the file of the TODO list for this machine. A folder inside a git repo is refused. */
export async function setTodoPath($: EngineInterface, path: string): Promise<boolean> {
  if (await isInRepo($, path)) return false

  await $.store.set('todoPath', path)
  await update($, todo, now => ({ ...now, path, note: '', editing: -2 }))
  await update($, collapsed, now => ({ ...now, todo: false }))
  await readTodos($)

  return true
}

/** True on the second press on the same text in quick succession. The interface has no double click of its own. */
export async function isDoublePress($: EngineInterface, key: string): Promise<boolean> {
  const at = await $.clock.now()
  const isDouble = memory.lastTextPress.key === key && at - memory.lastTextPress.at <= DOUBLE_PRESS_MS
  memory.lastTextPress = isDouble ? { key: '', at: 0 } : { key, at }

  return isDouble
}

/** Shows the text field for a new task (-1) or for the task of a line, -2 hides it. */
export async function editTodo($: EngineInterface, line: number): Promise<void> {
  await update($, todo, now => ({ ...now, editing: line }))
  if (line === -2) return

  // A click on a button does not hand the keyboard to the pane, so the pane asks for it. The
  // field is drawn with the next rendering, the focus waits for it and tries once more if refused.
  await $.ui.open({ id: PANE, title: PANE_TITLE, focus: true }).catch(() => undefined)
  const toField = () => $.ui.focus({ requestId: PANE, key: TODO_INPUT }).catch(() => ({ deny: 'failed' }))
  const first = await toField()
  if ('deny' in first) {
    $.clock.after(60, () => {
      void toField()
    })
  }
}

/** Enter in the text field: a new task without `item`, otherwise the new text of that task. */
export async function saveTodo($: EngineInterface, item: TodoItem | undefined, value: string): Promise<void> {
  await update($, todo, now => ({ ...now, editing: -2 }))
  if (value.trim().length === 0) return

  const day = dayStamp(await $.clock.now())
  await writeTodos($, content =>
    item === undefined ? addTodo(content, value, day) : changeTodo(content, item, now => ({ ...now, text: value })),
  )
}

/** The list as it is in the file right now, `undefined` if there is none to work with. */
async function todosNow($: EngineInterface): Promise<{ path: string; items: TodoItem[] } | undefined> {
  if (memory.isDemo) return undefined

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return undefined

  const content = await loadText($, state.path)
  if (content === undefined) {
    await update($, todo, now => ({ ...now, note: 'unreadable' }))

    return undefined
  }

  return { path: state.path, items: parseTodos(content) }
}

/**
 * Moves the ticked off tasks into the archive next to the list. The list loses them only once the
 * archive is written, so a failed write loses nothing.
 */
export function archiveDoneTodos($: EngineInterface): Promise<boolean> {
  return inTodoQueue(() => archiveDoneTodosNow($))
}

async function archiveDoneTodosNow($: EngineInterface): Promise<boolean> {
  const now = await todosNow($)
  const done = now?.items.filter(one => one.isDone) ?? []
  if (now === undefined || done.length === 0) return false

  const archivePath = archivePathOf(now.path)
  const archive = await loadText($, archivePath)
  const day = dayStamp(await $.clock.now())
  const isArchived =
    archive !== undefined &&
    (await $.fs
      .write(archivePath, archiveTodos(archive, done, day))
      .then(() => true)
      .catch(() => false))
  if (!isArchived) {
    $.ui.toast(textsFor(await languageNow($)).todoArchiveFailed(archivePath))

    return false
  }

  return writeTodosNow($, content =>
    clearDoneTodos(
      content,
      done.map(one => one.text),
    ),
  )
}

/** Puts the open tasks on the clipboard and returns the message for it. */
export async function copyTodos($: EngineInterface): Promise<string> {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return memory.isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const open = now.items.filter(one => !one.isDone).length
  if (open === 0) return t.todoNothingOpen

  const hostInfo = await read($, host)

  return (await runHost($, copyTextArgv(hostInfo, todosAsText(now.items)), t.todoCopy)) ? t.todoCopied(open) : ''
}

/** Writes the whole list as JSON next to its file and returns the message for it. */
export async function exportTodos($: EngineInterface): Promise<string> {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return memory.isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const path = exportPathOf(now.path)
  const json = todosAsJson(now.items, now.path, new Date(await $.clock.now()).toISOString())
  const isWritten = await $.fs
    .write(path, json)
    .then(() => true)
    .catch(() => false)

  return isWritten ? t.todoExported(path, now.items.length) : t.todoExportFailed(path)
}
