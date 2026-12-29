// The ticket feed: running its command.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { parseFeed } from '../feed'
import { splitCommand } from '../platform'
import { FIRST_FOLDED, memory, NO_FEED, putFeed } from '../state'
import { isAccepted } from './common'

const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)

const FEED_TIMEOUT_MS = 30000

/** Runs the feed command and keeps the tickets it prints. */
export async function refreshFeed($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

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
export async function setFeed($: EngineInterface, command: string): Promise<void> {
  await update($, feed, () => ({ ...NO_FEED, command }))
  await $.store.set('feedCommand', command)
  if (command.length > 0) {
    await update($, collapsed, now => ({ ...now, feed: false }))
    await refreshFeed($)
  }
}
