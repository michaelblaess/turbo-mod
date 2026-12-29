import type { EngineInterface, PluginOptions, Register } from 'claude-code'
import { atom, read, update } from 'claude-code'

import type {
  FeedState,
  FileEntry,
  HostInfo,
  MusicState,
  RepoEntry,
  ReposState,
  TodoItem,
  TodoState,
  UsageState,
} from '../types'
import {
  buttonLines,
  type CommandEntry,
  commandsPathIn,
  countSlashCommands,
  filterCommands,
  formatCommandFile,
  historyPathIn,
  parseCommandFile,
  sortCommands,
  withPick,
} from './commands'
import { demoState } from './demo'
import type { EffectName } from './effects'
import { EFFECTS, effectFrame } from './effects'
import { parseFeed } from './feed'
import {
  barCells,
  dotsFor,
  fileHref,
  formatClock,
  formatDay,
  formatReset,
  formatSize,
  formatStamp,
  formatTokens,
  formatUsd,
  shortenDir,
  splitPath,
  ticketHref,
  ticketOf,
  workingLabel,
} from './format'
import type { ChangeEntry } from './git'
import {
  CHANGES_ARGV,
  diffArgv,
  FETCH_ARGV,
  GIT_ENV,
  isClean,
  PULL_ARGV,
  parseChanges,
  parseDiff,
  parseStatus,
  pathKey,
  repoCounts,
  repoPath,
  STATUS_ARGV,
  sortRepos,
  syncCandidates,
  TOP_HEAD_ARGV,
} from './git'
import {
  CHEAT_SHEET,
  CLAUDE_SHEET,
  copyFileArgv,
  copyTextArgv,
  detectHost,
  type HostCommand,
  isPath,
  joinPath,
  openDefaultArgv,
  openEditorArgv,
  pickFolderArgv,
  splitCommand,
  splitRoots,
  terminalActions,
  whereArgv,
} from './platform'
import type { MusicCommand } from './retroamp'
import { controlPathIn, formatPlayTime, isLive, parseNowPlaying, positionAt, statusPathIn, trackName } from './retroamp'
import type { Lang } from './texts'
import { findLanguage, LANGUAGES, textsFor } from './texts'
import { findTheme, lookFor, STANDARD, themeNames } from './theme'
import {
  addTodo,
  archivePathOf,
  archiveTodos,
  changeTodo,
  clearDoneTodos,
  dayStamp,
  exportPathOf,
  fitTodoText,
  parseTodos,
  sortTodos,
  todoPathIn,
  todosAsJson,
  todosAsText,
} from './todo'

// Must match the version in .claude-plugin/plugin.json
const VERSION = '0.17.2'

const PANE = 'turbo-mod'
const PANE_TITLE = 'Turbo-MOD'
const COMMAND = 'turbo'
// U+265E is the knight from the chess symbols
const TITLE = '♞ Turbo-MOD'
const AUTHOR = '(c) 2026 Michael Blaess'
const AUTHOR_URL = 'https://www.michaelblaess.de'
const TAGLINE = ' · Open Source @ 16 MHz'
const REPO_URL = 'https://github.com/michaelblaess/turbo-mod'
// Share of the terminal width the pane gets (Claude 80 %, pane 20 %)
const SHARE = 0.2
const MIN_COLUMNS = 30
const MAX_FILES = 200
// Per root folder: repos that are read, and folders that are looked at to find them
const MAX_REPOS = 200
const MAX_FOLDERS = 1000
// Tools that write a file and carry its path in the call
const WRITERS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']
// A shell changes files without naming them in the call, git tells afterwards which ones
const SHELLS = ['Bash', 'PowerShell']
// More files than this from one call is a pull, a checkout or an install, nothing to list
const MAX_SHELL_FILES = 25
// A repo with more changed files than this is not looked through after every call
const MAX_SHELL_CANDIDATES = 400
const FILES_EVERY_MS = 15000
const TITLE_FRAMES = 14
const TITLE_FRAME_MS = 70
// One second of rest between two runs
const TITLE_PAUSE_TICKS = Math.round(1000 / TITLE_FRAME_MS)
const REPOS_EVERY_MS = 120000
const PULSE_EVERY_MS = 350
const USAGE_EVERY_MS = 60000
// The feed asks a ticket system, so it runs rarely
const FEED_EVERY_MS = 600000
const FEED_TIMEOUT_MS = 30000
const MAX_FEED_ROWS = 8
const RUN_TIMEOUT_MS = 10000
// Fetch and pull talk to a server
const NET_TIMEOUT_MS = 60000
const PICK_TIMEOUT_MS = 300000
const ARMED_MS = 5000
// The three splits share one row, each as an arrow in the direction the new pane opens
const SPLIT_SYMBOLS: Record<string, string> = {
  'split-left': '[←]',
  'split-right': '[→]',
  'split-down': '[↓]',
}

const NO_REPOS: ReposState = {
  roots: [],
  list: [],
  checkedAt: 0,
  isBusy: false,
  isFetching: false,
  pulling: '',
  note: '',
}
const NO_HOST: HostInfo = { os: 'linux', terminal: 'none' }
const NO_FEED: FeedState = { command: '', list: [], since: '', checkedAt: 0, isBusy: false, note: '' }
const NO_USAGE: UsageState = { measuredAt: 0, tokens: 0, window: 0, limits: [], usd: -1 }
const NO_TODO: TodoState = { path: '', list: [], editing: -2, checkedAt: 0, note: '' }
const MAX_TODO_ROWS = 12
const NO_MUSIC: MusicState = { statusPath: '', controlPath: '', checkedAt: 0 }
// Once a second while the widget is open, so the time runs like on a watch
const MUSIC_EVERY_MS = 1000
// Folded or without retro-amp only every tenth time, enough to notice it starting
const MUSIC_IDLE_TICKS = 10
// retro-amp looks for a command every half second, the reading after that shows the result
const MUSIC_AFTER_COMMAND_MS = 800
// Dirty repos per page and files that always stay visible, the host scrolls the pane beyond that
const REPO_PAGE = 6
const MIN_FILES = 3
// Key of the text field of the TODO list, there is never more than one
const TODO_INPUT = 'todo:input'
// A second press on the same text within this time counts as a double click
const DOUBLE_PRESS_MS = 600

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, [] as FileEntry[])
// The repo overview starts collapsed so that git does not run unasked
const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, { repos: true } as Record<string, boolean>)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)
const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const title = atom({ plugin: 'turbo-mod', key: 'title' } as const, TITLE)
const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)
const repoPage = atom({ plugin: 'turbo-mod', key: 'repoPage' } as const, 0)
const pulse = atom({ plugin: 'turbo-mod', key: 'pulse' } as const, 0)
const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)
const ready = atom({ plugin: 'turbo-mod', key: 'ready' } as const, false)
const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')

// The quick commands are ticked in a second pane, a dialog. The ticks live in a Markdown file.
const PICK_PANE = 'turbo-befehle'
// Lines of the dialog that are no command: the count, the filter, the paging and the close button
const PICK_FRAME_ROWS = 5
// They have buttons of their own in the Claude widget, /turbo is this mod itself
const PICK_HIDDEN = ['compact', 'clear', 'turbo']
type PickState = {
  commands: CommandEntry[]
  picked: string[]
  path: string
  placed: string
  filter: string
  page: number
}
const pick = atom(
  { plugin: 'turbo-mod', key: 'pick' } as const,
  {
    commands: [],
    picked: [],
    path: '',
    placed: '',
    filter: '',
    page: 0,
  } as PickState,
)
const lang = atom({ plugin: 'turbo-mod', key: 'lang' } as const, '')
const editorPath = atom({ plugin: 'turbo-mod', key: 'editorPath' } as const, '')
const usage = atom({ plugin: 'turbo-mod', key: 'usage' } as const, NO_USAGE)
const ticketUrl = atom({ plugin: 'turbo-mod', key: 'ticketUrl' } as const, '')
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)
const music = atom({ plugin: 'turbo-mod', key: 'music' } as const, NO_MUSIC)

// Applies per module load: after a reload the timers are gone and the start runs again
let isStarted = false
let isRestoring = false
let isTitleLooping = true
// The last press on the text of a task, for the double click that opens the field
let lastTextPress = { key: '', at: 0 }
// While sample data is shown, nothing real may be read or written into the pane
let isDemo = false
// True while [sync all] works through the repos, so its button shows the dots and [pull] does not
let isSyncingAll = false
let beforeDemo:
  | {
      files: FileEntry[]
      repos: ReposState
      feed: FeedState
      usage: UsageState
      todo: TodoState
      collapsed: Record<string, boolean>
    }
  | undefined

/**
 * Changes the repos, feed or files from work that may still run when the sample data comes up. Its
 * result then goes to what is kept for later and never into the sample.
 */
const putRepos = async ($: EngineInterface, change: (now: ReposState) => ReposState): Promise<void> => {
  if (isDemo && beforeDemo !== undefined) beforeDemo.repos = change(beforeDemo.repos)
  else await update($, repos, change)
}
const putFeed = async ($: EngineInterface, change: (now: FeedState) => FeedState): Promise<void> => {
  if (isDemo && beforeDemo !== undefined) beforeDemo.feed = change(beforeDemo.feed)
  else await update($, feed, change)
}
const putFiles = async ($: EngineInterface, change: (now: FileEntry[]) => FileEntry[]): Promise<void> => {
  if (isDemo && beforeDemo !== undefined) beforeDemo.files = change(beforeDemo.files)
  else await update($, files, change)
}

/** One write after the other: each reads its file first, so two at once would lose the first. */
const queued = () => {
  let last: Promise<unknown> = Promise.resolve()

  return <T,>(work: () => Promise<T>): Promise<T> => {
    const result = last.then(work)
    last = result.catch(() => undefined)

    return result
  }
}
const inTodoQueue = queued()
const inPickQueue = queued()

// The language from the options, it applies until the start has read the remembered choice
let optionLanguage: Lang = 'en'

const languageNow = async ($: EngineInterface): Promise<Lang> => findLanguage(await read($, lang)) ?? optionLanguage

const pathOf = (e: unknown): string | undefined => {
  const input = e as { file_path?: unknown; notebook_path?: unknown }
  const path = input.file_path ?? input.notebook_path

  return typeof path === 'string' && path.length > 0 ? path : undefined
}

