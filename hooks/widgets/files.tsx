// Widget: the files Claude wrote.

import type { EngineInterface } from 'claude-code'
import { atom, update } from 'claude-code'
import { run, runHost } from '../actions/common'
import { fileHref, formatSize, formatStamp, shortenDir, splitPath } from '../format'
import { copyFileArgv, copyTextArgv, openDefaultArgv, openEditorArgv } from '../platform'
import { NO_FILES } from '../state'
import type { View } from './view'

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)

export function filesWidget($: EngineInterface, view: View) {
  const {
    editorName,
    Box,
    Text,
    Link,
    list,
    hostInfo,
    look,
    language,
    t,
    editor,
    columns,
    ink,
    isFolded,
    total,
    fileRoom,
    pageCount,
    page,
    shownFiles,
    numberWidth,
    press,
    head,
    rule,
  } = view

  return [
    rule,
    head('files', t.files, list.length > 0 ? `${t.fileCount(list.length)} · ${formatSize(total, language)}` : ''),
    !isFolded('files') && list.length === 0 && (
      <Box marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.nothingWritten}
        </Text>
      </Box>
    ),
    !isFolded('files') &&
      shownFiles.map(file => {
        const { dir, name } = splitPath(file.path)
        // The number is right-aligned, the lines below are indented by its width
        const number = `${String(file.no).padStart(numberWidth)} `
        const indent = ' '.repeat(number.length + 2)
        const isGone = file.isGone === true

        return (
          <Box flexDirection="column">
            <Text wrap="truncate-middle" {...ink}>
              <Text dimColor>{number}</Text>
              <Text color={isGone ? look.bad : file.isNew ? look.ok : look.warn}>
                {isGone ? '- ' : file.isNew ? '+ ' : '~ '}
              </Text>
              {isGone ? (
                <Text bold strikethrough>
                  {name}
                </Text>
              ) : (
                <Link href={fileHref(file.path)}>
                  <Text bold>{name}</Text>
                </Link>
              )}
            </Text>
            <Text dimColor wrap="truncate-start" {...ink}>
              {indent}
              <Link href={fileHref(dir)}>{shortenDir(dir, columns - indent.length)}</Link>
            </Text>
            <Text dimColor wrap="truncate-end" {...ink}>
              {indent}
              {isGone ? t.gone : `${formatSize(file.size, language)} · ${formatStamp(file.mtimeMs, language)}`}
              {file.writes > 1 ? ` · ${file.writes}x` : ''}
            </Text>
            <Box flexDirection="row" flexWrap="wrap" columnGap={1} marginLeft={indent.length}>
              {!isGone &&
                hostInfo.terminal !== 'none' &&
                editor.length > 0 &&
                press(
                  `edit:${file.path}`,
                  editorName,
                  async () => {
                    const argv = openEditorArgv(hostInfo, editor, file.path, await $.session.cwd())
                    if (argv !== undefined) await run($, argv, editorName)
                  },
                  true,
                )}
              {!isGone &&
                press(`open:${file.path}`, t.open, () => run($, openDefaultArgv(hostInfo, file.path), t.open), true)}
              {press(
                `copy-path:${file.path}`,
                t.copyPath,
                async () => {
                  if (await runHost($, copyTextArgv(hostInfo, file.path), t.copyPath)) $.ui.toast(t.copied(t.copyPath))
                },
                true,
              )}
              {!isGone &&
                press(
                  `copy-content:${file.path}`,
                  t.copyContent,
                  async () => {
                    if (await runHost($, copyFileArgv(hostInfo, file.path), t.copyContent)) $.ui.toast(t.copied(name))
                  },
                  true,
                )}
            </Box>
          </Box>
        )
      }),
    !isFolded('files') && pageCount > 1 && (
      <Box flexDirection="row" columnGap={1} marginLeft={2}>
        {press('files:prev', '◂', () => update($, filePage, () => (page + pageCount - 1) % pageCount))}
        <Text dimColor {...ink}>
          {t.range(page * fileRoom + 1, page * fileRoom + shownFiles.length, list.length)}
        </Text>
        {press('files:next', '▸', () => update($, filePage, () => (page + 1) % pageCount))}
      </Box>
    ),
    !isFolded('files') && list.length > 0 && (
      <Box flexDirection="row" marginLeft={2}>
        {press(
          'leeren',
          t.clearList,
          async () => {
            await update($, files, () => [])
            await update($, filePage, () => 0)
          },
          true,
        )}
      </Box>
    ),
  ]
}
