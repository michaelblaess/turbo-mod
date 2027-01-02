// Widget: limits, context and cost of the session.

import type { EngineInterface } from 'claude-code'
import { openCommandDialog } from '../actions/commands'
import { isSecondPress } from '../actions/common'
import { clearSession, compactSession, readUsage } from '../actions/session'
import { barCells, formatClock, formatContextSize, formatReset, formatUsd } from '../format'
import { CLAUDE_SHEET } from '../platform'
import type { View } from './view'

export function sessionWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    look,
    armedKey,
    language,
    t,
    usageState,
    contextPercent,
    columns,
    ink,
    isFolded,
    hasPicks,
    press,
    head,
    rule,
  } = view

  // Green while there is room, then the warning and the error color of the scheme
  const gauge = (percent: number) => (percent >= 95 ? look.bad : percent >= 80 ? look.warn : look.ok)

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

  return [
    rule,
    head('session', t.session, '', CLAUDE_SHEET),
    !isFolded('session') && (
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
            `${formatContextSize(usageState.tokens)} ${t.of} ${formatContextSize(usageState.window)}${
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
    ),
  ]
}