const wantedColumns = (terminalColumns: number): number => Math.max(MIN_COLUMNS, Math.round(terminalColumns * SHARE))

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const isPaneUp = async ($: EngineInterface): Promise<boolean> =>
  (await $.ui.panes()).some(pane => pane.id === PANE && pane.isPlaced)

type Reading = {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]
  cost?: { usd: number }
}

/** Keeps what the host measured: context window, rate-limit windows and cost. */
const keepUsage = async ($: EngineInterface, reading: Reading): Promise<void> => {
  if (isDemo) return

  const measuredAt = await $.clock.now()
  const window = reading.context.window
  // Some hosts report only the share, some only the tokens
  const tokens = reading.context.tokens ?? Math.round(((reading.context.percent ?? 0) / 100) * window)
  await update($, usage, () => ({
    measuredAt,
    tokens,
    window,
    limits: reading.rateLimits.map(one => ({
      kind: one.kind,
      percentUsed: one.percentUsed,
      resetsAt: one.resetsAt ?? '',
    })),
    usd: reading.cost?.usd ?? -1,
  }))
}

/** True once the notice of the first start is confirmed, otherwise says so in a toast. */
const isAccepted = async ($: EngineInterface): Promise<boolean> => {
  if ((await read($, accepted)) === true) return true
  $.ui.toast(textsFor(await languageNow($)).acceptFirst)

  return false
}

/** Runs the feed command and keeps the tickets it prints. */
const refreshFeed = async ($: EngineInterface): Promise<void> => {
  if (isDemo) return

  const before = (await read($, feed)) ?? NO_FEED
  const argv = splitCommand(before.command)
  if (argv.length === 0 || before.isBusy) return
  if (!(await isAccepted($))) return

  await putFeed($, now => ({ ...now, isBusy: true }))
  const result = await $.process.run(argv, { timeoutMs: FEED_TIMEOUT_MS }).catch(() => undefined)
  const checkedAt = await $.clock.now()
  // A feed may end with an error code and still say why in its JSON
  const parsed = result === undefined ? { list: [], since: '', note: 'no-start' } : parseFeed(result.stdout)
  await putFeed($, now => ({ ...now, ...parsed, checkedAt, isBusy: false }))
}

/** Sets the feed command for this machine. An empty command switches the widget off. */
const setFeed = async ($: EngineInterface, command: string): Promise<void> => {
  await update($, feed, () => ({ ...NO_FEED, command }))
  await $.store.set('feedCommand', command)
  if (command.length > 0) {
    await update($, collapsed, now => ({ ...now, feed: false }))
    await refreshFeed($)
  }
}

/**
 * Shows or hides sample data. What the pane showed before is kept and comes back, the
 * figures of the session are read again right away.
 */
const toggleDemo = async ($: EngineInterface): Promise<boolean> => {
  if (isDemo) {
    isDemo = false
    const kept = beforeDemo
    beforeDemo = undefined
    if (kept !== undefined) {
      await update($, files, () => kept.files)
      await update($, repos, () => kept.repos)
      await update($, feed, () => kept.feed)
      await update($, usage, () => kept.usage)
      await update($, todo, () => kept.todo)
      await update($, collapsed, () => kept.collapsed)
    }
    await readUsage($)

    return false
  }

  const sample = demoState(await $.clock.now())
  beforeDemo = {
    usage: (await read($, usage)) ?? NO_USAGE,
    todo: (await read($, todo)) ?? NO_TODO,
    collapsed: await read($, collapsed),
    files: await read($, files),
    feed: (await read($, feed)) ?? NO_FEED,
    repos: await read($, repos),
  }
  isDemo = true
  await update($, files, () => sample.files)
  await update($, repos, () => sample.repos)
  await update($, feed, () => sample.feed)
  await update($, usage, () => sample.usage)
  await update($, todo, now => ({ ...NO_TODO, path: now.path, list: sample.todos, checkedAt: sample.usage.measuredAt }))
  // Everything open, so one screenshot shows every widget
  await update($, collapsed, () => ({
    files: false,
    terminal: false,
    repos: false,
    feed: false,
    todo: false,
    session: false,
  }))

  return true
}

/** Asks the host for its current figures. Costs no request, the host has them at hand. */
const readUsage = async ($: EngineInterface): Promise<void> => {
  const reading = await $.session.usage().catch(() => undefined)
  if (reading !== undefined) await keepUsage($, reading).catch(() => undefined)
}

/**
 * True on the second press of a button within a few seconds, the first press only arms it.
 * For everything that cannot be undone.
 */
const isSecondPress = async ($: EngineInterface, key: string): Promise<boolean> => {
  if ((await read($, armed)) === key) {
    await update($, armed, () => '')

    return true
  }

  await update($, armed, () => key)
  $.clock.after(ARMED_MS, () => {
    void update($, armed, now => (now === key ? '' : now))
  })

  return false
}

/** True if the folder of the file belongs to a git repo. The tasks must never end up in a history. */
const isInRepo = async ($: EngineInterface, path: string): Promise<boolean> => {
  const dir = splitPath(path).dir
  if (dir.length === 0) return false

  const answer = await $.process
    .run(['git', '-C', dir, 'rev-parse', '--is-inside-work-tree'], { timeoutMs: RUN_TIMEOUT_MS })
    .then(result => result.stdout)
    .catch(() => '')

  return answer.trim() === 'true'
}

/** The content of the list. A missing file is an empty list, `undefined` a file that cannot be read. */
const loadTodoFile = async ($: EngineInterface, path: string): Promise<string | undefined> => {
  if (!(await $.fs.exists(path).catch(() => false))) return ''

  return $.fs
    .read(path)
    .then(content => (typeof content === 'string' ? content : undefined))
    .catch(() => undefined)
}

/** Reads the TODO list from its file. */
const readTodos = async ($: EngineInterface): Promise<void> => {
  if (isDemo) return

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return

  const content = await loadTodoFile($, state.path)
  const checkedAt = await $.clock.now()
  if (isDemo) return

  await update($, todo, now => ({
    ...now,
    list: content === undefined ? [] : parseTodos(content),
    note: content === undefined ? 'unreadable' : '',
    checkedAt,
  }))
}

/** Reads the file, applies the change and writes it back. The file is read anew every time. */
const writeTodos = ($: EngineInterface, change: (content: string) => string): Promise<boolean> =>
  inTodoQueue(() => writeTodosNow($, change))

