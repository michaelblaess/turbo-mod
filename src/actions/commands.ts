// The quick commands: the dialog, the ticks and running one.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { countSlashCommands, formatCommandFile, historyPathIn, parseCommandFile, withPick } from '../commands'
import { NO_PICKS } from '../state'
import { textsFor } from '../texts'
import { languageNow, loadText, queued, textOf } from './common'

const pick = atom({ plugin: 'turbo-mod', key: 'pick' } as const, NO_PICKS)

// The quick commands are ticked in a second pane, a dialog. The ticks live in a Markdown file.
export const PICK_PANE = 'turbo-befehle'

const inPickQueue = queued()

/** Reads the ticked commands from their file. A missing or unreadable file keeps what is known. */
export async function readPicks($: EngineInterface): Promise<void> {
  const state = await read($, pick)
  if (state.path.length === 0) return

  const content = await loadText($, state.path)
  if (content === undefined) return

  await update($, pick, now => ({ ...now, picked: parseCommandFile(content) }))
}

/**
 * Ticks or unticks a command and writes the choice to its file. The file is read anew, another
 * session may have changed it. A file that cannot be read stays as it is, like a failed write this
 * shows a toast.
 */
export function togglePick($: EngineInterface, name: string): Promise<void> {
  return inPickQueue(() => togglePickNow($, name))
}

async function togglePickNow($: EngineInterface, name: string): Promise<void> {
  const before = await read($, pick)
  const isPicked = !before.picked.includes(name)
  const content = before.path.length === 0 ? undefined : await loadText($, before.path)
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
export async function openCommandDialog(
  $: EngineInterface,
): Promise<{ count: number; isPlaced: boolean; reason: string }> {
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
export async function runQuickCommand($: EngineInterface, name: string): Promise<void> {
  const result = await $.command.run({ command: name }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed(`/${name}`))
}
