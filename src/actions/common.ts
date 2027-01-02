// What several actions share: language, confirmation, starting a program, reading a file.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { PANE } from '../about'
import type { HostCommand } from '../platform'
import { memory } from '../state'
import type { Lang } from '../texts'
import { findLanguage, textsFor } from '../texts'

const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)
const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')
const lang = atom({ plugin: 'turbo-mod', key: 'lang' } as const, '')

export const RUN_TIMEOUT_MS = 10000

// Fetch and pull talk to a server
export const NET_TIMEOUT_MS = 60000

export const ARMED_MS = 5000

export async function languageNow($: EngineInterface): Promise<Lang> {
  return findLanguage(await read($, lang)) ?? memory.optionLanguage
}

export const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

export async function isPaneUp($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some(pane => pane.id === PANE && pane.isPlaced)
}

/** True once the notice of the first start is confirmed, otherwise says so in a toast. */
export async function isAccepted($: EngineInterface): Promise<boolean> {
  if ((await read($, accepted)) === true) return true
  $.ui.toast(textsFor(await languageNow($)).acceptFirst)

  return false
}

/**
 * True on the second press of a button within a few seconds, the first press only arms it.
 * For everything that cannot be undone.
 */
export async function isSecondPress($: EngineInterface, key: string): Promise<boolean> {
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

/** One write after the other: each reads its file first, so two at once would lose the first. */
export const queued = () => {
  let last: Promise<unknown> = Promise.resolve()

  return function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = last.then(work)
    last = result.catch(() => undefined)

    return result
  }
}

/** The text of a file. A missing file is empty text, `undefined` a file that cannot be read. */
export async function loadText($: EngineInterface, path: string): Promise<string | undefined> {
  if (!(await $.fs.exists(path).catch(() => false))) return ''

  return $.fs
    .read(path)
    .then(content => (typeof content === 'string' ? content : undefined))
    .catch(() => undefined)
}

/** Starts a program on the machine and shows a toast if that fails. True if it ran without complaint. */
export async function run(
  $: EngineInterface,
  argv: readonly string[],
  what: string,
  env: Record<string, string> = {},
): Promise<boolean> {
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
export function runHost($: EngineInterface, command: HostCommand, what: string): Promise<boolean> {
  return run($, command.argv, what, command.env)
}