/** The writing itself, only for work that already stands in the queue. */
const writeTodosNow = async ($: EngineInterface, change: (content: string) => string): Promise<boolean> => {
  if (isDemo) return false

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return false

  const content = await loadTodoFile($, state.path)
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

/** Reads the status file of retro-amp. Without the file the widget disappears. */
const readMusic = async ($: EngineInterface): Promise<void> => {
  if (isDemo) return

  const state = (await read($, music)) ?? NO_MUSIC
  if (state.statusPath.length === 0) return

  const isThere = await $.fs.exists(state.statusPath).catch(() => false)
  const content = isThere
    ? await $.fs
        .read(state.statusPath)
        .then(text => (typeof text === 'string' ? text : undefined))
        .catch(() => undefined)
    : undefined
  const found = content === undefined ? undefined : parseNowPlaying(content)
  // A file being rewritten that moment keeps the last reading instead of letting the widget flicker
  if (isThere && found === undefined && state.now !== undefined) return

  const checkedAt = await $.clock.now()
  await update($, music, now => ({ ...now, now: found, checkedAt }))
}

/** Leaves one command word for retro-amp and reads again once it had time to act on it. */
const sendMusic = async ($: EngineInterface, command: MusicCommand): Promise<void> => {
  const state = (await read($, music)) ?? NO_MUSIC
  if (state.controlPath.length === 0) return

  const isWritten = await $.fs
    .write(state.controlPath, command)
    .then(() => true)
    .catch(() => false)
  if (!isWritten) {
    $.ui.toast(textsFor(await languageNow($)).musicUnwritable)

    return
  }

  $.clock.after(MUSIC_AFTER_COMMAND_MS, () => {
    void readMusic($).catch(() => undefined)
  })
}

/** Sets the file of the TODO list for this machine. A folder inside a git repo is refused. */
const setTodoPath = async ($: EngineInterface, path: string): Promise<boolean> => {
  if (await isInRepo($, path)) return false

  await $.store.set('todoPath', path)
  await update($, todo, now => ({ ...now, path, note: '', editing: -2 }))
  await update($, collapsed, now => ({ ...now, todo: false }))
  await readTodos($)

  return true
}

/** True on the second press on the same text in quick succession. The interface has no double click of its own. */
const isDoublePress = async ($: EngineInterface, key: string): Promise<boolean> => {
  const at = await $.clock.now()
  const isDouble = lastTextPress.key === key && at - lastTextPress.at <= DOUBLE_PRESS_MS
  lastTextPress = isDouble ? { key: '', at: 0 } : { key, at }

  return isDouble
}

/** Shows the text field for a new task (-1) or for the task of a line, -2 hides it. */
const editTodo = async ($: EngineInterface, line: number): Promise<void> => {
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
const saveTodo = async ($: EngineInterface, item: TodoItem | undefined, value: string): Promise<void> => {
  await update($, todo, now => ({ ...now, editing: -2 }))
  if (value.trim().length === 0) return

  const day = dayStamp(await $.clock.now())
  await writeTodos($, content =>
    item === undefined ? addTodo(content, value, day) : changeTodo(content, item, now => ({ ...now, text: value })),
  )
}

/** Compacts the conversation as /compact does, then reads the figures again. */
const compactSession = async ($: EngineInterface): Promise<void> => {
  const t = textsFor(await languageNow($))
  const result = await $.session.compact().catch(() => undefined)
  if (result === undefined) $.ui.toast(t.hostFailed('/compact'))
  // The host says why it did not compact, for example when there is nothing to compact yet
  else $.ui.toast(typeof result.skip === 'string' ? `/compact: ${result.skip}` : t.compacted)
  await readUsage($)
}

/** Starts a fresh conversation as /clear does. */
const clearSession = async ($: EngineInterface): Promise<void> => {
  const result = await $.command.run({ command: 'clear' }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed('/clear'))
}

/** Starts a program on the machine and shows a toast if that fails. True if it ran without complaint. */
const run = async (
  $: EngineInterface,
  argv: readonly string[],
  what: string,
  env: Record<string, string> = {},
): Promise<boolean> => {
  const result = await $.process.run(argv, { env, timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(textsFor(await languageNow($)).runFailed(what, argv[0] ?? ''))

    return false
  }

  // explorer.exe returns 1 even on success, so only an error message counts
  const complaint = result.stderr.trim().split('\n')[0] ?? ''
  if (result.exitCode !== 0 && complaint.length > 0) {
    $.ui.toast(`${what}: ${complaint}`)

    return false
  }

  return true
}

/** Runs a command that brings its own variables, as the clipboard does. */
const runHost = ($: EngineInterface, command: HostCommand, what: string): Promise<boolean> =>
  run($, command.argv, what, command.env)

/** The list as it is in the file right now, `undefined` if there is none to work with. */
const todosNow = async ($: EngineInterface): Promise<{ path: string; items: TodoItem[] } | undefined> => {
  if (isDemo) return undefined

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return undefined

  const content = await loadTodoFile($, state.path)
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
const archiveDoneTodos = ($: EngineInterface): Promise<boolean> => inTodoQueue(() => archiveDoneTodosNow($))

const archiveDoneTodosNow = async ($: EngineInterface): Promise<boolean> => {
  const now = await todosNow($)
  const done = now?.items.filter(one => one.isDone) ?? []
  if (now === undefined || done.length === 0) return false

  const archivePath = archivePathOf(now.path)
  const archive = await loadTodoFile($, archivePath)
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
const copyTodos = async ($: EngineInterface): Promise<string> => {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const open = now.items.filter(one => !one.isDone).length
  if (open === 0) return t.todoNothingOpen

  const hostInfo = await read($, host)

  return (await runHost($, copyTextArgv(hostInfo, todosAsText(now.items)), t.todoCopy)) ? t.todoCopied(open) : ''
}

/** Writes the whole list as JSON next to its file and returns the message for it. */
const exportTodos = async ($: EngineInterface): Promise<string> => {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const path = exportPathOf(now.path)
  const json = todosAsJson(now.items, now.path, new Date(await $.clock.now()).toISOString())
  const isWritten = await $.fs
    .write(path, json)
    .then(() => true)
    .catch(() => false)

  return isWritten ? t.todoExported(path, now.items.length) : t.todoExportFailed(path)
}

/**
 * Looks up the full path of the editor. A new pane inherits the environment of the terminal, where
 * the editor's folder is sometimes missing from PATH even though Claude Code knows it.
 */
const findEditor = async ($: EngineInterface, hostInfo: HostInfo, editor: string): Promise<string> => {
  if (isPath(editor)) {
    const stat = await $.fs.stat(editor).catch(() => undefined)

    return stat !== undefined && stat.kind === 'file' ? editor : ''
  }

  const found = await $.process.run(whereArgv(hostInfo, editor), { timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (found === undefined || found.exitCode !== 0) return ''

  return (found.stdout.split('\n')[0] ?? '').trim()
}

/** The root folders of a state. A state kept from before 0.6.0 has one `root` and no `roots`. */
const rootsOf = (state: ReposState): string[] => {
  const old = (state as { root?: unknown }).root

  return Array.isArray(state.roots) ? state.roots : typeof old === 'string' && old.length > 0 ? [old] : []
}

/** Reads the state of one repo from `git status`. */
const readRepo = async ($: EngineInterface, root: string, dir: string, name: string): Promise<RepoEntry> => {
  const status = await $.process
    .run(STATUS_ARGV, { cwd: dir, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS })
    .catch(() => undefined)

  return status === undefined || status.exitCode !== 0
    ? { root, dir, name, branch: '?', ahead: 0, behind: 0, changed: 0, untracked: 0, isRead: false }
    : parseStatus(name, status.stdout, root, dir)
}

/**
 * Reads the state of all git repos under the root folders. Contacts no server, unless `isFetching`
 * asks for a `git fetch` in every repo first. Returns how many fetches failed, `undefined` if the
 * run did not take place.
 */
const refreshRepos = async ($: EngineInterface, isFetching = false): Promise<number | undefined> => {
  if (isDemo) return undefined

  const before = await read($, repos)
  const roots = rootsOf(before)
  // A pull reads its repo itself, a run next to it would bring back the state from before
  if (roots.length === 0 || before.isBusy || (before.pulling ?? '').length > 0) return undefined
  // Reading the local state is plain display, only the fetch talks to a server
  if (isFetching && !(await isAccepted($))) return undefined

  await putRepos($, now => ({ ...now, isBusy: true, isFetching, note: '' }))
  const list: RepoEntry[] = []
  let unreadable = 0
  let unreached = 0
  let isCapped = false
  for (const root of roots) {
    const entries = await $.fs.list(root).catch(() => undefined)
    if (entries === undefined) {
      unreadable += 1
      continue
    }

    const folders = entries.filter(one => one.kind === 'dir')
    if (folders.length > MAX_FOLDERS) isCapped = true
    let found = 0
    for (const entry of folders.slice(0, MAX_FOLDERS)) {
      const dir = joinPath(root, entry.name)
      // .git is a file in a worktree, otherwise a folder
      const marker = await $.fs.stat(joinPath(dir, '.git')).catch(() => undefined)
      if (marker === undefined || marker.kind === 'other') continue

      if (found >= MAX_REPOS) {
        isCapped = true
        break
      }
      found += 1

      // A failed fetch leaves the counters as they were. Without a remote git has nothing to do and succeeds.
      if (isFetching) {
        const fetched = await $.process.run(FETCH_ARGV, { cwd: dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
        if (fetched?.exitCode !== 0) unreached += 1
      }
      list.push(await readRepo($, root, dir, entry.name))
    }
  }

  const checkedAt = await $.clock.now()
  await putRepos($, now => ({
    ...now,
    isBusy: false,
    isFetching: false,
    list: sortRepos(list),
    checkedAt,
    note: unreadable === roots.length ? 'unreadable' : list.length === 0 ? 'empty' : isCapped ? 'capped' : '',
  }))

  return unreached
}

/** Fetches every repo and says in a toast if some servers gave no answer. */
const fetchAllRepos = async ($: EngineInterface): Promise<void> => {
  const unreached = (await refreshRepos($, true)) ?? 0
  if (unreached > 0) $.ui.toast(textsFor(await languageNow($)).unreached(unreached))
}

/** Fetches one repo and pulls it fast-forward only, then reads its state again. */
const pullRepo = async ($: EngineInterface, repo: RepoEntry): Promise<void> => {
  if (isDemo) return

  const before = await read($, repos)
  if (before.isBusy || (before.pulling ?? '').length > 0) return
  if (!(await isAccepted($))) return

  await putRepos($, now => ({ ...now, pulling: repo.dir }))
  const t = textsFor(await languageNow($))
  const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.runFailed(`${repo.name}: pull`, 'git'))
  } else if (result.exitCode !== 0) {
    // git says why: diverged branches, local changes in the way, no upstream
    $.ui.toast(`${repo.name}: ${result.stderr.trim().split('\n')[0] ?? 'git pull'}`)
  } else {
    $.ui.toast(t.pulled(repo.name))
  }

  const after = await readRepo($, repo.root, repo.dir, repo.name)
  await putRepos($, now => ({
    ...now,
    pulling: '',
    list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
  }))
}

/**
 * Fetches every repo, then pulls fast-forward only those that are behind and clean, one after the
 * other. A repo with own changes or own commits is skipped, the toast at the end counts all three.
 */
const syncAllRepos = async ($: EngineInterface): Promise<void> => {
  if (isDemo) return
  if (!(await isAccepted($))) return

  const t = textsFor(await languageNow($))
  const unreached = await refreshRepos($, true)
  // The sample data may have come up during the run, its repos are not real
  if (isDemo) return

  const before = await read($, repos)
  if (unreached === undefined || before.isBusy || (before.pulling ?? '').length > 0) {
    $.ui.toast(t.reposBusy)

    return
  }

  const { pull, skipped } = syncCandidates(before.list)
  isSyncingAll = true
  let pulled = 0
  let failed = 0
  for (const repo of pull) {
    await putRepos($, now => ({ ...now, pulling: repo.dir }))
    const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
    if (result?.exitCode === 0) pulled += 1
    else failed += 1

    const after = await readRepo($, repo.root, repo.dir, repo.name)
    await putRepos($, now => ({
      ...now,
      list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
    }))
  }

  isSyncingAll = false
  await putRepos($, now => ({ ...now, pulling: '' }))
  $.ui.toast(t.synced(pulled, skipped.length, failed, unreached))
}

/** Sets the repo folders for this machine, expands the widget and reads. The sample folder is never kept. */
const setReposRoots = async ($: EngineInterface, roots: string[]): Promise<void> => {
  if (isDemo) {
    $.ui.toast(textsFor(await languageNow($)).demoOn)

    return
  }

  await update($, repos, now => ({ ...now, roots, list: [], checkedAt: 0, note: '' }))
  await $.store.set('reposRoots', roots)
  await update($, collapsed, now => ({ ...now, repos: false }))
  await refreshRepos($)
}

const addReposRoot = async ($: EngineInterface, root: string): Promise<void> => {
  const roots = rootsOf(await read($, repos))
  await setReposRoots($, roots.includes(root) ? roots : [...roots, root])
}

/** Shows the folder dialog and takes the choice as the repo folder. */
const pickReposRoot = async ($: EngineInterface): Promise<void> => {
  const t = textsFor(await languageNow($))
  const argv = pickFolderArgv(await read($, host), t.pickTitle)
  const result = await $.process.run(argv, { timeoutMs: PICK_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.pickFailed(argv[0] ?? ''))

    return
  }

  // Cancelled means: nothing printed
  const root = result.stdout.trim()
  if (root.length > 0) await addReposRoot($, root)
}

/** Switches to the next or previous color scheme and remembers it for this machine. */
const stepTheme = async ($: EngineInterface, step: number): Promise<void> => {
  const names = themeNames()
  const current = Math.max(0, names.indexOf(await read($, theme)))
  const next = names[(current + step + names.length) % names.length] ?? STANDARD
  await update($, theme, () => next)
  await $.store.set('theme', next)
}

/** Changes the language and remembers it for this machine. */
const setLanguage = async ($: EngineInterface, language: Lang): Promise<void> => {
  await update($, lang, () => language)
  await $.store.set('lang', language)
}

/** Switches to the next language. */
const stepLanguage = async ($: EngineInterface): Promise<void> => {
  const current = Math.max(0, LANGUAGES.indexOf(await languageNow($)))
  await setLanguage($, LANGUAGES[(current + 1) % LANGUAGES.length] ?? 'en')
}

/**
 * Runs the title through an effect at intervals: effect, one second of rest, next effect.
 * While the pane is not visible, the loop rests.
 */
const startTitleLoop = ($: EngineInterface): void => {
  let tick = 0
  let seed = 1
  let effect: EffectName = 'decrypt'
  let isVisible = false
  // Writes one frame after the other so that no late frame overtakes an earlier one
  let queue: Promise<unknown> = Promise.resolve()
  const show = (text: string): void => {
    queue = queue.then(() => update($, title, () => text)).catch(() => undefined)
  }

  $.clock.every(TITLE_FRAME_MS, () => {
    const position = tick % (TITLE_FRAMES + TITLE_PAUSE_TICKS)
    tick += 1

    if (position === 0) {
      seed += 1
      // Never the same effect twice in a row
      const others = EFFECTS.filter(one => one !== effect)
      effect = others[Math.floor(Math.random() * others.length)] ?? 'decrypt'
      void isPaneUp($)
        .then(isUp => {
          isVisible = isUp
        })
        .catch(() => undefined)
    }

    if (!isTitleLooping || !isVisible || position > TITLE_FRAMES) return

    show(position === TITLE_FRAMES ? TITLE : effectFrame(effect, TITLE, position, TITLE_FRAMES, seed))
  })
}

/** Reads the ticked commands from their file. A missing or unreadable file keeps what is known. */
const readPicks = async ($: EngineInterface): Promise<void> => {
  const state = await read($, pick)
  if (state.path.length === 0) return

  const content = await loadTodoFile($, state.path)
  if (content === undefined) return

  await update($, pick, now => ({ ...now, picked: parseCommandFile(content) }))
}

/**
 * Ticks or unticks a command and writes the choice to its file. The file is read anew, another
 * session may have changed it. A file that cannot be read stays as it is, like a failed write this
 * shows a toast.
 */
const togglePick = ($: EngineInterface, name: string): Promise<void> => inPickQueue(() => togglePickNow($, name))

const togglePickNow = async ($: EngineInterface, name: string): Promise<void> => {
  const before = await read($, pick)
  const isPicked = !before.picked.includes(name)
  const content = before.path.length === 0 ? undefined : await loadTodoFile($, before.path)
  const picked = withPick(content === undefined ? before.picked : parseCommandFile(content), name, isPicked)
  await update($, pick, now => ({ ...now, picked }))
  if (before.path.length === 0) return

  const t = textsFor(await languageNow($))
  const isWritten =
    content !== undefined &&
    (await $.fs
      .write(before.path, formatCommandFile(picked, t.commandsFileHeading))
      .then(() => true)
      .catch(() => false))
  if (!isWritten) $.ui.toast(t.commandsUnwritable)
}

/** Reads the slash commands and how often they were typed, then opens the dialog to tick them. */
const openCommandDialog = async ($: EngineInterface): Promise<{ count: number; isPlaced: boolean; reason: string }> => {
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  // A missing or unreadable history only loses the order, the dialog falls back to the names
  const history =
    home.length === 0
      ? ''
      : await $.fs
          .read(historyPathIn(home))
          .then(content => (typeof content === 'string' ? content : ''))
          .catch(() => '')
  const counts = countSlashCommands(history)
  const commands = (await $.command.list()).map(one => ({
    name: one.name,
    description: one.description,
    count: counts[one.name] ?? 0,
  }))
  await update($, pick, now => ({ ...now, commands, filter: '', page: 0 }))
  await readPicks($)
  const opened = await $.ui.open({
    id: PICK_PANE,
    title: textsFor(await languageNow($)).commandsTitle,
    focus: true,
    closeOnEscape: true,
    holdToasts: true,
  })
  const reason = opened.isPlaced ? '' : String(opened.reason)
  await update($, pick, now => ({ ...now, placed: reason }))

  return { count: commands.length, isPlaced: opened.isPlaced, reason }
}

/** Runs a ticked command as if it was typed. It waits until Claude is idle. */
const runQuickCommand = async ($: EngineInterface, name: string): Promise<void> => {
  const result = await $.command.run({ command: name }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed(`/${name}`))
}

/**
 * Brings the session state back from the store, the options and the environment. Runs again
 * whenever the host has dropped the state, which a /clear does without loading the mod anew.
 */
const restore = async ($: EngineInterface, options: PluginOptions): Promise<void> => {
  // A /clear drops the sample data together with the rest of the state
  isDemo = false
  beforeDemo = undefined
  // Each step may fail on its own, the rest of the start still runs
  const stored = async (key: string): Promise<string> => textOf(await $.store.get(key).catch(() => undefined))
  const language = findLanguage(await stored('lang')) ?? optionLanguage
  await update($, lang, () => language)

  await $.command
    .register({
      name: COMMAND,
      description: textsFor(language).commandDescription,
      argumentHint:
        '[todo <text> | commands | theme <name> | repos [remove] <path> | ticket <url> | feed <command> | lang <de|en> | clear | effect | demo]',
    })
    .catch(() => undefined)

  const os = await $.env.get('OS').catch(() => undefined)
  const wtSession = await $.env.get('WT_SESSION').catch(() => undefined)
  const tmux = await $.env.get('TMUX').catch(() => undefined)
  const kittyWindowId = await $.env.get('KITTY_WINDOW_ID').catch(() => undefined)
  const kittyListenOn = await $.env.get('KITTY_LISTEN_ON').catch(() => undefined)
  const termProgram = await $.env.get('TERM_PROGRAM').catch(() => undefined)
  const uname =
    (os ?? '').toLowerCase() === 'windows_nt'
      ? undefined
      : await $.process
          .run(['uname', '-s'])
          .then(result => result.stdout)
          .catch(() => undefined)
  const detected = detectHost({ os, wtSession, tmux, kittyWindowId, kittyListenOn, termProgram }, uname)
  await update($, host, () => detected)

  const found = await findEditor($, detected, textOf(options.editor) || 'nvim').catch(() => '')
  await update($, editorPath, () => found)

  // What /turbo has set on this machine takes precedence over the options and the environment
  const chosen = findTheme(await stored('theme')) ?? findTheme(textOf(options.theme)) ?? STANDARD
  await update($, theme, () => chosen)
  const kept = await $.store.get('reposRoots').catch(() => undefined)
  const roots = Array.isArray(kept)
    ? kept.filter((one): one is string => typeof one === 'string' && one.length > 0)
    : splitRoots(
        // Before 0.6.0 there was one folder under the key reposRoot
        (await stored('reposRoot')) ||
          textOf(options.reposRoot) ||
          textOf(await $.env.get('TURBO_MOD_REPOS').catch(() => undefined)),
      )
  await update($, repos, now => ({ ...now, roots, isBusy: false, isFetching: false, pulling: '' }))
  const tickets = (await stored('ticketUrl')) || textOf(options.ticketUrl)
  await update($, ticketUrl, () => tickets)
  // An empty command in the store is a choice too: /turbo feed off, even with a feed in the options
  const keptFeed = await $.store.get('feedCommand').catch(() => undefined)
  const feedCommand = typeof keptFeed === 'string' ? keptFeed.trim() : textOf(options.ticketFeed)
  await update($, feed, now => ({ ...NO_FEED, ...now, command: feedCommand, isBusy: false }))
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  const todoPath = (await stored('todoPath')) || (home.length > 0 ? todoPathIn(home) : '')
  const isTracked = todoPath.length > 0 && (await isInRepo($, todoPath).catch(() => false))
  await update($, todo, now => ({
    ...NO_TODO,
    list: now.list ?? [],
    path: todoPath,
    note: isTracked ? 'in-repo' : '',
  }))
  await readTodos($).catch(() => undefined)
  await update($, music, now => ({
    ...NO_MUSIC,
    now: now.now,
    statusPath: home.length > 0 ? statusPathIn(home) : '',
    controlPath: home.length > 0 ? controlPathIn(home) : '',
  }))
  await readMusic($).catch(() => undefined)
  await update($, pick, now => ({ ...now, path: home.length > 0 ? commandsPathIn(home) : '' }))
  await readPicks($).catch(() => undefined)
  // Only ever switches on: a click that came before the end of the start must not be undone
  if ((await stored('accepted')) === 'yes') await update($, accepted, () => true)
  await readUsage($)
  isTitleLooping = (await stored('effect')) !== 'aus'
  await update($, armed, () => '')
  await update($, title, () => TITLE)
  await update($, ready, () => true)
}

/** Looks at every listed file again: a deleted one is marked, a changed one gets its new size and time. */
const checkFiles = async ($: EngineInterface): Promise<void> => {
  const list = await read($, files)
  if (isDemo || list.length === 0) return

  const stats = await Promise.all(list.map(one => $.fs.stat(one.path).catch(() => undefined)))
  const changed = new Map<string, FileEntry>()
  list.forEach((one, index) => {
    const stat = stats[index]
    const wasGone = one.isGone === true
    if (stat === undefined || stat.kind !== 'file') {
      if (!wasGone) changed.set(one.path, { ...one, isGone: true })

      return
    }

    if (wasGone || stat.size !== one.size || stat.mtimeMs !== one.mtimeMs) {
      changed.set(one.path, { ...one, size: stat.size, mtimeMs: stat.mtimeMs, isGone: false })
    }
  })

  if (changed.size > 0) await update($, files, now => now.map(one => changed.get(one.path) ?? one))
}

type RepoPoint = { top: string; head: string }

/** Top folder and commit of the repo the session works in, undefined outside a repo. */
const readTopHead = async ($: EngineInterface): Promise<RepoPoint | undefined> => {
  const cwd = await $.session.cwd().catch(() => undefined)
  if (cwd === undefined) return undefined

  const result = await $.process.run(TOP_HEAD_ARGV, { cwd, timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined || result.exitCode !== 0) return undefined

  const [top = '', head = ''] = result.stdout.split('\n').map(line => line.trim())

  return top.length > 0 && head.length > 0 ? { top, head } : undefined
}

/**
 * Puts the files into the list that a shell command changed. A shell call names no file, so git is
 * asked afterwards: what differs from the last commit, and what a new commit brought along.
 * Only files written since the call started count. Outside a git repo nothing is found.
 */
const noteShellChanges = async (
  $: EngineInterface,
  before: RepoPoint | undefined,
  startedAt: number,
): Promise<void> => {
  if (before === undefined) return

  const options = { cwd: before.top, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS }
  const status = await $.process.run(CHANGES_ARGV, options).catch(() => undefined)
  if (status === undefined || status.exitCode !== 0) return

  const now = parseChanges(status.stdout)
  // A chain that commits leaves a clean tree, its files are only in the new commit
  const isMoved = now.head.length > 0 && now.head !== before.head
  const diff = isMoved
    ? await $.process.run(diffArgv(before.head, now.head), options).catch(() => undefined)
    : undefined
  const committed = diff === undefined || diff.exitCode !== 0 ? [] : parseDiff(diff.stdout)

  // A deletion counts only from a commit: the status also lists what was deleted long before this call
  const candidates = new Map<string, ChangeEntry>()
  for (const one of committed) candidates.set(one.path, one)
  for (const one of now.list.filter(each => !each.isGone)) candidates.set(one.path, one)
  if (candidates.size === 0 || candidates.size > MAX_SHELL_CANDIDATES) return

  // A file system with a coarse clock rounds the time down to the second
  const since = Math.floor(startedAt / 1000) * 1000
  const found = await Promise.all(
    [...candidates.values()].map(async one => {
      const path = repoPath(before.top, one.path)

      return { one, path, stat: await $.fs.stat(path).catch(() => undefined) }
    }),
  )
  const written = found.filter(each => each.stat?.kind === 'file' && each.stat.mtimeMs >= since)
  const gone = found.filter(each => each.one.isGone && each.stat?.kind !== 'file')
  if (written.length + gone.length === 0 || written.length + gone.length > MAX_SHELL_FILES) return

  await putFiles($, list => {
    let next = list
    const nextNo = (): number => next.reduce((highest, each) => Math.max(highest, each.no), 0) + 1

    for (const { one, path, stat } of written) {
      const key = pathKey(path)
      const known = next.find(each => pathKey(each.path) === key)
      const entry: FileEntry = {
        path: known?.path ?? path,
        size: stat?.size ?? 0,
        mtimeMs: stat?.mtimeMs ?? startedAt,
        isNew: known?.isNew ?? one.isNew,
        writes: (known?.writes ?? 0) + 1,
        no: known?.no ?? nextNo(),
      }
      next = [entry, ...next.filter(each => pathKey(each.path) !== key)]
    }

    for (const { path } of gone) {
      const key = pathKey(path)
      next = next.some(each => pathKey(each.path) === key)
        ? next.map(each => (pathKey(each.path) === key ? { ...each, isGone: true } : each))
        : [{ path, size: 0, mtimeMs: startedAt, isNew: false, writes: 1, no: nextNo(), isGone: true }, ...next]
    }

    return next.slice(0, MAX_FILES)
  })
  // What the shell wrote is on top, so the list goes back to the first page
  if (written.length > 0) await update($, filePage, () => 0)
}

/** The timers of the mod. They survive a /clear, so they start once per module load. */
const startTimers = ($: EngineInterface): void => {
  startTitleLoop($)
  // The dots behind a busy label move only while something is being read
  $.clock.every(PULSE_EVERY_MS, () => {
    void (async () => {
      const repoState = await read($, repos)
      const feedState = (await read($, feed)) ?? NO_FEED
      const isWorking = repoState.isBusy || (repoState.pulling ?? '').length > 0 || feedState.isBusy
      if (isWorking) await update($, pulse, now => (now + 1) % 3)
    })().catch(() => undefined)
  })
  $.clock.every(FEED_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).feed ?? true
      // Without the confirmation the timer stays quiet instead of raising a toast every time
      const isConfirmed = (await read($, accepted)) === true
      if (isConfirmed && !isFolded && (await isPaneUp($))) await refreshFeed($)
    })().catch(() => undefined)
  })
  // The host reports after every answer. In between, a look once a minute keeps the reset times fresh.
  $.clock.every(USAGE_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).session ?? false
      if (!isFolded && (await isPaneUp($))) await readUsage($)
    })().catch(() => undefined)
  })
  // A file deleted or changed outside the write tools shows up after a few seconds
  $.clock.every(FILES_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).files ?? false
      if (!isFolded && (await isPaneUp($))) await checkFiles($)
    })().catch(() => undefined)
  })
  let musicTicks = 0
  $.clock.every(MUSIC_EVERY_MS, () => {
    void (async () => {
      musicTicks = (musicTicks + 1) % MUSIC_IDLE_TICKS
      const state = (await read($, music)) ?? NO_MUSIC
      const isFolded = (await read($, collapsed)).music ?? false
      const isWatched = state.now !== undefined && !isFolded
      if ((isWatched || musicTicks === 0) && (await isPaneUp($))) await readMusic($)
    })().catch(() => undefined)
  })
  $.clock.every(REPOS_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).repos ?? false
      if (!isFolded && (await isPaneUp($))) await refreshRepos($)
    })().catch(() => undefined)
  })
}

