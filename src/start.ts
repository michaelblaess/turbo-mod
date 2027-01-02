// The start of the mod: bringing the state back and running the timers.

import type { EngineInterface, PluginOptions } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { HostInfo } from '../types'
import { TITLE } from './about'
import { readPicks } from './actions/commands'
import { isPaneUp, RUN_TIMEOUT_MS, textOf } from './actions/common'
import { refreshFeed } from './actions/feed'
import { checkFiles } from './actions/files'
import { readMusic } from './actions/music'
import { refreshRepos } from './actions/repos'
import { readUsage } from './actions/session'
import { isInRepo, readTodos } from './actions/todo'
import { commandsPathIn } from './commands'
import type { EffectName } from './effects'
import { EFFECTS, effectFrame } from './effects'
import { detectHost, isPath, splitRoots, whereArgv } from './platform'
import { controlPathIn, statusPathIn } from './retroamp'
import { FIRST_FOLDED, memory, NO_FEED, NO_HOST, NO_MUSIC, NO_PICKS, NO_REPOS, NO_TODO } from './state'
import { findLanguage, textsFor } from './texts'
import { findTheme, STANDARD } from './theme'
import { todoPathIn } from './todo'

const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)
const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const title = atom({ plugin: 'turbo-mod', key: 'title' } as const, TITLE)
const pulse = atom({ plugin: 'turbo-mod', key: 'pulse' } as const, 0)
const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)
const ready = atom({ plugin: 'turbo-mod', key: 'ready' } as const, false)
const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')
const pick = atom({ plugin: 'turbo-mod', key: 'pick' } as const, NO_PICKS)
const lang = atom({ plugin: 'turbo-mod', key: 'lang' } as const, '')
const editorPath = atom({ plugin: 'turbo-mod', key: 'editorPath' } as const, '')
const ticketUrl = atom({ plugin: 'turbo-mod', key: 'ticketUrl' } as const, '')
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)
const music = atom({ plugin: 'turbo-mod', key: 'music' } as const, NO_MUSIC)

const TITLE_FRAMES = 14

const TITLE_FRAME_MS = 70

// One second of rest between two runs
const TITLE_PAUSE_TICKS = Math.round(1000 / TITLE_FRAME_MS)

const FILES_EVERY_MS = 15000

const REPOS_EVERY_MS = 120000

const PULSE_EVERY_MS = 350

const USAGE_EVERY_MS = 60000

// The feed asks a ticket system, so it runs rarely
const FEED_EVERY_MS = 600000

// Once a second while the widget is open, so the time runs like on a watch
const MUSIC_EVERY_MS = 1000

// Folded or without retro-amp only every tenth time, enough to notice it starting
const MUSIC_IDLE_TICKS = 10

/**
 * Looks up the full path of the editor. A new pane inherits the environment of the terminal, where
 * the editor's folder is sometimes missing from PATH even though Claude Code knows it.
 */
async function findEditor($: EngineInterface, hostInfo: HostInfo, editor: string): Promise<string> {
  if (isPath(editor)) {
    const stat = await $.fs.stat(editor).catch(() => undefined)

    return stat !== undefined && stat.kind === 'file' ? editor : ''
  }

  const found = await $.process.run(whereArgv(hostInfo, editor), { timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (found === undefined || found.exitCode !== 0) return ''

  return (found.stdout.split('\n')[0] ?? '').trim()
}

/**
 * Brings the session state back from the store, the options and the environment. Runs again
 * whenever the host has dropped the state, which a /clear does without loading the mod anew.
 */
async function restore($: EngineInterface, options: PluginOptions): Promise<void> {
  // A /clear drops the sample data together with the rest of the state
  memory.isDemo = false
  memory.beforeDemo = undefined
  // Each step may fail on its own, the rest of the start still runs
  const stored = async (key: string): Promise<string> => textOf(await $.store.get(key).catch(() => undefined))
  const language = findLanguage(await stored('lang')) ?? memory.optionLanguage
  await update($, lang, () => language)

  await $.command
    .register({
      name: 'turbo',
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
  memory.isTitleLooping = (await stored('effect')) !== 'aus'
  await update($, armed, () => '')
  await update($, title, () => TITLE)
  await update($, ready, () => true)
}

/**
 * Runs the title through an effect at intervals: effect, one second of rest, next effect.
 * While the pane is not visible, the loop rests.
 */
function startTitleLoop($: EngineInterface): void {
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

    if (!memory.isTitleLooping || !isVisible || position > TITLE_FRAMES) return

    show(position === TITLE_FRAMES ? TITLE : effectFrame(effect, TITLE, position, TITLE_FRAMES, seed))
  })
}

/** The timers of the mod. They survive a /clear, so they start once per module load. */
function startTimers($: EngineInterface): void {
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
export async function start($: EngineInterface, options: PluginOptions): Promise<void> {
  if (memory.isRestoring) return
  if (memory.isStarted && (await read($, ready)) === true) return

  memory.isRestoring = true
  try {
    await restore($, options)
    if (!memory.isStarted) {
      memory.isStarted = true
      startTimers($)
    }
  } finally {
    memory.isRestoring = false
  }
}
