// The state of the mod: what the host keeps for the session, and what holds per module load.
// Claude Code reads from the source which values a file uses. Each file therefore names its own with
// `atom`, the values they start with stand here once.

import type { EngineInterface } from 'claude-code'
import { atom, update } from 'claude-code'
import type { FeedState, FileEntry, HostInfo, MusicState, ReposState, TodoState, UsageState } from '../types'
import type { CommandEntry } from './commands'
import type { Lang } from './texts'

export const NO_REPOS: ReposState = {
  roots: [],
  list: [],
  checkedAt: 0,
  isBusy: false,
  isFetching: false,
  pulling: '',
  note: '',
}

export const NO_HOST: HostInfo = { os: 'linux', terminal: 'none' }

export const NO_FEED: FeedState = { command: '', list: [], since: '', checkedAt: 0, isBusy: false, note: '' }

export const NO_USAGE: UsageState = { measuredAt: 0, tokens: 0, window: 0, limits: [], usd: -1 }

export const NO_TODO: TodoState = { path: '', list: [], editing: -2, checkedAt: 0, note: '' }

export const NO_MUSIC: MusicState = { statusPath: '', controlPath: '', checkedAt: 0 }

export const NO_FILES: FileEntry[] = []

// The repo overview starts collapsed so that git does not run unasked
export const FIRST_FOLDED: Record<string, boolean> = { repos: true }

type PickState = {
  commands: CommandEntry[]
  picked: string[]
  path: string
  placed: string
  filter: string
  page: number
}

export const NO_PICKS: PickState = { commands: [], picked: [], path: '', placed: '', filter: '', page: 0 }

/**
 * What applies per module load and not per session: after a reload the timers are gone and the
 * start runs again. One object, since an importing file cannot assign to a variable.
 */
export const memory: {
  isStarted: boolean
  isRestoring: boolean
  isTitleLooping: boolean
  /** The last press on the text of a task, for the double click that opens the field. */
  lastTextPress: { key: string; at: number }
  /** While sample data is shown, nothing real may be read or written into the pane. */
  isDemo: boolean
  /** True while [sync all] works through the repos, so its button shows the dots and [pull] does not. */
  isSyncingAll: boolean
  /** What the pane showed before the sample data. */
  beforeDemo:
    | {
        files: FileEntry[]
        repos: ReposState
        feed: FeedState
        usage: UsageState
        todo: TodoState
        collapsed: Record<string, boolean>
      }
    | undefined
  /** The language from the options, it applies until the start has read the remembered choice. */
  optionLanguage: Lang
} = {
  isStarted: false,
  isRestoring: false,
  isTitleLooping: true,
  lastTextPress: { key: '', at: 0 },
  isDemo: false,
  isSyncingAll: false,
  beforeDemo: undefined,
  optionLanguage: 'en',
}

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)

/**
 * Changes the repos, feed or files from work that may still run when the sample data comes up. Its
 * result then goes to what is kept for later and never into the sample.
 */
export async function putRepos($: EngineInterface, change: (now: ReposState) => ReposState): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.repos = change(memory.beforeDemo.repos)
  else await update($, repos, change)
}

export async function putFeed($: EngineInterface, change: (now: FeedState) => FeedState): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.feed = change(memory.beforeDemo.feed)
  else await update($, feed, change)
}

export async function putFiles($: EngineInterface, change: (now: FileEntry[]) => FileEntry[]): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.files = change(memory.beforeDemo.files)
  else await update($, files, change)
}
