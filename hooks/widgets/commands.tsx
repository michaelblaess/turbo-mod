// Widget: the ticked quick commands.

import type { EngineInterface } from 'claude-code'
import { openCommandDialog, runQuickCommand } from '../actions/commands'
import type { View } from './view'

export function commandsWidget($: EngineInterface, view: View) {
  const { Box, t, pickState, hasPicks, isCommandsFolded, press, head, rule } = view

  return [
    hasPicks && rule,
    hasPicks && head('commands', t.commands, ''),
    hasPicks && !isCommandsFolded && (
      <Box flexDirection="column" marginLeft={2}>
        <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
          {pickState.picked.map(name => press(`quick:${name}`, `/${name}`, () => runQuickCommand($, name)))}
          {press('quick:pick', t.commandsPick, () => openCommandDialog($), true)}
        </Box>
      </Box>
    ),
  ]
}
