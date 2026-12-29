// Widget: splitting and closing panes of the terminal.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { ARMED_MS, run } from '../actions/common'
import { CHEAT_SHEET, terminalActions } from '../platform'
import type { View } from './view'

const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')

// The three splits share one row, each as an arrow in the direction the new pane opens
const SPLIT_SYMBOLS: Record<string, string> = {
  'split-left': '[←]',
  'split-right': '[→]',
  'split-down': '[↓]',
}

export function terminalWidget($: EngineInterface, view: View) {
  const { Box, Text, hostInfo, armedKey, t, ink, isFolded, actions, press, head, rule } = view

  const splits = actions.filter(action => action.key in SPLIT_SYMBOLS)
  const others = actions.filter(action => !(action.key in SPLIT_SYMBOLS))
  const termButton = (action: (typeof actions)[number]) =>
    press(
      `term:${action.key}`,
      armedKey === action.key && action.needsConfirm === true
        ? t.confirmClose
        : (SPLIT_SYMBOLS[action.key] ?? t.actions[action.key] ?? action.key),
      async () => {
        // A command that closes something needs two presses within a few seconds
        if (action.needsConfirm === true && (await read($, armed)) !== action.key) {
          await update($, armed, () => action.key)
          $.clock.after(ARMED_MS, () => {
            void update($, armed, now => (now === action.key ? '' : now))
          })

          return
        }

        await update($, armed, () => '')
        const cwd = await $.session.cwd()
        const now = terminalActions(hostInfo, cwd).find(one => one.key === action.key)
        if (now !== undefined) await run($, now.argv, t.actions[now.key] ?? now.key)
      },
    )

  return [
    rule,
    head(
      'terminal',
      t.terminal,
      hostInfo.terminal === 'wt' ? 'Windows Terminal' : hostInfo.terminal === 'none' ? '' : hostInfo.terminal,
      hostInfo.terminal === 'wt' ? CHEAT_SHEET : '',
    ),
    !isFolded('terminal') && actions.length === 0 && (
      <Box marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.terminalHints[hostInfo.hint ?? ''] ?? t.noTerminal}
        </Text>
      </Box>
    ),
    !isFolded('terminal') && actions.length > 0 && (
      <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
        <Box flexDirection="row" gap={1}>
          <Text {...ink}>Split</Text>
          {splits.map(termButton)}
        </Box>
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {others.map(termButton)}
        </Box>
      </Box>
    ),
  ]
}