/**
 * Runs on session.start and, because that does not fire after reloading the mod, resuming a
 * session or a /clear, also on every render and before every command. Does nothing while the
 * state is in place.
 */
const start = async ($: EngineInterface, options: PluginOptions): Promise<void> => {
  if (isRestoring) return
  if (isStarted && (await read($, ready)) === true) return

  isRestoring = true
  try {
    await restore($, options)
    if (!isStarted) {
      isStarted = true
      startTimers($)
    }
  } finally {
    isRestoring = false
  }
}

export const register: Register = (on, options) => {
  optionLanguage = findLanguage(textOf(options.language)) ?? 'en'
  const editorName = splitPath(textOf(options.editor) || 'nvim').name.replace(/\.exe$/i, '')

  on('session.start', async ($, e, next) => {
    await start($, options)
    // Opened unasked, the pane only appears from 144 columns on, below that via /turbo
    void $.ui.open({ id: PANE, title: PANE_TITLE })

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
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
      isTitleLooping = !isTitleLooping
      await $.store.set('effect', isTitleLooping ? 'an' : 'aus')
      await update($, title, () => TITLE)

      return { text: isTitleLooping ? t.effectOn : t.effectOff }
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

      if (isDemo) return { text: t.demoOn }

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
        if (isDemo) return { text: t.demoOn }

        return { text: (await setTodoPath($, path)) ? t.todoFileSet(path) : t.todoInRepo(path) }
      }

      if (isDemo) return { text: t.demoOn }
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
      if (isDemo) return { text: t.demoOn }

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
  })

  on('ui.focus', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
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
    if (SHELLS.includes(String(e.tool)) && !isDemo) {
      const before = await readTopHead($)
      const startedAt = await $.clock.now()
      const ran = await next(e)
      if (ran.deny !== undefined) return ran

      await noteShellChanges($, before, startedAt).catch(() => undefined)
      await checkFiles($).catch(() => undefined)

      return ran
    }

    const path = WRITERS.includes(String(e.tool)) ? pathOf(e) : undefined
    if (path === undefined || isDemo) return next(e)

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

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    // Nothing may be written while rendering, so the start runs right after
    if (!isStarted || (await read($, ready)) !== true) {
      $.clock.after(1, () => {
        void start($, options).catch(() => undefined)
      })
    }

    const elements = $.ui.resolve(e)
    const { Box, Text, Link, Button } = elements
    // The mobile app draws no text field, there a task comes in with /turbo todo
    const Input = 'Input' in elements ? elements.Input : undefined
    const list = await read($, files)
    const folded = await read($, collapsed)
    const repoState = await read($, repos)
    const hostInfo = await read($, host)
    const themeName = await read($, theme)
    const look = lookFor(themeName)
    const heading = await read($, title)
    const armedKey = await read($, armed)
    const isConfirmed = (await read($, accepted)) === true
    const language = await languageNow($)
    const t = textsFor(language)
    const editor = await read($, editorPath)
    const usageState = (await read($, usage)) ?? NO_USAGE
    const feedState = (await read($, feed)) ?? NO_FEED
    const todoState = (await read($, todo)) ?? NO_TODO
    const ticketPattern = (await read($, ticketUrl)) ?? ''
    const musicState = (await read($, music)) ?? NO_MUSIC
    const contextPercent = usageState.window > 0 ? Math.round((usageState.tokens / usageState.window) * 100) : 0

    const columns = Math.max(16, e.props.bodyColumns)
    // The height of the pane body, in tests and on other surfaces the value is missing
    const bodyRows = e.props.scroll?.bodyRows
    const rows = bodyRows ?? e.viewport?.rows ?? 30
    // A prop with the value undefined counts as invalid, so it is left out entirely then
    const ink = look.text === undefined ? {} : { color: look.text }
    const ground = look.background === undefined ? {} : { backgroundColor: look.background }
    // Without a minimum height the area of the color scheme ends below the last line
    const tall = look.background === undefined || bodyRows === undefined ? {} : { minHeight: bodyRows }
    const chip = look.chip === undefined ? {} : { backgroundColor: look.chip }
    const isFolded = (id: string): boolean => folded[id] ?? false
    // The TODO list starts collapsed while it is empty, so it takes no room from the files
    const isTodoFolded = folded.todo ?? todoState.list.length === 0
    const foldedNow = (id: string): boolean =>
      id === 'todo' ? isTodoFolded : id === 'commands' ? isCommandsFolded : (folded[id] ?? id === 'feed')
    const actions = terminalActions(hostInfo, '')
    const dirty = repoState.list.filter(one => !isClean(one))
    const total = list.reduce((sum, one) => sum + (one.isGone === true ? 0 : one.size), 0)
    const note = t.notes[repoState.note] ?? ''

    // How many rows the other widgets need, the rest belongs to the files (four rows per file)
    const terminalRows = isFolded('terminal') ? 1 : 3
    const repoRoom = Math.min(REPO_PAGE, Math.max(3, Math.floor(rows / 4)))
    const repoPageCount = Math.max(1, Math.ceil(dirty.length / repoRoom))
    const shownRepoPage = Math.min(Math.max(0, await read($, repoPage)), repoPageCount - 1)
    const roots = rootsOf(repoState)
    const pulling = repoState.pulling ?? ''
    // One to three dots in a fixed width, so the button does not change its size
    const step = (await read($, pulse)) ?? 0
    const dots = dotsFor(step)
    const working = (label: string): string => workingLabel(label, step)
    const repoRows = isFolded('repos')
      ? 1
      : 2 + 2 * roots.length + Math.min(dirty.length, repoRoom) + (repoPageCount > 1 ? 1 : 0)
    const sessionRows = isFolded('session') ? 1 : 5 + 3 * usageState.limits.length
    // The feed widget exists only with a command and starts collapsed
    const isFeedOn = feedState.command.length > 0
    const isFeedFolded = folded.feed ?? true
    const shownTickets = feedState.list.slice(0, MAX_FEED_ROWS)
    const feedNote = t.feedNotes[feedState.note] ?? feedState.note
    const feedRows = !isFeedOn ? 0 : isFeedFolded ? 2 : 4 + shownTickets.length
    const sortedTodos = sortTodos(todoState.list)
    const shownTodos = sortedTodos.slice(0, MAX_TODO_ROWS)
    const openTodos = todoState.list.filter(one => !one.isDone).length
    const doneTodos = todoState.list.length - openTodos
    const todoNote = t.todoNotes[todoState.note] ?? ''
    const todoRows = isTodoFolded ? 2 : 3 + shownTodos.length + (todoState.list.length === 0 ? 1 : 0)
    // The widget retro-amp exists only where its status file lies
    const playing = musicState.now
    const isMusicFolded = folded.music ?? false
    const isMusicLive = playing !== undefined && isLive(playing, musicState.checkedAt)
    // Right after its start retro-amp runs without a track, then there is no time to show
    const hasTrack = playing !== undefined && trackName(playing).length > 0
    const musicRows = playing === undefined ? 0 : isMusicFolded ? 2 : isMusicLive ? (hasTrack ? 5 : 4) : 3
    const pickState = await read($, pick)
    // Without a tick there is no section, the button to pick sits next to /compact and /clear
    const hasPicks = pickState.picked.length > 0
    const isCommandsFolded = folded.commands ?? false
    const quickLabels = [...pickState.picked.map(name => `[/${name}]`), `[${t.commandsPick}]`]
    const commandRows = !hasPicks ? 0 : isCommandsFolded ? 2 : 2 + buttonLines(quickLabels, Math.max(8, columns - 2))
    const fileRoom = Math.max(
      MIN_FILES,
      Math.floor(
        (rows - 4 - terminalRows - repoRows - sessionRows - feedRows - todoRows - musicRows - commandRows - 7) / 4,
      ),
    )
    // The list is paged instead of scrolled, so the other widgets stay where they are
    const pageCount = Math.max(1, Math.ceil(list.length / fileRoom))
    const page = Math.min(Math.max(0, await read($, filePage)), pageCount - 1)
    const shownFiles = list.slice(page * fileRoom, (page + 1) * fileRoom)
    const numberWidth = String(list.reduce((highest, one) => Math.max(highest, one.no), 1)).length
    const shownRepos = dirty.slice(shownRepoPage * repoRoom, (shownRepoPage + 1) * repoRoom)

    // A button takes no color. On light schemes it therefore sits on a dark ground.
    // Square brackets mark what can be clicked. A single glyph (an arrow, the cross) stays bare.
    const press = (key: string, label: string, onPress: () => unknown, isQuiet = false) => {
      const shown = label.length > 1 && !label.startsWith('[') ? `[${label}]` : label

      return (
        <Box {...chip}>
          {isQuiet ? (
            <Button key={key} plain dimColor onPress={onPress}>
              {shown}
            </Button>
          ) : (
            <Button key={key} plain onPress={onPress}>
              {shown}
            </Button>
          )}
        </Box>
      )
    }

    const splits = actions.filter(action => action.key in SPLIT_SYMBOLS)
    const others = actions.filter(action => !(action.key in SPLIT_SYMBOLS))
    const termButton = (action: (typeof actions)[number]) =>
      press(
        `term:${action.key}`,
        armedKey === action.key && action.needsConfirm === true
          ? t.confirmClose
          : (SPLIT_SYMBOLS[action.key] ?? t.actions[action.key] ?? action.key),
        async () => {
          // A command that closes something needs two presses within a few seconds
          if (action.needsConfirm === true && (await read($, armed)) !== action.key) {
            await update($, armed, () => action.key)
            $.clock.after(ARMED_MS, () => {
              void update($, armed, now => (now === action.key ? '' : now))
            })

            return
          }

          await update($, armed, () => '')
          const cwd = await $.session.cwd()
          const now = terminalActions(hostInfo, cwd).find(one => one.key === action.key)
          if (now !== undefined) await run($, now.argv, t.actions[now.key] ?? now.key)
        },
      )

    // Green while there is room, then the warning and the error color of the scheme
    const gauge = (percent: number) => (percent >= 95 ? look.bad : percent >= 80 ? look.warn : look.ok)

    // A ticket key in the branch name becomes a link once a ticket address is set
    const branchText = (branch: string) => {
      const ticket = ticketPattern.length > 0 ? ticketOf(branch) : undefined
      if (ticket === undefined) {
        return (
          <Text dimColor wrap="truncate-end" {...ink}>
            {branch}
          </Text>
        )
      }

      const at = branch.indexOf(ticket)

      return (
        <Text dimColor wrap="truncate-end" {...ink}>
          {branch.slice(0, at)}
          <Link href={ticketHref(ticketPattern, ticket)}>{ticket}</Link>
          {branch.slice(at + ticket.length)}
        </Text>
      )
    }

    const head = (id: string, label: string, count: string, sheet = '') => (
      <Box flexDirection="row" gap={1}>
        {press(`fold:${id}`, foldedNow(id) ? '▸' : '▾', async () => {
          const wasFolded = (await read($, collapsed))[id] ?? foldedNow(id)
          await update($, collapsed, now => ({ ...now, [id]: !wasFolded }))
          // Read right away when the repos are expanded for the first time
          if (id === 'repos' && wasFolded && (await read($, repos)).checkedAt === 0) await refreshRepos($)
          if (id === 'feed' && wasFolded && ((await read($, feed)) ?? NO_FEED).checkedAt === 0) await refreshFeed($)
          // The file may have been edited by hand in the meantime
          if (id === 'todo' && wasFolded) await readTodos($)
          if (id === 'music' && wasFolded) await readMusic($)
          if (id === 'commands' && wasFolded) await readPicks($)
        })}
        <Text bold color={look.accent}>
          {label}
        </Text>
        <Text dimColor wrap="truncate-end" {...ink}>
          {count}
          {sheet.length > 0 ? `${count.length > 0 ? ' ' : ''}· ` : ''}
          {sheet.length > 0 && <Link href={sheet}>{t.sheet}</Link>}
        </Text>
      </Box>
    )

    // Separates two widgets. It takes the row the empty line had, so the pane grows no taller.
    const rule = (
      <Text dimColor wrap="truncate-end" {...ink}>
        {'─'.repeat(Math.max(4, columns - 1))}
      </Text>
    )

    // The elapsed time as a bar with the figures behind it, like the display of a sports watch
    const musicClock = (now: NonNullable<MusicState['now']>) => {
      const position = positionAt(now, musicState.checkedAt)
      const suffix =
        now.durationSeconds > 0
          ? ` ${formatPlayTime(position)} / ${formatPlayTime(now.durationSeconds)}`
          : ` ${formatPlayTime(position)}`
      const width = Math.max(4, columns - 3 - suffix.length)
      const filled = now.durationSeconds > 0 ? barCells((position / now.durationSeconds) * 100, width) : 0

      return (
        <Text wrap="truncate-end" {...ink}>
          <Text color={look.accent}>{'█'.repeat(filled)}</Text>
          <Text dimColor>{'█'.repeat(width - filled)}</Text>
          {suffix}
        </Text>
      )
    }

    // A bar as /usage draws it: the used share in color, the rest dimmed, the figure behind it
    const meter = (label: string, percent: number, footer: string) => {
      // The figure has a fixed width so that all bars end in the same column
      const suffix = `${String(Math.round(percent)).padStart(4)} %`
      const width = Math.max(6, columns - 4 - suffix.length)
      const filled = barCells(percent, width)

      return (
        <Box flexDirection="column">
          <Text bold wrap="truncate-end" {...ink}>
            {label}
          </Text>
          <Text wrap="truncate-end" {...ink}>
            <Text color={gauge(percent)}>{'█'.repeat(filled)}</Text>
            <Text dimColor>{'█'.repeat(width - filled)}</Text>
            {suffix}
          </Text>
          {footer.length > 0 && (
            <Text dimColor wrap="truncate-end" {...ink}>
              {footer}
            </Text>
          )}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" flexGrow={1} {...ground} {...tall}>
        <Text wrap="truncate-end">
          <Text bold color={look.title}>
            {heading}
          </Text>
          <Text dimColor {...ink}>
            {` v${VERSION} · `}
            <Link href={AUTHOR_URL}>{AUTHOR}</Link>
            {TAGLINE}
          </Text>
        </Text>
        <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
          <Text bold color={look.accent}>
            {t.colors}
          </Text>
          {press('theme:prev', '◂', () => stepTheme($, -1))}
          <Text {...ink}>{themeName}</Text>
          {press('theme:next', '▸', () => stepTheme($, 1))}
          <Text dimColor {...ink}>
            ·
          </Text>
          {press('lang:next', language.toUpperCase(), () => stepLanguage($))}
          <Text dimColor {...ink}>
            ·
          </Text>
          <Text {...ink}>
            <Link href={REPO_URL}>GitHub</Link>
          </Text>
        </Box>
        {!isConfirmed && (
          <Box flexDirection="column">
            <Text> </Text>
            <Box flexDirection="column" borderStyle="round" borderColor={look.warn} paddingX={1}>
              <Text bold color={look.warn}>
                {t.noticeTitle}
              </Text>
              <Text wrap="wrap" {...ink}>
                {t.notice}
              </Text>
              <Box flexDirection="row">
                {press('notice:accept', t.accept, async () => {
                  await update($, accepted, () => true)
                  await $.store.set('accepted', 'yes')
                })}
              </Box>
            </Box>
          </Box>
        )}
        {rule}

        {head('files', t.files, list.length > 0 ? `${t.fileCount(list.length)} · ${formatSize(total, language)}` : '')}
        {!isFolded('files') && list.length === 0 && (
          <Box marginLeft={2}>
            <Text dimColor wrap="wrap" {...ink}>
              {t.nothingWritten}
            </Text>
          </Box>
        )}
        {!isFolded('files') &&
          shownFiles.map(file => {
            const { dir, name } = splitPath(file.path)
            // The number is right-aligned, the lines below are indented by its width
            const number = `${String(file.no).padStart(numberWidth)} `
            const indent = ' '.repeat(number.length + 2)
            const isGone = file.isGone === true

            return (
              <Box flexDirection="column">
                <Text wrap="truncate-middle" {...ink}>
                  <Text dimColor>{number}</Text>
                  <Text color={isGone ? look.bad : file.isNew ? look.ok : look.warn}>
                    {isGone ? '- ' : file.isNew ? '+ ' : '~ '}
                  </Text>
                  {isGone ? (
                    <Text bold strikethrough>
                      {name}
                    </Text>
                  ) : (
                    <Link href={fileHref(file.path)}>
                      <Text bold>{name}</Text>
                    </Link>
                  )}
                </Text>
                <Text dimColor wrap="truncate-start" {...ink}>
                  {indent}
                  <Link href={fileHref(dir)}>{shortenDir(dir, columns - indent.length)}</Link>
                </Text>
                <Text dimColor wrap="truncate-end" {...ink}>
                  {indent}
                  {isGone ? t.gone : `${formatSize(file.size, language)} · ${formatStamp(file.mtimeMs, language)}`}
                  {file.writes > 1 ? ` · ${file.writes}x` : ''}
                </Text>
                <Box flexDirection="row" flexWrap="wrap" columnGap={1} marginLeft={indent.length}>
                  {!isGone &&
                    hostInfo.terminal !== 'none' &&
                    editor.length > 0 &&
                    press(
                      `edit:${file.path}`,
                      editorName,
                      async () => {
                        const argv = openEditorArgv(hostInfo, editor, file.path, await $.session.cwd())
                        if (argv !== undefined) await run($, argv, editorName)
                      },
                      true,
                    )}
                  {!isGone &&
                    press(
                      `open:${file.path}`,
                      t.open,
                      () => run($, openDefaultArgv(hostInfo, file.path), t.open),
                      true,
                    )}
                  {press(
                    `copy-path:${file.path}`,
                    t.copyPath,
                    async () => {
                      if (await runHost($, copyTextArgv(hostInfo, file.path), t.copyPath))
                        $.ui.toast(t.copied(t.copyPath))
                    },
                    true,
                  )}
                  {!isGone &&
                    press(
                      `copy-content:${file.path}`,
                      t.copyContent,
                      async () => {
                        if (await runHost($, copyFileArgv(hostInfo, file.path), t.copyContent))
                          $.ui.toast(t.copied(name))
                      },
                      true,
                    )}
                </Box>
              </Box>
            )
          })}
        {!isFolded('files') && pageCount > 1 && (
          <Box flexDirection="row" columnGap={1} marginLeft={2}>
            {press('files:prev', '◂', () => update($, filePage, () => (page + pageCount - 1) % pageCount))}
            <Text dimColor {...ink}>
              {t.range(page * fileRoom + 1, page * fileRoom + shownFiles.length, list.length)}
            </Text>
            {press('files:next', '▸', () => update($, filePage, () => (page + 1) % pageCount))}
          </Box>
        )}
        {!isFolded('files') && list.length > 0 && (
          <Box flexDirection="row" marginLeft={2}>
            {press(
              'leeren',
              t.clearList,
              async () => {
                await update($, files, () => [])
                await update($, filePage, () => 0)
              },
              true,
            )}
          </Box>
        )}

        {rule}
        {head(
          'terminal',
          t.terminal,
          hostInfo.terminal === 'wt' ? 'Windows Terminal' : hostInfo.terminal === 'none' ? '' : hostInfo.terminal,
          hostInfo.terminal === 'wt' ? CHEAT_SHEET : '',
        )}
        {!isFolded('terminal') && actions.length === 0 && (
          <Box marginLeft={2}>
            <Text dimColor wrap="wrap" {...ink}>
              {t.terminalHints[hostInfo.hint ?? ''] ?? t.noTerminal}
            </Text>
          </Box>
        )}
        {!isFolded('terminal') && actions.length > 0 && (
          <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
            <Box flexDirection="row" gap={1}>
              <Text {...ink}>Split</Text>
              {splits.map(termButton)}
            </Box>
            <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
              {others.map(termButton)}
            </Box>
          </Box>
        )}

        {rule}
        {head('repos', t.repos, repoState.list.length > 0 ? t.reposCount(dirty.length, repoState.list.length) : '')}
        {!isFolded('repos') && roots.length === 0 && (
          <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
            <Text dimColor wrap="wrap" {...ink}>
              {t.noFolder}
            </Text>
            {press('repos:pick', t.pickFolder, () => pickReposRoot($))}
          </Box>
        )}
        {!isFolded('repos') && note.length > 0 && (
          <Text color={look.warn} wrap="wrap">
            {'  '}
            {note}
          </Text>
        )}
        {!isFolded('repos') &&
          roots.map(root => {
            const here = shownRepos.filter(repo => (repo.root ?? root) === root)
            if (here.length === 0) return null

            return (
              <Box flexDirection="column">
                {roots.length > 1 && (
                  <Text dimColor wrap="truncate-start" {...ink}>
                    {'  '}
                    {shortenDir(root, columns - 2)}
                  </Text>
                )}
                {here.map(repo => (
                  <Box flexDirection="row" gap={1}>
                    <Box flexShrink={0}>
                      <Text {...ink}>
                        <Text color={!repo.isRead || repo.behind > 0 ? look.bad : look.warn}>{'  ● '}</Text>
                        <Text bold>{repo.name}</Text>
                        <Text color={look.warn}>{` ${repo.isRead ? repoCounts(repo) : t.unreadable}`}</Text>
                      </Text>
                    </Box>
                    {/* The button stands before the branch: a long branch name is cut, the button never is */}
                    {repo.isRead && (repo.dir ?? '').length > 0 && (
                      <Box flexShrink={0}>
                        {press(`pull:${repo.dir}`, pulling === repo.dir ? dots : t.pull, () => pullRepo($, repo))}
                      </Box>
                    )}
                    {hostInfo.terminal !== 'none' && (repo.dir ?? '').length > 0 && (
                      <Box flexShrink={0}>
                        {press(`shell:${repo.dir}`, '>_', async () => {
                          const split = terminalActions(hostInfo, repo.dir).find(one => one.key === 'split-right')
                          if (split !== undefined) await run($, split.argv, repo.name)
                        })}
                      </Box>
                    )}
                    <Box flexShrink={1}>{branchText(repo.branch)}</Box>
                  </Box>
                ))}
              </Box>
            )
          })}
        {!isFolded('repos') && repoPageCount > 1 && (
          <Box flexDirection="row" columnGap={1} marginLeft={2}>
            {press('repos:prev', '◂', () =>
              update($, repoPage, () => (shownRepoPage + repoPageCount - 1) % repoPageCount),
            )}
            <Text dimColor {...ink}>
              {t.range(shownRepoPage * repoRoom + 1, shownRepoPage * repoRoom + shownRepos.length, dirty.length)}
            </Text>
            {press('repos:next', '▸', () => update($, repoPage, () => (shownRepoPage + 1) % repoPageCount))}
          </Box>
        )}
        {!isFolded('repos') && repoState.list.length > 0 && dirty.length === 0 && (
          <Text color={look.ok}>
            {'  '}
            {t.allClean}
          </Text>
        )}
        {!isFolded('repos') && roots.length > 0 && (
          <Box flexDirection="column" marginLeft={2}>
            {roots.map(root => (
              <Box flexDirection="row" gap={1}>
                {press(
                  `repos:remove:${root}`,
                  '×',
                  async () =>
                    setReposRoots(
                      $,
                      rootsOf(await read($, repos)).filter(one => one !== root),
                    ),
                  true,
                )}
                <Text dimColor wrap="truncate-start" {...ink}>
                  {shortenDir(root, columns - 6)}
                </Text>
              </Box>
            ))}
            <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
              {press(
                'repos:refresh',
                repoState.isBusy && !repoState.isFetching ? working(t.reading) : t.reread,
                () => refreshRepos($),
                true,
              )}
              {press(
                'repos:fetch',
                repoState.isFetching ? working(t.fetching) : t.fetchAll,
                () => fetchAllRepos($),
                true,
              )}
              {/* Pulling changes the working trees of many repos at once, so it needs a second press */}
              {press(
                'repos:sync',
                isSyncingAll ? working(t.syncing) : armedKey === 'repos:sync' ? t.confirmRun : t.syncAll,
                async () => {
                  if (await isSecondPress($, 'repos:sync')) await syncAllRepos($)
                },
                true,
              )}
              {press('repos:pick', t.addFolder, () => pickReposRoot($), true)}
              <Text dimColor {...ink}>
                {repoState.checkedAt > 0 ? formatClock(repoState.checkedAt) : ''}
              </Text>
            </Box>
          </Box>
        )}

        {isFeedOn && rule}
        {isFeedOn &&
          head(
            'feed',
            t.feed,
            feedState.checkedAt > 0 && feedNote.length === 0
              ? t.feedCount(feedState.list.length, formatDay(feedState.since, language))
              : '',
          )}
        {isFeedOn && !isFeedFolded && (
          <Box flexDirection="column" marginLeft={2}>
            {feedNote.length > 0 && (
              <Text color={look.warn} wrap="wrap">
                {feedNote}
              </Text>
            )}
            {feedNote.length === 0 && feedState.checkedAt > 0 && feedState.list.length === 0 && (
              <Text color={look.ok}>{t.feedEmpty}</Text>
            )}
            {shownTickets.map(ticket => (
              <Text wrap="truncate-end" {...ink}>
                {ticket.url.length > 0 ? <Link href={ticket.url}>{ticket.key}</Link> : <Text bold>{ticket.key}</Text>}
                <Text dimColor>{` ${ticket.summary}`}</Text>
              </Text>
            ))}
            {feedState.list.length > shownTickets.length && (
              <Text dimColor {...ink}>
                {t.more(feedState.list.length - shownTickets.length)}
              </Text>
            )}
            <Box flexDirection="row" gap={2}>
              {press('feed:refresh', feedState.isBusy ? working(t.reading) : t.reread, () => refreshFeed($), true)}
              <Text dimColor {...ink}>
                {feedState.checkedAt > 0 ? formatClock(feedState.checkedAt) : ''}
              </Text>
            </Box>
          </Box>
        )}

        {rule}
        {head('todo', t.todo, todoNote.length > 0 ? '' : t.todoOpen(openTodos))}
        {!isTodoFolded && (
          <Box flexDirection="column" marginLeft={2}>
            {todoNote.length > 0 && (
              <Text color={look.warn} wrap="wrap">
                {todoNote}
              </Text>
            )}
            {todoNote.length === 0 && todoState.list.length === 0 && todoState.editing === -2 && (
              <Text dimColor {...ink}>
                {t.todoEmpty}
              </Text>
            )}
            {shownTodos.map(item =>
              todoState.editing === item.line && Input !== undefined ? (
                <Input
                  key={TODO_INPUT}
                  value={item.text}
                  submitLabel={t.todoSave}
                  autoFocus
                  onSubmit={value => saveTodo($, item, value)}
                />
              ) : (
                <Box flexDirection="row" columnGap={1}>
                  <Box flexShrink={0} flexDirection="row" columnGap={1}>
                    {press(`todo:done:${item.line}`, item.isDone ? '[x]' : '[ ]', () =>
                      writeTodos($, content => changeTodo(content, item, now => ({ ...now, isDone: !now.isDone }))),
                    )}
                    {press(
                      `todo:remove:${item.line}`,
                      armedKey === `todo:remove:${item.line}` ? t.confirmRun : '✕',
                      async () => {
                        if (await isSecondPress($, `todo:remove:${item.line}`)) {
                          await writeTodos($, content => changeTodo(content, item, () => undefined))
                        }
                      },
                      true,
                    )}
                  </Box>
                  <Box flexShrink={1}>
                    {item.isDone ? (
                      <Text dimColor strikethrough wrap="truncate-end">
                        {item.text}
                      </Text>
                    ) : (
                      // The text is a button, so it can be pressed: twice in a row opens the field
                      <Box {...chip}>
                        <Button
                          key={`todo:text:${item.line}`}
                          plain
                          onPress={async () => {
                            if (await isDoublePress($, `todo:text:${item.line}`)) await editTodo($, item.line)
                          }}
                        >
                          {fitTodoText(item.text, columns - 9)}
                        </Button>
                      </Box>
                    )}
                  </Box>
                </Box>
              ),
            )}
            {sortedTodos.length > shownTodos.length && (
              <Text dimColor {...ink}>
                {t.more(sortedTodos.length - shownTodos.length)}
              </Text>
            )}
            {todoState.editing === -1 && Input !== undefined && (
              <Input
                key={TODO_INPUT}
                placeholder={t.todoPlaceholder}
                submitLabel={t.todoSave}
                autoFocus
                onSubmit={value => saveTodo($, undefined, value)}
              />
            )}
            {todoNote !== t.todoNotes['in-repo'] && (
              <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
                {Input !== undefined && todoState.editing === -2 && press('todo:add', '+', () => editTodo($, -1))}
                {todoState.editing !== -2 && press('todo:cancel', t.todoCancel, () => editTodo($, -2), true)}
                {doneTodos > 0 &&
                  press(
                    'todo:tidy',
                    armedKey === 'todo:tidy' ? t.confirmRun : t.todoTidy(doneTodos),
                    async () => {
                      if (await isSecondPress($, 'todo:tidy')) await archiveDoneTodos($)
                    },
                    true,
                  )}
                {openTodos > 0 &&
                  todoState.editing === -2 &&
                  press(
                    'todo:copy',
                    t.todoCopy,
                    async () => {
                      const message = await copyTodos($)
                      if (message.length > 0) $.ui.toast(message)
                    },
                    true,
                  )}
                {press('todo:refresh', t.reread, () => readTodos($), true)}
              </Box>
            )}
          </Box>
        )}

        {playing !== undefined && rule}
        {playing !== undefined &&
          head('music', t.music, isMusicLive ? (t.musicStates[playing.state] ?? '') : t.musicLast)}
        {playing !== undefined && !isMusicFolded && (
          <Box flexDirection="column" marginLeft={2}>
            {isMusicLive && hasTrack ? (
              <Text bold wrap="truncate-end" {...ink}>
                {trackName(playing)}
              </Text>
            ) : (
              <Text dimColor wrap="truncate-end" {...ink}>
                {hasTrack ? trackName(playing) : t.musicNoTrack}
              </Text>
            )}
            {isMusicLive && hasTrack && musicClock(playing)}
            {isMusicLive && (
              <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
                {playing.commands.includes('previous') &&
                  press('music:previous', '[◂◂]', () => sendMusic($, 'previous'))}
                {playing.commands.includes('play_pause') &&
                  press('music:play_pause', playing.state === 'playing' ? '[❚❚]' : '[▶]', () =>
                    sendMusic($, 'play_pause'),
                  )}
                {playing.commands.includes('next') && press('music:next', '[▸▸]', () => sendMusic($, 'next'))}
                {playing.commands.includes('stop') &&
                  playing.state !== 'stopped' &&
                  press('music:stop', '[■]', () => sendMusic($, 'stop'), true)}
              </Box>
            )}
          </Box>
        )}

        {hasPicks && rule}
        {hasPicks && head('commands', t.commands, '')}
        {hasPicks && !isCommandsFolded && (
          <Box flexDirection="column" marginLeft={2}>
            <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
              {pickState.picked.map(name => press(`quick:${name}`, `/${name}`, () => runQuickCommand($, name)))}
              {press('quick:pick', t.commandsPick, () => openCommandDialog($), true)}
            </Box>
          </Box>
        )}

        {rule}
        {head('session', t.session, '', CLAUDE_SHEET)}
        {!isFolded('session') && (
          <Box flexDirection="column" marginLeft={2}>
            {usageState.measuredAt === 0 && (
              <Text dimColor wrap="wrap" {...ink}>
                {t.noReading}
              </Text>
            )}
            {usageState.limits.map(limit =>
              meter(
                t.limits[limit.kind] ?? limit.kind,
                limit.percentUsed,
                formatReset(limit.resetsAt, usageState.measuredAt, language).replace(/^(?=.)/, `${t.resets} `),
              ),
            )}
            {usageState.measuredAt > 0 &&
              meter(
                t.context,
                contextPercent,
                `${formatTokens(usageState.tokens)} ${t.of} ${formatTokens(usageState.window)}${
                  usageState.usd >= 0 ? ` · ${t.cost} ${formatUsd(usageState.usd, language)}` : ''
                }`,
              )}
            <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
              {press('session:refresh', t.reread, () => readUsage($), true)}
              <Text dimColor {...ink}>
                {usageState.measuredAt > 0 ? formatClock(usageState.measuredAt) : ''}
              </Text>
              {/* Both change the conversation for good, so each needs a second press */}
              {press('session:compact', armedKey === 'session:compact' ? t.confirmRun : '/compact', async () => {
                if (await isSecondPress($, 'session:compact')) await compactSession($)
              })}
              {press('session:clear', armedKey === 'session:clear' ? t.confirmRun : '/clear', async () => {
                if (await isSecondPress($, 'session:clear')) await clearSession($)
              })}
              {!hasPicks && press('session:commands', t.commands, () => openCommandDialog($), true)}
            </Box>
          </Box>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PICK_PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button } = elements
    const Input = 'Input' in elements ? elements.Input : undefined
    const state = await read($, pick)
    const t = textsFor(await languageNow($))
    // The height of the pane body, in tests the value is missing
    const rows = e.props.scroll?.bodyRows ?? e.viewport?.rows ?? 30
    const room = Math.max(3, rows - PICK_FRAME_ROWS)
    const sorted = filterCommands(sortCommands(state.commands, state.picked, PICK_HIDDEN), state.filter)
    const pages = Math.max(1, Math.ceil(sorted.length / room))
    const page = Math.min(state.page, pages - 1)
    const shown = sorted.slice(page * room, (page + 1) * room)
    const turn = (to: number) => update($, pick, now => ({ ...now, page: to }))

    return (
      <Box flexDirection="column">
        <Text dimColor wrap="truncate-end">
          {t.pickSummary(sorted.length, state.picked.length)}
        </Text>
        {Input !== undefined && (
          <Input
            key="pick:filter"
            placeholder={t.pickFilter}
            value={state.filter}
            submitLabel={t.pickFilterSubmit}
            onInput={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
            onSubmit={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
          />
        )}
        {shown.map(command => {
          const isPicked = state.picked.includes(command.name)

          return (
            <Box flexDirection="row" columnGap={1}>
              <Box flexShrink={0}>
                <Button key={`pick:${command.name}`} plain onPress={() => togglePick($, command.name)}>
                  {isPicked ? '[x]' : '[ ]'}
                </Button>
              </Box>
              <Box flexShrink={0} width={5}>
                <Text dimColor>{command.count > 0 ? `${command.count}×` : ''}</Text>
              </Box>
              <Text wrap="truncate-end">{`/${command.name}  ${command.description}`}</Text>
            </Box>
          )
        })}
        <Box flexDirection="row" columnGap={2}>
          {page > 0 && (
            <Button key="pick:back" plain onPress={() => turn(page - 1)}>
              {t.pickBack}
            </Button>
          )}
          {pages > 1 && <Text dimColor>{t.pickPage(page + 1, pages)}</Text>}
          {page < pages - 1 && (
            <Button key="pick:next" plain onPress={() => turn(page + 1)}>
              {t.pickNext}
            </Button>
          )}
          <Button key="pick:close" plain dimColor onPress={() => $.ui.close({ id: PICK_PANE })}>
            {t.pickClose}
          </Button>
        </Box>
      </Box>
    )
  })
}
