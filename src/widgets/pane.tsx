// The pane as a whole: the order of the widgets.

import type { EngineInterface, RenderInput } from 'claude-code'
import { commandsWidget } from './commands'
import { feedWidget } from './feed'
import { filesWidget } from './files'
import { headerWidget } from './header'
import { musicWidget } from './music'
import { reposWidget } from './repos'
import { sessionWidget } from './session'
import { terminalWidget } from './terminal'
import { todoWidget } from './todo'
import { readView } from './view'

/** Draws the pane. Nothing is written here, the start runs beforehand or right after. */
export async function drawPane($: EngineInterface, e: RenderInput<'Pane'>, editorName: string) {
  const view = await readView($, e, editorName)
  const { Box, ground, tall } = view

  return (
    <Box flexDirection="column" flexGrow={1} {...ground} {...tall}>
      {headerWidget($, view)}
      {filesWidget($, view)}
      {terminalWidget($, view)}
      {reposWidget($, view)}
      {feedWidget($, view)}
      {todoWidget($, view)}
      {musicWidget($, view)}
      {commandsWidget($, view)}
      {sessionWidget($, view)}
    </Box>
  )
}
