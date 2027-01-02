// Sample data for screenshots.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { demoState } from '../demo'
import { FIRST_FOLDED, memory, NO_FEED, NO_FILES, NO_REPOS, NO_TODO, NO_USAGE } from '../state'
import { readUsage } from './session'

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const usage = atom({ plugin: 'turbo-mod', key: 'usage' } as const, NO_USAGE)
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)

/**
 * Shows or hides sample data. What the pane showed before is kept and comes back, the
 * figures of the session are read again right away.
 */
export async function toggleDemo($: EngineInterface): Promise<boolean> {
  if (memory.isDemo) {
    memory.isDemo = false
    const kept = memory.beforeDemo
    memory.beforeDemo = undefined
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
  memory.beforeDemo = {
    usage: (await read($, usage)) ?? NO_USAGE,
    todo: (await read($, todo)) ?? NO_TODO,
    collapsed: await read($, collapsed),
    files: await read($, files),
    feed: (await read($, feed)) ?? NO_FEED,
    repos: await read($, repos),
  }
  memory.isDemo = true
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
