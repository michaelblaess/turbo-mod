// retro-amp: reading its status and leaving a command.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { MusicCommand } from '../retroamp'
import { parseNowPlaying } from '../retroamp'
import { memory, NO_MUSIC } from '../state'
import { textsFor } from '../texts'
import { languageNow } from './common'

const music = atom({ plugin: 'turbo-mod', key: 'music' } as const, NO_MUSIC)

// retro-amp looks for a command every half second, the reading after that shows the result
const MUSIC_AFTER_COMMAND_MS = 800

/** Reads the status file of retro-amp. Without the file the widget disappears. */
export async function readMusic($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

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
export async function sendMusic($: EngineInterface, command: MusicCommand): Promise<void> {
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
