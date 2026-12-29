// What every widget draws with: the state read once per rendering, the layout and the shared parts.

import type { EngineInterface, RenderInput } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { TITLE } from '../about'
import { readPicks } from '../actions/commands'
import { languageNow } from '../actions/common'
import { refreshFeed } from '../actions/feed'
import { readMusic } from '../actions/music'
import { refreshRepos, rootsOf } from '../actions/repos'
import { readTodos } from '../actions/todo'
import { buttonLines } from '../commands'
import { dotsFor, workingLabel } from '../format'
import { isClean } from '../git'
import { terminalActions } from '../platform'
import { isLive, trackName } from '../retroamp'
import { FIRST_FOLDED, NO_FEED, NO_FILES, NO_HOST, NO_MUSIC, NO_PICKS, NO_REPOS, NO_TODO, NO_USAGE } from '../state'
import { textsFor } from '../texts'
import { lookFor, STANDARD } from '../theme'
import { sortTodos } from '../todo'

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)
const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const title = atom({ plugin: 'turbo-mod', key: 'title' } as const, TITLE)
const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)
const repoPage = atom({ plugin: 'turbo-mod', key: 'repoPage' } as const, 0)
const pulse = atom({ plugin: 'turbo-mod', key: 'pulse' } as const, 0)
const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)
const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')
const pick = atom({ plugin: 'turbo-mod', key: 'pick' } as const, NO_PICKS)
const editorPath = atom({ plugin: 'turbo-mod', key: 'editorPath' } as const, '')
const usage = atom({ plugin: 'turbo-mod', key: 'usage' } as const, NO_USAGE)
const ticketUrl = atom({ plugin: 'turbo-mod', key: 'ticketUrl' } as const, '')
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)
const music = atom({ plugin: 'turbo-mod', key: 'music' } as const, NO_MUSIC)

// Dirty repos per page and files that always stay visible, the host scrolls the pane beyond that
const REPO_PAGE = 6

const MIN_FILES = 3

const MAX_FEED_ROWS = 8

const MAX_TODO_ROWS = 12

/** Reads the state once and works out the layout. The files get the rows the other widgets leave. */
export async function readView($: EngineInterface, e: RenderInput<'Pane'>, editorName: string) {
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

  return {
    editorName,
    Box,
    Text,
    Link,
    Button,
    Input,
    list,
    repoState,
    hostInfo,
    themeName,
    look,
    heading,
    armedKey,
    isConfirmed,
    language,
    t,
    editor,
    usageState,
    feedState,
    todoState,
    ticketPattern,
    musicState,
    contextPercent,
    columns,
    ink,
    ground,
    tall,
    chip,
    isFolded,
    isTodoFolded,
    actions,
    dirty,
    total,
    note,
    repoRoom,
    repoPageCount,
    shownRepoPage,
    roots,
    pulling,
    dots,
    working,
    isFeedOn,
    isFeedFolded,
    shownTickets,
    feedNote,
    sortedTodos,
    shownTodos,
    openTodos,
    doneTodos,
    todoNote,
    playing,
    isMusicFolded,
    isMusicLive,
    hasTrack,
    pickState,
    hasPicks,
    isCommandsFolded,
    fileRoom,
    pageCount,
    page,
    shownFiles,
    numberWidth,
    shownRepos,
    press,
    head,
    rule,
  }
}

export type View = Awaited<ReturnType<typeof readView>>
