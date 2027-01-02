// Color scheme and language.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { Lang } from '../texts'
import { LANGUAGES } from '../texts'
import { STANDARD, themeNames } from '../theme'
import { languageNow } from './common'

const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const lang = atom({ plugin: 'turbo-mod', key: 'lang' } as const, '')

/** Switches to the next or previous color scheme and remembers it for this machine. */
export async function stepTheme($: EngineInterface, step: number): Promise<void> {
  const names = themeNames()
  const current = Math.max(0, names.indexOf(await read($, theme)))
  const next = names[(current + step + names.length) % names.length] ?? STANDARD
  await update($, theme, () => next)
  await $.store.set('theme', next)
}

/** Changes the language and remembers it for this machine. */
export async function setLanguage($: EngineInterface, language: Lang): Promise<void> {
  await update($, lang, () => language)
  await $.store.set('lang', language)
}

/** Switches to the next language. */
export async function stepLanguage($: EngineInterface): Promise<void> {
  const current = Math.max(0, LANGUAGES.indexOf(await languageNow($)))
  await setLanguage($, LANGUAGES[(current + 1) % LANGUAGES.length] ?? 'en')
}
