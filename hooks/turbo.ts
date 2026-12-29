// The command /turbo.

import type { EngineInterface, PluginOptions } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { PANE, PANE_TITLE, TITLE, VERSION } from './about'
import { openCommandDialog } from './actions/commands'
import { isPaneUp, languageNow } from './actions/common'
import { toggleDemo } from './actions/demo'
import { setFeed } from './actions/feed'
import { setLanguage } from './actions/look'
import { addReposRoot, refreshRepos, rootsOf, setReposRoots } from './actions/repos'
import { copyTodos, exportTodos, readTodos, setTodoPath, writeTodos } from './actions/todo'
import { isClean } from './git'
import { start } from './start'
import { FIRST_FOLDED, memory, NO_FEED, NO_FILES, NO_REPOS, NO_TODO } from './state'
import { findLanguage, textsFor } from './texts'
import { findTheme, STANDARD, themeNames } from './theme'
import { addTodo, dayStamp } from './todo'

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const title = atom({ plugin: 'turbo-mod', key: 'title' } as const, TITLE)
const ticketUrl = atom({ plugin: 'turbo-mod', key: 'ticketUrl' } as const, '')
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)

// Share of the terminal width the pane gets (Claude 80 %, pane 20 %)
const SHARE = 0.2

const MIN_COLUMNS = 30

const wantedColumns = (terminalColumns: number): number => Math.max(MIN_COLUMNS, Math.round(terminalColumns * SHARE))

/** Answers one call of /turbo. Without words it shows or hides the pane. */
export async function runTurbo(
  $: EngineInterface,
  e: { args: string; presentation: { columns: number } },
  options: PluginOptions,
): Promise<{ text: string }> {
  await start($, options)
  const t = textsFor(await languageNow($))
  const args = e.args.trim()
  const verb = (args.split(/\s+/)[0] ?? '').toLowerCase()
  const argument = args.slice(verb.length).trim()

  if (verb === '') {
    if (await isPaneUp($)) {
      await $.ui.close({ id: PANE })

      return { text: t.hidden }
    }

    await $.ui.open({ id: PANE, title: PANE_TITLE, columns: wantedColumns(e.presentation.columns) })

    return { text: t.shown(VERSION) }
  }

  if (verb === 'befehle' || verb === 'commands') {
    const opened = await openCommandDialog($)

    return { text: opened.isPlaced ? t.pickOpened(opened.count) : t.pickNotPlaced(opened.reason) }
  }

  if (verb === 'demo') {
    return { text: (await toggleDemo($)) ? t.demoOn : t.demoOff }
  }

  if (verb === 'leeren' || verb === 'clear') {
    await update($, files, () => [])

    return { text: t.cleared }
  }

  if (verb === 'effekt' || verb === 'effect') {
    memory.isTitleLooping = !memory.isTitleLooping
    await $.store.set('effect', memory.isTitleLooping ? 'an' : 'aus')
    await update($, title, () => TITLE)

    return { text: memory.isTitleLooping ? t.effectOn : t.effectOff }
  }

  if (verb === 'theme' || verb === 'farben' || verb === 'colors') {
    if (argument.length === 0) return { text: t.themeList(themeNames().join(', ')) }

    const found = findTheme(argument)
    if (found === undefined) return { text: t.themeUnknown(argument) }

    await update($, theme, () => found)
    await $.store.set('theme', found)

    return { text: t.themeSet(found) }
  }

  if (verb === 'sprache' || verb === 'lang' || verb === 'language') {
    const found = findLanguage(argument)
    if (found === undefined) return { text: t.languageUnknown(argument) }

    await setLanguage($, found)

    return { text: textsFor(found).languageSet }
  }

  if (verb === 'feed') {
    if (argument.length === 0) {
      const now = ((await read($, feed)) ?? NO_FEED).command

      return { text: now.length > 0 ? t.feedSet(now) : t.feedNone }
    }

    if (memory.isDemo) return { text: t.demoOn }

    if (argument === 'aus' || argument === 'off') {
      await setFeed($, '')

      return { text: t.feedOff }
    }

    await setFeed($, argument)
    const after = (await read($, feed)) ?? NO_FEED
    const note = t.feedNotes[after.note] ?? after.note

    return { text: note.length > 0 ? note : t.feedSet(argument) }
  }

  if (verb === 'ticket') {
    if (argument.length === 0) {
      const now = await read($, ticketUrl)

      return { text: now.length > 0 ? t.ticketSet(now) : t.ticketNone }
    }

    await update($, ticketUrl, () => argument)
    await $.store.set('ticketUrl', argument)

    return { text: t.ticketSet(argument) }
  }

  if (verb === 'todo') {
    const state = (await read($, todo)) ?? NO_TODO
    const file = /^(datei|file)(?:\s+(.+))?$/i.exec(argument)
    if (file !== null) {
      const path = (file[2] ?? '').trim()
      if (path.length === 0) return { text: t.todoFile(state.path) }
      if (memory.isDemo) return { text: t.demoOn }

      return { text: (await setTodoPath($, path)) ? t.todoFileSet(path) : t.todoInRepo(path) }
    }

    if (memory.isDemo) return { text: t.demoOn }
    if (state.note === 'in-repo') return { text: t.todoInRepo(state.path) }
    // Only the bare word counts, a task that starts with it is still a task
    if (/^(kopieren|copy)$/i.test(argument)) return { text: await copyTodos($) }
    if (/^export$/i.test(argument)) return { text: await exportTodos($) }

    await update($, collapsed, now => ({ ...now, todo: false }))
    if (argument.length === 0) {
      await readTodos($)
      const list = ((await read($, todo)) ?? NO_TODO).list

      return { text: t.todoCount(list.filter(one => !one.isDone).length) }
    }

    const day = dayStamp(await $.clock.now())

    return {
      text: (await writeTodos($, content => addTodo(content, argument, day))) ? t.todoAdded(argument) : t.todoFailed,
    }
  }

  if (verb === 'repos') {
    // The sample folder is not real, nothing of it may be kept
    if (memory.isDemo) return { text: t.demoOn }

    const roots = rootsOf(await read($, repos))
    const removal = /^(remove|entfernen)\s+(.+)$/i.exec(argument)
    if (removal !== null) {
      const root = (removal[2] ?? '').trim()
      if (!roots.includes(root)) return { text: t.rootUnknown(root) }

      await setReposRoots(
        $,
        roots.filter(one => one !== root),
      )

      return { text: t.rootRemoved(root) }
    }

    if (argument.length === 0 && roots.length === 0) return { text: t.rootMissing }

    if (argument.length > 0) await addReposRoot($, argument)
    else await refreshRepos($)
    const after = await read($, repos)
    const dirty = after.list.filter(one => !isClean(one)).length

    return { text: t.notes[after.note] ?? t.reposResult(after.list.length, rootsOf(after).join(', '), dirty) }
  }

  return { text: t.help }
}
