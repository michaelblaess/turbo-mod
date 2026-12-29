// The Claude session: its figures, /compact and /clear.

import type { EngineInterface } from 'claude-code'
import { atom, update } from 'claude-code'
import { memory, NO_USAGE } from '../state'
import { textsFor } from '../texts'
import { languageNow } from './common'

const usage = atom({ plugin: 'turbo-mod', key: 'usage' } as const, NO_USAGE)

type Reading = {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]
  cost?: { usd: number }
}

/** Keeps what the host measured: context window, rate-limit windows and cost. */
export async function keepUsage($: EngineInterface, reading: Reading): Promise<void> {
  if (memory.isDemo) return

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

/** Asks the host for its current figures. Costs no request, the host has them at hand. */
export async function readUsage($: EngineInterface): Promise<void> {
  const reading = await $.session.usage().catch(() => undefined)
  if (reading !== undefined) await keepUsage($, reading).catch(() => undefined)
}

/** Compacts the conversation as /compact does, then reads the figures again. */
export async function compactSession($: EngineInterface): Promise<void> {
  const t = textsFor(await languageNow($))
  const result = await $.session.compact().catch(() => undefined)
  if (result === undefined) $.ui.toast(t.hostFailed('/compact'))
  // The host says why it did not compact, for example when there is nothing to compact yet
  else $.ui.toast(typeof result.skip === 'string' ? `/compact: ${result.skip}` : t.compacted)
  await readUsage($)
}

/** Starts a fresh conversation as /clear does. */
export async function clearSession($: EngineInterface): Promise<void> {
  const result = await $.command.run({ command: 'clear' }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed('/clear'))
}
