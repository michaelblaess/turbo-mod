// Title, color scheme, language and the notice of the first start.

import type { EngineInterface } from 'claude-code'
import { atom, update } from 'claude-code'
import { AUTHOR, AUTHOR_URL, REPO_URL, TAGLINE, VERSION } from '../about'
import { stepLanguage, stepTheme } from '../actions/look'
import type { View } from './view'

const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)

export function headerWidget($: EngineInterface, view: View) {
  const { Box, Text, Link, themeName, look, heading, isConfirmed, language, t, ink, press } = view

  return [
    <Text wrap="truncate-end">
      <Text bold color={look.title}>
        {heading}
      </Text>
      <Text dimColor {...ink}>
        {` v${VERSION} · `}
        <Link href={AUTHOR_URL}>{AUTHOR}</Link>
        {TAGLINE}
      </Text>
    </Text>,
    <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
      <Text bold color={look.accent}>
        {t.colors}
      </Text>
      {press('theme:prev', '◂', () => stepTheme($, -1))}
      <Text {...ink}>{themeName}</Text>
      {press('theme:next', '▸', () => stepTheme($, 1))}
      <Text dimColor {...ink}>
        ·
      </Text>
      {press('lang:next', language.toUpperCase(), () => stepLanguage($))}
      <Text dimColor {...ink}>
        ·
      </Text>
      <Text {...ink}>
        <Link href={REPO_URL}>GitHub</Link>
      </Text>
    </Box>,
    !isConfirmed && (
      <Box flexDirection="column">
        <Text> </Text>
        <Box flexDirection="column" borderStyle="round" borderColor={look.warn} paddingX={1}>
          <Text bold color={look.warn}>
            {t.noticeTitle}
          </Text>
          <Text wrap="wrap" {...ink}>
            {t.notice}
          </Text>
          <Box flexDirection="row">
            {press('notice:accept', t.accept, async () => {
              await update($, accepted, () => true)
              await $.store.set('accepted', 'yes')
            })}
          </Box>
        </Box>
      </Box>
    ),
  ]
}
