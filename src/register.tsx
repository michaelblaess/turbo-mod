// The hooks of the mod. What they do lies in actions/, what they draw in widgets/.

import type { Register } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { FileEntry } from '../types'
import { PANE, PANE_TITLE } from './about'
import { textOf } from './actions/common'
import { checkFiles, MAX_FILES, noteShellChanges, pathOf, readShellPoint, SHELLS, WRITERS } from './actions/files'
import { keepUsage } from './actions/session'
import { TODO_INPUT } from './actions/todo'
import { splitPath } from './format'
import { pathKey } from './git'
import { start } from './start'
import { memory, NO_TODO, putFiles } from './state'
import { findLanguage } from './texts'
import { runTurbo } from './turbo'
import { drawDialog } from './widgets/dialog'
import { drawPane } from './widgets/pane'

const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)
const ready = atom({ plugin: 'turbo-mod', key: 'ready' } as const, false)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)

// The matchers spell their names out: Claude Code reads them from the source of this file, an imported
// constant shows up there as a question mark. They match PANE in about.ts and PICK_PANE in actions/commands.ts.
export const register: Register = (on, options) => {
  memory.optionLanguage = findLanguage(textOf(options.language)) ?? 'en'
  const editorName = splitPath(textOf(options.editor) || 'nvim').name.replace(/\.exe$/i, '')

  on('session.start', async ($, e, next) => {
    await start($, options)
    // Opened unasked, the pane only appears from 144 columns on, below that via /turbo
    void $.ui.open({ id: PANE, title: PANE_TITLE })

    return next(e)
  })

  on('command.run', { command: 'turbo' }, ($, e) => runTurbo($, e, options))

  on('ui.focus', { component: 'Pane', requestId: 'turbo-mod' }, async ($, e, next) => {
    const result = await next(e)
    // The ring left the text field, by Esc or by a click elsewhere: the field closes unsaved
    if (e.element !== TODO_INPUT && ((await read($, todo)) ?? NO_TODO).editing !== -2) {
      await update($, todo, now => ({ ...now, editing: -2 }))
    }

    return result
  })

  on('session.measure', async ($, e, next) => {
    await keepUsage($, e).catch(() => undefined)

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (SHELLS.includes(String(e.tool)) && !memory.isDemo) {
      const before = await readShellPoint($, e).catch(() => undefined)
      const ran = await next(e)
      if (ran.deny !== undefined) return ran

      if (before !== undefined) await noteShellChanges($, before).catch(() => undefined)
      await checkFiles($).catch(() => undefined)

      return ran
    }

    const path = WRITERS.includes(String(e.tool)) ? pathOf(e) : undefined
    if (path === undefined || memory.isDemo) return next(e)

    // Check before writing whether the file already existed: new or changed
    const before = await $.fs.stat(path).catch(() => undefined)
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const after = await $.fs.stat(path).catch(() => undefined)
    if (after === undefined || after.kind !== 'file') return ran

    await putFiles($, list => {
      const key = pathKey(path)
      const known = list.find(one => pathKey(one.path) === key)
      const entry: FileEntry = {
        path: known?.path ?? path,
        size: after.size,
        mtimeMs: after.mtimeMs,
        isNew: known !== undefined ? known.isNew : before === undefined || before.kind !== 'file',
        writes: (known?.writes ?? 0) + 1,
        no: known?.no ?? list.reduce((highest, one) => Math.max(highest, one.no), 0) + 1,
      }

      return [entry, ...list.filter(one => pathKey(one.path) !== key)].slice(0, MAX_FILES)
    })
    // The written file is on top, so the list goes back to the first page
    await update($, filePage, () => 0)

    return ran
  })

  on('ui.render', { component: 'Pane', requestId: 'turbo-mod' }, async ($, e) => {
    // Nothing may be written while rendering, so the start runs right after
    if (!memory.isStarted || (await read($, ready)) !== true) {
      $.clock.after(1, () => {
        void start($, options).catch(() => undefined)
      })
    }

    return drawPane($, e, editorName)
  })

  on('ui.render', { component: 'Pane', requestId: 'turbo-befehle' }, ($, e) => drawDialog($, e))
}
