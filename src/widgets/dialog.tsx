// The dialog to tick quick commands.

import type { EngineInterface, RenderInput } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { PICK_PANE, togglePick } from '../actions/commands'
import { languageNow } from '../actions/common'
import { filterCommands, sortCommands } from '../commands'
import { NO_PICKS } from '../state'
import { textsFor } from '../texts'

const pick = atom({ plugin: 'turbo-mod', key: 'pick' } as const, NO_PICKS)

// Lines of the dialog that are no command: the count, the filter, the paging and the close button
const PICK_FRAME_ROWS = 5

// They have buttons of their own in the Claude widget, /turbo is this mod itself
const PICK_HIDDEN = ['compact', 'clear', 'turbo']

/** Draws the dialog: a filter, one page of commands and the paging. */
export async function drawDialog($: EngineInterface, e: RenderInput<'Pane'>) {
  const elements = $.ui.resolve(e)
  const { Box, Text, Button } = elements
  const Input = 'Input' in elements ? elements.Input : undefined
  const state = await read($, pick)
  const t = textsFor(await languageNow($))
  // The height of the pane body, in tests the value is missing
  const rows = e.props.scroll?.bodyRows ?? e.viewport?.rows ?? 30
  const room = Math.max(3, rows - PICK_FRAME_ROWS)
  const sorted = filterCommands(sortCommands(state.commands, state.picked, PICK_HIDDEN), state.filter)
  const pages = Math.max(1, Math.ceil(sorted.length / room))
  const page = Math.min(state.page, pages - 1)
  const shown = sorted.slice(page * room, (page + 1) * room)
  const turn = (to: number) => update($, pick, now => ({ ...now, page: to }))

  return (
    <Box flexDirection="column">
      <Text dimColor wrap="truncate-end">
        {t.pickSummary(sorted.length, state.picked.length)}
      </Text>
      {Input !== undefined && (
        <Input
          key="pick:filter"
          placeholder={t.pickFilter}
          value={state.filter}
          submitLabel={t.pickFilterSubmit}
          onInput={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
          onSubmit={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
        />
      )}
      {shown.map(command => {
        const isPicked = state.picked.includes(command.name)

        return (
          <Box flexDirection="row" columnGap={1}>
            <Box flexShrink={0}>
              <Button key={`pick:${command.name}`} plain onPress={() => togglePick($, command.name)}>
                {isPicked ? '[x]' : '[ ]'}
              </Button>
            </Box>
            <Box flexShrink={0} width={5}>
              <Text dimColor>{command.count > 0 ? `${command.count}×` : ''}</Text>
            </Box>
            <Text wrap="truncate-end">{`/${command.name}  ${command.description}`}</Text>
          </Box>
        )
      })}
      <Box flexDirection="row" columnGap={2}>
        {page > 0 && (
          <Button key="pick:back" plain onPress={() => turn(page - 1)}>
            {t.pickBack}
          </Button>
        )}
        {pages > 1 && <Text dimColor>{t.pickPage(page + 1, pages)}</Text>}
        {page < pages - 1 && (
          <Button key="pick:next" plain onPress={() => turn(page + 1)}>
            {t.pickNext}
          </Button>
        )}
        <Button key="pick:close" plain dimColor onPress={() => $.ui.close({ id: PICK_PANE })}>
          {t.pickClose}
        </Button>
      </Box>
    </Box>
  )
}
