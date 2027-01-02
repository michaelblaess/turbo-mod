import { expect, mock, test } from 'claude-code/testing'
import {
  buttonLines,
  commandsPathIn,
  countSlashCommands,
  filterCommands,
  formatCommandFile,
  historyPathIn,
  parseCommandFile,
  sortCommands,
} from './commands'
import { demoState } from './demo'
import { decryptFrame, effectFrame, errorcorrectFrame, wipeFrame } from './effects'
import { parseFeed } from './feed'
import {
  barCells,
  dotsFor,
  fileHref,
  formatContextSize,
  formatDay,
  formatReset,
  formatSize,
  formatStamp,
  formatUsd,
  shortenDir,
  splitPath,
  ticketHref,
  ticketOf,
  workingLabel,
} from './format'
import {
  isClean,
  parseChanges,
  parseDiff,
  parseStatus,
  pathKey,
  repoCounts,
  repoPath,
  sortRepos,
  syncCandidates,
} from './git'
import {
  copyFileArgv,
  copyTextArgv,
  detectHost,
  isPath,
  joinPath,
  openDefaultArgv,
  openEditorArgv,
  pickFolderArgv,
  splitCommand,
  splitRoots,
  terminalActions,
  whereArgv,
} from './platform'
import {
  controlPathIn,
  formatPlayTime,
  isLive,
  parseNowPlaying,
  positionAt,
  STALE_MS,
  statusPathIn,
  trackName,
} from './retroamp'
import { isInside, shellPaths } from './shell'
import { findLanguage, textsFor } from './texts'
import { findTheme, lookFor, themeNames } from './theme'
import {
  addTodo,
  archivePathOf,
  archiveTodos,
  changeTodo,
  clearDoneTodos,
  dayStamp,
  exportPathOf,
  fitTodoText,
  formatTodo,
  parseTodos,
  sortTodos,
  todoPathIn,
  todosAsJson,
  todosAsText,
} from './todo'

test('formatSize writes German with a comma', () => {
  expect(formatSize(512)).toEqual('512 B')
  expect(formatSize(12595)).toEqual('12,3 KB')
  expect(formatSize(4 * 1024 * 1024)).toEqual('4,0 MB')
})

test('a busy label moves its dots in a fixed width', () => {
  expect([0, 1, 2, 3].map(dotsFor)).toEqual(['.  ', '.. ', '...', '.  '])
  expect(workingLabel('liest ...', 0)).toEqual('liest .  ')
  expect(workingLabel('reading ...', 2)).toEqual('reading ...')
  // The pull button shows nothing but the dots
  expect(workingLabel('...', 1)).toEqual('.. ')
})

test('splitPath splits Windows and POSIX paths', () => {
  expect(splitPath('C:\\Users\\me\\notiz.md')).toEqual({ dir: 'C:\\Users\\me', name: 'notiz.md' })
  expect(splitPath('/tmp/a/b.txt')).toEqual({ dir: '/tmp/a', name: 'b.txt' })
})

test('fileHref builds a file: URL, spaces encoded, drive kept', () => {
  expect(fileHref('C:\\Mein Ordner\\a b.md')).toEqual('file:///C:/Mein%20Ordner/a%20b.md')
  expect(fileHref('/tmp/a.txt')).toEqual('file:///tmp/a.txt')
})

test('shortenDir keeps the end', () => {
  expect(shortenDir('C:\\Users\\me\\.claude\\memory-global', 16)).toEqual('...memory-global')
})

test('detectHost detects Windows Terminal, tmux and macOS', () => {
  expect(detectHost({ os: 'Windows_NT', wtSession: 'abc' })).toEqual({ os: 'windows', terminal: 'wt' })
  expect(detectHost({ tmux: '/tmp/tmux-1000/default,1,0' }, 'Linux\n')).toEqual({ os: 'linux', terminal: 'tmux' })
  expect(detectHost({}, 'Darwin')).toEqual({ os: 'mac', terminal: 'none' })
  // tmux inside Windows Terminal: tmux splits
  expect(detectHost({ wtSession: 'abc', tmux: 'x' }, 'Linux').terminal).toEqual('tmux')
})

test('detectHost: kitty needs its socket, Ghostty cannot be split, tmux inside wins', () => {
  const kitty = { kittyWindowId: '1', kittyListenOn: 'unix:@kitty-4711' }
  expect(detectHost(kitty, 'Linux')).toEqual({ os: 'linux', terminal: 'kitty' })
  expect(detectHost({ kittyWindowId: '1' }, 'Linux')).toEqual({
    os: 'linux',
    terminal: 'none',
    hint: 'kitty-remote-off',
  })
  expect(detectHost({ termProgram: 'ghostty' }, 'Linux')).toEqual({ os: 'linux', terminal: 'none', hint: 'ghostty' })
  expect(detectHost({ ...kitty, tmux: 'x' }, 'Linux')).toEqual({ os: 'linux', terminal: 'tmux' })
  expect(detectHost({ termProgram: 'ghostty', tmux: 'x' }, 'Linux')).toEqual({ os: 'linux', terminal: 'tmux' })
})

test('openDefaultArgv picks the matching program per system', () => {
  expect(openDefaultArgv({ os: 'windows', terminal: 'wt' }, 'C:/tmp/a b.md')).toEqual([
    'explorer.exe',
    'C:\\tmp\\a b.md',
  ])
  expect(openDefaultArgv({ os: 'linux', terminal: 'none' }, '/tmp/a.md')).toEqual(['xdg-open', '/tmp/a.md'])
  expect(openDefaultArgv({ os: 'mac', terminal: 'none' }, '/tmp/a.md')).toEqual(['open', '/tmp/a.md'])
})

test('openEditorArgv opens a split, nothing without a splittable terminal', () => {
  expect(openEditorArgv({ os: 'windows', terminal: 'wt' }, 'nvim', 'C:\\a.md', 'C:\\repo')).toEqual([
    'wt.exe',
    '-w',
    '0',
    'split-pane',
    '-V',
    '-d',
    'C:\\repo',
    'nvim',
    'C:\\a.md',
  ])
  expect(openEditorArgv({ os: 'linux', terminal: 'tmux' }, 'nvim', '/a.md', '/repo')).toEqual([
    'tmux',
    'split-window',
    '-h',
    '-c',
    '/repo',
    'nvim',
    '/a.md',
  ])
  expect(openEditorArgv({ os: 'linux', terminal: 'kitty' }, 'nvim', '/a.md', '/repo')).toEqual([
    'kitty',
    '@',
    'launch',
    '--location=vsplit',
    '--cwd',
    '/repo',
    'nvim',
    '/a.md',
  ])
  expect(openEditorArgv({ os: 'linux', terminal: 'none' }, 'nvim', '/a.md', '/repo')).toEqual(undefined)
})

test('terminalActions: four directions and a close with confirmation', () => {
  const keys = ['split-left', 'split-right', 'split-down', 'new-tab', 'close-last']
  const wt = terminalActions({ os: 'windows', terminal: 'wt' }, 'C:\\repo')
  expect(wt.map(one => one.key)).toEqual(keys)
  // Left does not exist on the command line: split right, then swap
  expect(wt[0]?.argv).toEqual(['wt.exe', '-w', '0', 'split-pane', '-V', '-d', 'C:\\repo', ';', 'swap-pane', 'left'])
  expect(wt[1]?.argv).toEqual(['wt.exe', '-w', '0', 'split-pane', '-V', '-d', 'C:\\repo'])
  expect(wt.filter(one => one.needsConfirm === true).map(one => one.key)).toEqual(['close-last'])

  const tmux = terminalActions({ os: 'linux', terminal: 'tmux' }, '/repo')
  expect(tmux.map(one => one.key)).toEqual(keys)
  expect(tmux[0]?.argv).toEqual(['tmux', 'split-window', '-h', '-b', '-c', '/repo'])

  const kitty = terminalActions({ os: 'linux', terminal: 'kitty' }, '/re po')
  expect(kitty.map(one => one.key)).toEqual(keys)
  // Left: the folder is an argument of the script, a blank in it splits nothing
  expect(kitty[0]?.argv.slice(-2)).toEqual(['sh', '/re po'])
  expect(kitty[1]?.argv).toEqual(['kitty', '@', 'launch', '--location=vsplit', '--cwd', '/re po'])
  expect(kitty[4]?.argv).toEqual(['kitty', '@', 'close-window', '--match', 'recent:1'])
  expect(kitty.filter(one => one.needsConfirm === true).map(one => one.key)).toEqual(['close-last'])
  expect(terminalActions({ os: 'linux', terminal: 'none', hint: 'ghostty' }, '/repo')).toEqual([])
})

test('joinPath uses the separator of the folder', () => {
  expect(joinPath('C:\\repos', 'a')).toEqual('C:\\repos\\a')
  expect(joinPath('/home/me/repos/', 'a')).toEqual('/home/me/repos/a')
})

const STATUS = [
  '# branch.oid abc12345',
  '# branch.head develop',
  '# branch.upstream origin/develop',
  '# branch.ab +1 -2',
  '1 M. N... 100644 100644 100644 aaa bbb build.bat',
  '2 R. N... 100644 100644 100644 aaa bbb R100 neu.md\talt.md',
  '? PLAN.md',
  '',
].join('\n')

test('parseStatus reads branch, ahead, behind and counts changes', () => {
  const repo = parseStatus('shop', STATUS, '/r', '/r/shop')
  expect(repo).toEqual({
    root: '/r',
    dir: '/r/shop',
    name: 'shop',
    branch: 'develop',
    ahead: 1,
    behind: 2,
    changed: 2,
    untracked: 1,
    isRead: true,
  })
  expect(repoCounts(repo)).toEqual('~2 ?1 \u21911 \u21932')
  expect(isClean(repo)).toEqual(false)
  expect(isClean(parseStatus('leer', '# branch.head main\n# branch.ab +0 -0\n'))).toEqual(true)
})

test('sortRepos puts repos that need attention first', () => {
  const clean = parseStatus('aaa', '# branch.head main\n')
  const dirty = parseStatus('zzz', '# branch.head main\n? x\n')
  expect(sortRepos([clean, dirty]).map(one => one.name)).toEqual(['zzz', 'aaa'])
})

test('decryptFrame leaves spaces in place and ends at the text', () => {
  const text = 'Turbo MOD'
  const first = decryptFrame(text, 0, 10, () => 0)
  expect(first).toEqual('##### ###')
  expect(decryptFrame(text, 5, 10, () => 0)).toEqual('Turb# ###')
  expect(decryptFrame(text, 10, 10, () => 0)).toEqual(text)
})

test('wipe writes from the left, errorcorrect only swaps and ends at the text', () => {
  expect(wipeFrame('Turbo', 0, 5)).toEqual('\u2588    ')
  expect(wipeFrame('Turbo', 2, 5)).toEqual('Tu\u2588  ')
  expect(wipeFrame('Turbo', 5, 5)).toEqual('Turbo')

  const text = 'Turbo MOD'
  const mixed = errorcorrectFrame(text, 0, 10, 7)
  expect(mixed === text).toEqual(false)
  expect(Array.from(mixed).sort().join('')).toEqual(Array.from(text).sort().join(''))
  expect(mixed.charAt(5)).toEqual(' ')
  // The same seed gives the same frame, otherwise the pairs jump between two frames
  expect(errorcorrectFrame(text, 0, 10, 7)).toEqual(mixed)
  expect(errorcorrectFrame(text, 10, 10, 7)).toEqual(text)
  for (const name of ['decrypt', 'wipe', 'errorcorrect'] as const) {
    expect(effectFrame(name, text, 14, 14, 3)).toEqual(text)
    expect(effectFrame(name, text, 3, 14, 3).length).toEqual(text.length)
  }
})

test('pickFolderArgv picks the matching dialog per system', () => {
  const windows = pickFolderArgv({ os: 'windows', terminal: 'wt' }, "Ordner 'mit' $Repos")
  expect(windows.slice(0, 4)).toEqual(['powershell.exe', '-NoProfile', '-STA', '-Command'])
  // Quotes and $ in the title must not break the command text
  expect(windows[4]).toMatch(/Description = 'Ordner mit Repos'/)
  expect(pickFolderArgv({ os: 'linux', terminal: 'none' }, 'Ordner')).toEqual([
    'zenity',
    '--file-selection',
    '--directory',
    '--title=Ordner',
  ])
  expect(pickFolderArgv({ os: 'mac', terminal: 'none' }, 'Ordner')[0]).toEqual('osascript')
})

test('the editor is looked up via where or which, a path counts as found', () => {
  expect(whereArgv({ os: 'windows', terminal: 'wt' }, 'nvim')).toEqual(['where.exe', '$PATH:nvim'])
  expect(whereArgv({ os: 'linux', terminal: 'tmux' }, 'nvim')).toEqual(['which', 'nvim'])
  expect(isPath('nvim')).toEqual(false)
  expect(isPath('C:\\Tools\\nvim.exe')).toEqual(true)
  expect(isPath('/usr/bin/nvim')).toEqual(true)
})

test('texts exist in German and English, unknown languages fall back to English', () => {
  expect(findLanguage(' EN ')).toEqual('en')
  expect(findLanguage('fr')).toEqual(undefined)
  expect(textsFor('en').fileCount(1)).toEqual('1 file')
  expect(textsFor('en').reposCount(2, 7)).toEqual('2 of 7 with changes')
  expect(textsFor('fr').reposCount(2, 7)).toEqual('2 of 7 with changes')
  expect(textsFor('de').reposCount(2, 7)).toEqual('2 von 7 mit Änderungen')
  // Every language knows the same keys, otherwise the pane shows the raw key
  expect(Object.keys(textsFor('en').actions).sort()).toEqual(Object.keys(textsFor('de').actions).sort())
  expect(Object.keys(textsFor('en').notes).sort()).toEqual(Object.keys(textsFor('de').notes).sort())
  expect(formatSize(12595, 'en')).toEqual('12.3 KB')
  expect(formatStamp(0, 'en')).toMatch(/^\d\d-\d\d \d\d:\d\d:\d\d$/)
  expect(formatStamp(0)).toMatch(/^\d\d\.\d\d\. \d\d:\d\d:\d\d$/)
})

test('color schemes: standard follows the host, lenseflare brings its own colors', () => {
  expect(themeNames()[0]).toEqual('standard')
  expect(findTheme(' Lenseflare ')).toEqual('lenseflare')
  expect(findTheme('gibtsnicht')).toEqual(undefined)
  expect(lookFor('standard').background).toEqual(undefined)
  expect(lookFor('lenseflare').title).toEqual('#FF8C42')
  expect(lookFor('christophorus').background).toEqual('#102640')
  // A button takes no color: on light schemes it gets a dark ground
  expect(lookFor('christophorus').chip).toEqual(undefined)
  expect(lookFor('cupertino').chip).toEqual(lookFor('cupertino').text)
})

const PANE_PROPS = { title: 'Turbo-MOD', isFocused: false, bodyColumns: 40, placement: 'dock' } as never
const MOUNT = { plugin: 'turbo-mod', component: 'Pane', requestId: 'turbo-mod', props: PANE_PROPS } as const
// The default is English, these tests check the German texts
const GERMAN = { options: { language: 'de' } }

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a Write lands in the list with link, size and button (${surface})`, GERMAN, async ($, on) => {
    let isWritten = false
    const started: string[][] = []
    on('fs.stat', () =>
      isWritten
        ? { value: { kind: 'file', size: 2048, mtimeMs: 1760000000000, isLink: false } }
        : { value: { kind: 'other', size: 0, mtimeMs: 0, isLink: false } },
    )
    on('tool.call', { tool: 'Write' }, () => {
      isWritten = true

      return {
        result: { type: 'create', filePath: '/tmp/neu.md', content: 'x', structuredPatch: [], originalFile: null },
      }
    })
    on('process.run', (_$, e) => {
      started.push([...e.argv])

      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })

    await $.tool.call({ tool: 'Write', file_path: '/tmp/neu.md', content: 'x' } as never)

    const ui = await $.ui.mount({ ...MOUNT, surface })
    expect(await ui.find({ text: /Turbo-MOD/ })).toBeDefined()
    expect(await ui.find({ text: /2026 Michael Blaess/ })).toBeDefined()
    // The desktop gets no file: links, there the name is plain text. The links to the repo and the author stay.
    const links = await ui.findAll({ type: 'Link' })
    expect(links.length).toEqual(surface === 'terminal' ? 5 : 3)
    expect(await ui.find({ text: /neu\.md/ })).toBeDefined()
    expect(await ui.find({ text: /2,0 KB/ })).toBeDefined()
    expect(await ui.find({ text: /^\+ / })).toBeDefined()
    expect(await ui.find({ text: /1 Datei · 2,0 KB/ })).toBeDefined()

    // Without a detected system Linux applies: the default application starts via xdg-open
    await ui.press({ key: 'open:/tmp/neu.md' })
    expect(started).toEqual([['xdg-open', '/tmp/neu.md']])

    await ui.press({ key: 'leeren' })
    expect(await ui.find({ text: /Noch nichts geschrieben/ })).toBeDefined()
  })
}

test('a denied call does not land in the list', GERMAN, async ($, on) => {
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: 1, isLink: false } }))
  on('tool.call', { tool: 'Edit' }, () => ({ deny: 'nein' }))

  await $.tool.call({ tool: 'Edit', file_path: 'C:\\tmp\\alt.md', old_string: 'a', new_string: 'b' } as never)

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /Noch nichts geschrieben/ })).toBeDefined()
})

test('a widget can be collapsed and expanded again', GERMAN, async $ => {
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /Noch nichts geschrieben/ })).toBeDefined()

  await ui.press({ key: 'fold:files' })
  expect((await ui.findAll({ text: /Noch nichts geschrieben/ })).length).toEqual(0)

  await ui.press({ key: 'fold:files' })
  expect(await ui.find({ text: /Noch nichts geschrieben/ })).toBeDefined()
})

test('/turbo repos reads the state of the repos and shows only the open ones', GERMAN, async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({
    value: [
      { name: 'sauber', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
      { name: 'offen', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
      { name: 'kein-repo', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
      { name: 'notiz.txt', kind: 'file', size: 1, mtimeMs: 0, isLink: false },
    ],
  }))
  on('fs.stat', (_$, e) => ({
    value: String(e.path).includes('kein-repo')
      ? { kind: 'other', size: 0, mtimeMs: 0, isLink: false }
      : { kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  }))
  on('process.run', (_$, e) => ({
    value: {
      exitCode: 0,
      stdout: String(e.init?.cwd).endsWith('offen') ? STATUS : '# branch.head main\n# branch.ab +0 -0\n',
      stderr: '',
      isStdoutTruncated: false,
      isStderrTruncated: false,
    },
  }))

  const answer = await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  expect(answer.text).toEqual('2 Repos unter /repos, 1 mit Änderungen.')

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /1 von 2 mit Änderungen/ })).toBeDefined()
  expect(await ui.find({ text: /offen/ })).toBeDefined()
  expect(await ui.find({ text: /develop/ })).toBeDefined()
  expect((await ui.findAll({ text: /sauber/ })).length).toEqual(0)
})

test('many open repos are paged six at a time, the arrows wrap around', GERMAN, async ($, on) => {
  const names = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8']
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({ value: names.map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: STATUS, stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))

  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  const ui = await $.ui.mount({
    ...MOUNT,
    surface: 'terminal',
    props: { ...(PANE_PROPS as object), scroll: { offset: 0, bodyRows: 80 } } as never,
  })
  expect(await ui.find({ text: /1-6 von 8/ })).toBeDefined()
  expect((await ui.findAll({ text: /^a[1-8]$/ })).length).toEqual(6)

  await ui.press({ key: 'repos:next' })
  expect(await ui.find({ text: /7-8 von 8/ })).toBeDefined()
  expect((await ui.findAll({ text: /^a[1-8]$/ })).length).toEqual(2)

  await ui.press({ key: 'repos:next' })
  expect(await ui.find({ text: /1-6 von 8/ })).toBeDefined()
  await ui.press({ key: 'repos:prev' })
  expect(await ui.find({ text: /7-8 von 8/ })).toBeDefined()
})

test('/turbo theme switches the color scheme and remembers it', GERMAN, async ($, on) => {
  const stored: Record<string, unknown> = {}
  on('store.set', (_$, e) => {
    stored[e.key] = e.value

    return { value: undefined }
  })

  expect((await $.command.run({ command: 'turbo', args: 'theme gibtsnicht' } as never)).text).toMatch(/Kein Farbschema/)
  expect((await $.command.run({ command: 'turbo', args: 'theme Lenseflare' } as never)).text).toEqual(
    'Farbschema: lenseflare',
  )
  expect(stored).toEqual({ theme: 'lenseflare' })
})

test('every file keeps its running number, the header shows the count', GERMAN, async ($, on) => {
  on('fs.stat', () => ({ value: { kind: 'file', size: 10, mtimeMs: 1760000000000, isLink: false } }))
  on('tool.call', { tool: 'Write' }, (_$, e) => ({
    result: {
      type: 'update',
      filePath: String((e as { file_path?: string }).file_path),
      content: 'x',
      structuredPatch: [],
      originalFile: 'x',
    },
  }))

  for (const path of ['/tmp/eins.md', '/tmp/zwei.md', '/tmp/eins.md']) {
    await $.tool.call({ tool: 'Write', file_path: path, content: 'x' } as never)
  }

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /2 Dateien · 20 B/ })).toBeDefined()
  // eins.md was written last and is on top, but keeps number 1
  const numbers = (await ui.findAll({ text: /^\d+ $/ })).map(one => String(one.text).trim())
  expect(numbers).toEqual(['1', '2'])
  expect(await ui.find({ text: / · 2x/ })).toBeDefined()
})

test(
  'a list longer than its room is paged, the arrows wrap around, a new write goes back to page one',
  GERMAN,
  async ($, on) => {
    on('fs.stat', () => ({ value: { kind: 'file', size: 10, mtimeMs: 1760000000000, isLink: false } }))
    on('tool.call', { tool: 'Write' }, (_$, e) => ({
      result: {
        type: 'update',
        filePath: String((e as { file_path?: string }).file_path),
        content: 'x',
        structuredPatch: [],
        originalFile: 'x',
      },
    }))

    for (const path of ['/tmp/eins.md', '/tmp/zwei.md', '/tmp/drei.md', '/tmp/vier.md', '/tmp/fuenf.md']) {
      await $.tool.call({ tool: 'Write', file_path: path, content: 'x' } as never)
    }

    // Without a body height the pane counts 30 rows, the files still keep their minimum of three
    const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
    expect(await ui.find({ text: /1-3 von 5/ })).toBeDefined()
    expect(await ui.find({ text: 'fuenf.md' })).toBeDefined()
    expect(await ui.findAll({ text: 'zwei.md' })).toEqual([])

    await ui.press({ key: 'files:next' })
    expect(await ui.find({ text: /4-5 von 5/ })).toBeDefined()
    expect(await ui.find({ text: 'eins.md' })).toBeDefined()
    expect(await ui.findAll({ text: 'fuenf.md' })).toEqual([])

    // After the last page the first one follows, backwards the other way round
    await ui.press({ key: 'files:next' })
    expect(await ui.find({ text: /1-3 von 5/ })).toBeDefined()
    await ui.press({ key: 'files:prev' })
    expect(await ui.find({ text: /4-5 von 5/ })).toBeDefined()

    await $.tool.call({ tool: 'Write', file_path: '/tmp/sechs.md', content: 'x' } as never)
    expect(await ui.find({ text: /1-3 von 6/ })).toBeDefined()
    expect(await ui.find({ text: 'sechs.md' })).toBeDefined()
  },
)

test('without a repo folder the widget offers the folder dialog and takes the choice', GERMAN, async ($, on) => {
  const started: string[] = []
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({ value: [{ name: 'eins', kind: 'dir', size: 0, mtimeMs: 0, isLink: false }] }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  on('process.run', (_$, e) => {
    started.push(String(e.argv[0]))

    return {
      value: {
        exitCode: 0,
        stdout: e.argv[0] === 'git' ? '# branch.head main\n? neu.txt\n' : '/home/me/repos\n',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'fold:repos' })
  expect(await ui.find({ text: /Noch kein Ordner gesetzt/ })).toBeDefined()

  await ui.press({ key: 'repos:pick' })
  expect(started).toEqual(['zenity', 'git'])
  expect(await ui.find({ text: /1 von 1 mit Änderungen/ })).toBeDefined()
  expect(await ui.find({ text: /\/home\/me\/repos/ })).toBeDefined()
})

test('the arrows next to "Theme" switch the scheme and remember it', GERMAN, async ($, on) => {
  const stored: Record<string, unknown> = {}
  on('store.set', (_$, e) => {
    stored[e.key] = e.value

    return { value: undefined }
  })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /^standard$/ })).toBeDefined()

  await ui.press({ key: 'theme:next' })
  expect(stored).toEqual({ theme: 'brotkasten' })
  expect(await ui.find({ text: /^brotkasten$/ })).toBeDefined()

  await ui.press({ key: 'theme:prev' })
  await ui.press({ key: 'theme:prev' })
  expect(stored).toEqual({ theme: 'christophorus' })
})

test('/turbo sprache en switches pane and answers to English', GERMAN, async ($, on) => {
  const stored: Record<string, unknown> = {}
  on('store.set', (_$, e) => {
    stored[e.key] = e.value

    return { value: undefined }
  })

  expect((await $.command.run({ command: 'turbo', args: 'sprache fr' } as never)).text).toMatch(/Keine Sprache "fr"/)
  expect((await $.command.run({ command: 'turbo', args: 'sprache en' } as never)).text).toEqual('Language: English')
  expect(stored).toEqual({ lang: 'en' })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /^Files$/ })).toBeDefined()
  expect(await ui.find({ text: /Nothing written yet/ })).toBeDefined()
  expect(await ui.find({ text: /^Theme$/ })).toBeDefined()
  expect((await $.command.run({ command: 'turbo', args: 'clear' } as never)).text).toEqual('List of files cleared.')
})

test('without a setting the pane is English, the button next to the theme switches the language', async ($, on) => {
  const stored: Record<string, unknown> = {}
  on('store.set', (_$, e) => {
    stored[e.key] = e.value

    return { value: undefined }
  })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /^Files$/ })).toBeDefined()
  expect(await ui.find({ text: /Open Source @ 16 MHz/ })).toBeDefined()
  // Without files the link to the repo is the only one
  expect((await ui.findAll({ type: 'Link' })).length).toEqual(3)

  await ui.press({ key: 'lang:next' })
  expect(stored).toEqual({ lang: 'de' })
  expect(await ui.find({ text: /^Dateien$/ })).toBeDefined()

  await ui.press({ key: 'lang:next' })
  expect(stored).toEqual({ lang: 'en' })
})

test('after a /clear has dropped the state, the next command brings the settings back', async ($, on) => {
  const kept: Record<string, unknown> = { ticketUrl: 'https://jira.example.com/browse/{id}', lang: 'de' }
  // The state of the session, held here so that the test can drop it as the host does on /clear
  const held = new Map<string, { value: unknown; version: number }>()
  on('store.get', (_$, e) => ({ value: kept[e.key] }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('state.get', (_$, e) => ({ value: held.get(e.key) ?? { value: undefined, version: 0 } }))
  on('state.set', (_$, e) => {
    const now = held.get(e.key)?.version ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== now) return { value: { isSet: false, version: now } }
    held.set(e.key, { value: e.value, version: now + 1 })

    return { value: { isSet: true, version: now + 1 } }
  })

  const ask = async (): Promise<string> =>
    String((await $.command.run({ command: 'turbo', args: 'ticket' } as never)).text)
  expect(await ask()).toMatch(/jira\.example\.com/)
  expect(held.get('ready')?.value).toEqual(true)

  // The module keeps running, only the values are gone
  held.clear()
  expect(await ask()).toMatch(/jira\.example\.com/)
  expect(held.get('lang')?.value).toEqual('de')
  expect(held.get('ready')?.value).toEqual(true)
})

test('splitRoots reads several folders and drops blanks and duplicates', () => {
  expect(splitRoots(' C:\\Repos ; C:\\Tools;;C:\\Repos\n/home/me/src ')).toEqual([
    'C:\\Repos',
    'C:\\Tools',
    '/home/me/src',
  ])
  expect(splitRoots('')).toEqual([])
})

test('a second repo folder is listed under its own heading, pull and fetch run git there', async ($, on) => {
  const stored: Record<string, unknown> = {}
  const git: string[] = []
  on('store.set', (_$, e) => {
    stored[e.key] = e.value

    return { value: undefined }
  })
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', (_$, e) => ({
    value: [
      { name: String(e.path).endsWith('tools') ? 'own' : 'work', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
    ],
  }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  on('process.run', (_$, e) => {
    git.push(`${e.argv[1]} ${String(e.init?.cwd)}`)

    return {
      value: {
        exitCode: 0,
        stdout: '# branch.head main\n# branch.ab +0 -2\n',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  const answer = await $.command.run({ command: 'turbo', args: 'repos /tools' } as never)
  expect(answer.text).toEqual('2 repos under /repos, /tools, 2 with changes.')
  expect(stored.reposRoots).toEqual(['/repos', '/tools'])

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /^work$/ })).toBeDefined()
  // Before the notice is confirmed neither pull nor fetch reaches git
  expect(await ui.find({ text: /^Disclaimer$/ })).toBeDefined()
  const before = git.length
  await ui.press({ key: 'pull:/tools/own' })
  await ui.press({ key: 'repos:fetch' })
  expect(git.length).toEqual(before)
  await ui.press({ key: 'notice:accept' })
  expect(stored.accepted).toEqual('yes')
  expect((await ui.findAll({ text: /^Disclaimer$/ })).length).toEqual(0)
  expect(await ui.find({ text: /^own$/ })).toBeDefined()

  git.length = 0
  await ui.press({ key: 'pull:/tools/own' })
  expect(git).toEqual(['pull /tools/own', 'status /tools/own'])

  git.length = 0
  await ui.press({ key: 'repos:fetch' })
  expect(git).toEqual(['fetch /repos/work', 'status /repos/work', 'fetch /tools/own', 'status /tools/own'])

  await ui.press({ key: 'repos:remove:/repos' })
  expect(stored.reposRoots).toEqual(['/tools'])
  expect((await $.command.run({ command: 'turbo', args: 'repos remove /nope' } as never)).text).toEqual(
    'No repo folder "/nope" set.',
  )
})

test('tokens, reset time, dollars and ticket keys are formatted', () => {
  expect(barCells(0, 20)).toEqual(0)
  expect(barCells(1, 20)).toEqual(1)
  expect(barCells(48, 20)).toEqual(10)
  expect(barCells(140, 20)).toEqual(20)
  expect(formatContextSize(950)).toEqual('950')
  expect(formatContextSize(84400)).toEqual('84k')
  expect(formatContextSize(1200000)).toEqual('1.2M')
  const now = new Date(2026, 9, 8, 15, 0, 0).getTime()
  expect(formatReset(new Date(2026, 9, 8, 17, 30, 0).toISOString(), now)).toEqual('17:30')
  expect(formatReset(new Date(2026, 9, 12, 9, 0, 0).toISOString(), now)).toEqual('12.10. 09:00')
  expect(formatReset(new Date(2026, 9, 12, 9, 0, 0).toISOString(), now, 'en')).toEqual('10-12 09:00')
  expect(formatReset('', now)).toEqual('')
  expect(formatUsd(3.214)).toEqual('3,21 $')
  expect(formatUsd(3.214, 'en')).toEqual('$3.21')
  expect(ticketOf('feature/ABC-123-fix-login')).toEqual('ABC-123')
  expect(ticketOf('main')).toEqual(undefined)
  expect(ticketHref('https://jira.example.com/browse/{id}', 'ABC-123')).toEqual(
    'https://jira.example.com/browse/ABC-123',
  )
  expect(ticketHref('https://jira.example.com/browse/', 'ABC-123')).toEqual('https://jira.example.com/browse/ABC-123')
})

test('the clipboard commands carry path and text as data, never as script', () => {
  const windows = { os: 'windows', terminal: 'wt' } as const
  // The text never becomes part of the script: PowerShell ends a string at ’ just as at '
  const nasty = 'x’; Write-Output RUN; ’y'
  for (const command of [copyTextArgv(windows, nasty), copyFileArgv(windows, nasty)]) {
    expect(command.argv.join(' ')).not.toMatch(/RUN/)
    expect(Object.values(command.env ?? {})).toEqual([nasty])
  }
  expect(copyFileArgv(windows, 'C:\\a.md').argv[4]).toMatch(
    /^Get-Content -Raw -Encoding UTF8 -LiteralPath \$env:\w+ \| Set-Clipboard$/,
  )
  expect(copyTextArgv({ os: 'mac', terminal: 'none' }, '/a b.md').argv.slice(-2)).toEqual(['sh', '/a b.md'])
  expect(copyFileArgv({ os: 'linux', terminal: 'none' }, '/a; rm x').argv.slice(-2)).toEqual(['sh', '/a; rm x'])
})

test('the session widget shows context, limits and cost, a ticket key in a branch becomes a link', async ($, on) => {
  const started: string[][] = []
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: new Date(2026, 9, 8, 15, 0, 0).getTime() }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 84000, window: 200000, percent: 42 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 37.4, resetsAt: new Date(2026, 9, 8, 17, 30, 0).toISOString() }],
      cost: { usd: 3.214 },
    },
  }))
  on('fs.list', () => ({ value: [{ name: 'shop', kind: 'dir', size: 0, mtimeMs: 0, isLink: false }] }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  on('process.run', (_$, e) => {
    started.push([...e.argv])

    return {
      value: {
        exitCode: 0,
        stdout: '# branch.head feature/ABC-123-fix\n? new.txt\n',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  expect((await $.command.run({ command: 'turbo', args: 'ticket' } as never)).text).toMatch(/No ticket address set/)
  await $.command.run({ command: 'turbo', args: 'ticket https://jira.example.com/browse/{id}' } as never)
  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: / +42 %$/ })).toBeDefined()
  expect(await ui.find({ text: /84k of 200k · Cost \$3\.21/ })).toBeDefined()
  expect(await ui.find({ text: /^Current session$/ })).toBeDefined()
  expect(await ui.find({ text: / +37 %$/ })).toBeDefined()
  expect(await ui.find({ text: /^Resets 17:30$/ })).toBeDefined()
  await ui.press({ key: 'session:refresh' })
  expect(await ui.find({ text: /^15:00$/ })).toBeDefined()
  // Author, repo, cheat sheet and the ticket
  expect((await ui.findAll({ type: 'Link' })).length).toEqual(4)
})

test('the buttons at a file copy its path and its content', GERMAN, async ($, on) => {
  const started: string[][] = []
  on('fs.stat', () => ({ value: { kind: 'file', size: 10, mtimeMs: 1760000000000, isLink: false } }))
  on('tool.call', { tool: 'Write' }, () => ({
    result: { type: 'create', filePath: '/tmp/ticket.md', content: 'x', structuredPatch: [], originalFile: null },
  }))
  on('process.run', (_$, e) => {
    started.push([...e.argv])

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  await $.tool.call({ tool: 'Write', file_path: '/tmp/ticket.md', content: 'x' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'copy-path:/tmp/ticket.md' })
  await ui.press({ key: 'copy-content:/tmp/ticket.md' })
  expect(started.map(argv => argv.slice(-1)[0])).toEqual(['/tmp/ticket.md', '/tmp/ticket.md'])
  expect(started[1]?.[2]).toMatch(/< "\$1"/)
})

test('a feed is read tolerantly: broken output becomes a note, rows without a key are dropped', () => {
  expect(splitCommand('"C:\\Program Files\\tool.exe" --json  --days 2')).toEqual([
    'C:\\Program Files\\tool.exe',
    '--json',
    '--days',
    '2',
  ])
  expect(formatDay('2026-10-07')).toEqual('07.10.')
  expect(formatDay('2026-10-07', 'en')).toEqual('10-07')
  expect(parseFeed('not json')).toEqual({ list: [], since: '', note: 'no-json' })
  expect(parseFeed('{"error":"team","message":"The list is empty.","tickets":[]}').note).toEqual('The list is empty.')
  const feed = parseFeed(
    '{"since":"2026-10-07","tickets":[{"key":"ABC-1","summary":"One","url":"https://x/ABC-1"},{"summary":"no key"},7]}',
  )
  expect(feed).toEqual({
    list: [{ key: 'ABC-1', summary: 'One', url: 'https://x/ABC-1' }],
    since: '2026-10-07',
    note: '',
  })
})

test('the widget New tickets appears only with a feed command and lists what the command prints', async ($, on) => {
  const started: string[][] = []
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: new Date(2026, 9, 8, 15, 0, 0).getTime() }))
  on('process.run', (_$, e) => {
    started.push([...e.argv])

    return {
      value: {
        exitCode: 0,
        stdout:
          '{"since":"2026-10-07","tickets":[{"key":"ABC-1","summary":"Counter overflows","url":"https://x/ABC-1"}]}',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  expect((await ui.findAll({ text: /^New tickets$/ })).length).toEqual(0)

  expect((await $.command.run({ command: 'turbo', args: 'feed' } as never)).text).toMatch(/No command set/)
  const answer = await $.command.run({ command: 'turbo', args: 'feed tickets --json' } as never)
  expect(answer.text).toEqual('New tickets come from: tickets --json')
  expect(started.filter(argv => argv[0] === 'tickets')).toEqual([['tickets', '--json']])

  expect(await ui.find({ text: /^New tickets$/ })).toBeDefined()
  expect(await ui.find({ text: /^1 since 10-07$/ })).toBeDefined()
  expect(await ui.find({ text: / Counter overflows$/ })).toBeDefined()

  await ui.press({ key: 'feed:refresh' })
  expect(started.filter(argv => argv[0] === 'tickets').length).toEqual(2)

  expect((await $.command.run({ command: 'turbo', args: 'feed off' } as never)).text).toEqual(
    'New tickets switched off.',
  )
})

test('/compact and /clear in the Claude widget run only on a second press', async ($, on) => {
  const ran: string[] = []
  on('clock.now', () => ({ value: 1760000000000 }))
  on('session.compact', () => {
    ran.push('compact')

    return { skip: 'nothing to compact' }
  })
  on('command.run', { command: 'clear' }, () => {
    ran.push('clear')

    return { text: '' }
  })

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'session:compact' })
  expect(ran).toEqual([])
  expect(await ui.find({ text: /^\[Really\?\]$/ })).toBeDefined()

  await ui.press({ key: 'session:compact' })
  expect(ran).toEqual(['compact'])

  await ui.press({ key: 'session:clear' })
  expect(ran).toEqual(['compact'])
  await ui.press({ key: 'session:clear' })
  expect(ran).toEqual(['compact', 'clear'])
})

test('/turbo demo fills the pane with made-up data and gives the real state back', async ($, on) => {
  const started: string[] = []
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: new Date(2026, 9, 9, 15, 0, 0).getTime() }))
  on('process.run', (_$, e) => {
    started.push(String(e.argv[0]))

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  const sample = demoState(0)
  // Nothing in the sample may point at a real machine or a real ticket system
  expect(sample.files.every(file => file.path.startsWith('/home/sam/projects/'))).toEqual(true)
  expect(sample.feed.list.every(ticket => ticket.url.startsWith('https://tickets.example.com/'))).toEqual(true)

  expect((await $.command.run({ command: 'turbo', args: 'demo' } as never)).text).toMatch(/^Sample data shown/)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /release-notes\.md/ })).toBeDefined()
  expect(await ui.find({ text: /^shop$/ })).toBeDefined()
  expect(await ui.find({ text: /^New tickets$/ })).toBeDefined()
  expect(await ui.find({ text: /42k of 200k/ })).toBeDefined()

  // While the sample is shown, a pull must not reach a real repo
  const before = started.length
  await ui.press({ key: 'pull:/home/sam/projects/shop' })
  expect(started.length).toEqual(before)

  expect((await $.command.run({ command: 'turbo', args: 'demo' } as never)).text).toEqual('Sample data hidden.')
  expect((await ui.findAll({ text: /release-notes\.md/ })).length).toEqual(0)
  expect((await ui.findAll({ text: /^New tickets$/ })).length).toEqual(0)
})

test('parseChanges reads the commit and the changed files, a quoted path is left out', () => {
  const stdout = [
    '# branch.oid 1a2b3c',
    '# branch.head main',
    '1 .M N... 100644 100644 100644 aaa bbb docs/mit leerzeichen.md',
    '1 A. N... 000000 100644 100644 000 bbb neu.md',
    '1 .D N... 100644 100644 000000 aaa aaa weg.md',
    '2 R. N... 100644 100644 100644 aaa bbb R100 neuer name.md\talter name.md',
    '? ordner/unbekannt.md',
    '? "sonder\\303\\244.md"',
  ].join('\n')

  expect(parseChanges(stdout)).toEqual({
    head: '1a2b3c',
    list: [
      { path: 'docs/mit leerzeichen.md', isNew: false, isGone: false },
      { path: 'neu.md', isNew: true, isGone: false },
      { path: 'weg.md', isNew: false, isGone: true },
      { path: 'neuer name.md', isNew: false, isGone: false },
      { path: 'ordner/unbekannt.md', isNew: true, isGone: false },
    ],
  })
})

test('parseDiff reads added, changed and deleted files of a commit', () => {
  expect(parseDiff('M\tsrc/a.ts\nA\tsrc/b.ts\nD\talt.md\n')).toEqual([
    { path: 'src/a.ts', isNew: false, isGone: false },
    { path: 'src/b.ts', isNew: true, isGone: false },
    { path: 'alt.md', isNew: false, isGone: true },
  ])
})

test('repoPath names a file the way the write tools do, pathKey ignores slashes and case on Windows', () => {
  expect(repoPath('C:/Users/me/repo', 'src/a.ts')).toEqual('C:\\Users\\me\\repo\\src\\a.ts')
  expect(repoPath('/home/me/repo/', 'src/a.ts')).toEqual('/home/me/repo/src/a.ts')
  expect(pathKey('C:/Users/Me/a.md')).toEqual(pathKey('c:\\users\\me\\A.md'))
  // POSIX paths are case-sensitive and stay as they are
  expect(pathKey('/home/Me/a.md')).toEqual('/home/Me/a.md')
})

const SHELL_START = 1760000000000
const RAN_OK = { exitCode: 0, stderr: '', isStdoutTruncated: false, isStderrTruncated: false }
const NO_FILE = { value: { kind: 'other', size: 0, mtimeMs: 0, isLink: false } } as const

test('a shell call that commits lists its files, a deleted file stays struck through', GERMAN, async ($, on) => {
  let head = 'aaa'
  let isNoteGone = false
  const started: string[] = []
  on('clock.now', () => ({ value: SHELL_START }))
  on('session.cwd', () => ({ value: 'C:\\repo\\sub' }))
  on('process.run', (_$, e) => {
    started.push(e.argv.join(' '))
    const stdout =
      e.argv[1] === 'rev-parse'
        ? `C:/repo\n${head}\n`
        : e.argv.includes('status')
          ? `# branch.oid ${head}\n1 .M N... 100644 100644 100644 abc abc alt/lange da.md\n? neu/skript.md\n`
          : e.argv.includes('diff')
            ? 'M\tblog/beitrag.md\nD\tentwurf/weg.md\n'
            : ''

    return { value: { ...RAN_OK, stdout } }
  })
  on('fs.stat', (_$, e) => {
    const path = String(e.path)
    if (path.endsWith('weg.md') || (isNoteGone && path.endsWith('notiz.md'))) return NO_FILE

    // lange da.md was changed a minute before the call and does not belong to it
    const mtimeMs = path.endsWith('lange da.md') ? SHELL_START - 60000 : SHELL_START + 500

    return { value: { kind: 'file', size: 1024, mtimeMs, isLink: false } }
  })
  on('tool.call', { tool: 'Write' }, () => ({
    result: { type: 'update', filePath: 'C:\\repo\\notiz.md', content: 'x', structuredPatch: [], originalFile: 'x' },
  }))
  on('tool.call', { tool: 'Bash' }, () => {
    // The command writes two files, commits one of them and removes two
    head = 'bbb'
    isNoteGone = true

    return { result: { stdout: '', stderr: '', interrupted: false } } as never
  })

  await $.tool.call({ tool: 'Write', file_path: 'C:\\repo\\notiz.md', content: 'x' } as never)
  await $.tool.call({ tool: 'Bash', command: 'python patch.py && git commit -m x' } as never)

  // The status is not enough after a commit, the diff between the two commits is asked as well
  expect(started.includes('git -c core.quotePath=false diff --name-status --no-renames aaa bbb')).toEqual(true)

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  // A deleted file has no size any more: two files of 1 KB each remain
  expect(await ui.find({ text: /4 Dateien · 2,0 KB/ })).toBeDefined()
  // Three files fit on a page: the file deleted by the commit, the untracked new one and the committed one
  expect(await ui.find({ text: /weg\.md/ })).toBeDefined()
  expect(await ui.find({ text: /skript\.md/ })).toBeDefined()
  expect(await ui.find({ text: /beitrag\.md/ })).toBeDefined()
  expect(await ui.find({ text: /gelöscht/ })).toBeDefined()
  expect(await ui.findAll({ text: /notiz/ })).toEqual([])

  // The second shows the one that was in the list before and is gone now
  await ui.press({ key: 'files:next' })
  expect(await ui.find({ text: /notiz\.md/ })).toBeDefined()
  expect(await ui.find({ text: /gelöscht/ })).toBeDefined()
  expect(await ui.findAll({ text: /weg/ })).toEqual([])
  expect(await ui.findAll({ text: /beitrag/ })).toEqual([])
  expect(await ui.findAll({ text: /lange da\.md/ })).toEqual([])
})

test('shellPaths reads the paths out of a command, with cd, ~, variables and the spelling of Git Bash', () => {
  const ground = {
    cwd: 'C:\\repo',
    home: 'C:\\Users\\me',
    temp: 'C:\\Temp',
    vars: { HOME: 'C:\\Users\\me', TEMP: 'C:\\Temp' },
  }
  const named = (command: string) => shellPaths(command, ground).named
  expect(named('echo x > /tmp/a.txt')).toEqual(['C:\\Temp\\a.txt'])
  expect(named('cp a.md /c/work/b.md')).toEqual(['C:\\work\\b.md', 'C:\\repo\\a.md'])
  expect(named('S="C:/work/x"; python "$S/run.py"')).toContain('C:\\work\\x\\run.py')
  expect(named('$d = \'C:\\work\'; Set-Content "$d\\b.txt" 1')).toContain('C:\\work\\b.txt')
  expect(named('Set-Content $env:TEMP\\c.txt 1')).toEqual(['C:\\Temp\\c.txt'])
  expect(named('cat "~/my notes/d e.md"')).toContain('C:\\Users\\me\\my notes\\d e.md')
  expect(named('tool --out=~/e.json')).toEqual(['C:\\Users\\me\\e.json'])
  expect(named(`python -c "open('C:\\\\work\\\\f.txt','w')"`)).toContain('C:\\work\\f.txt')
  // Not a file on this machine, or not known before the command runs
  expect(named('curl https://example.com/a.html; ls *.md; cat $X/g.md; type \\\\server\\share\\h.md')).toEqual([])

  const other = shellPaths('cd ~/other && echo x > i.md; git -C ../third add .', ground)
  expect(other.folders).toEqual(['C:\\Users\\me\\other', 'C:\\Users\\me\\third'])
  expect(other.named).toContain('C:\\Users\\me\\other\\i.md')

  const posix = { cwd: '/repo', home: '/home/me', temp: '', vars: {} }
  expect(shellPaths('echo x > /tmp/a.txt', posix).named).toEqual(['/tmp/a.txt'])
  expect(isInside('/repo/a/b.md', '/repo')).toEqual(true)
  expect(isInside('/repo-two/b.md', '/repo')).toEqual(false)
  expect(isInside('c:/Repo/b.md', 'C:\\repo\\')).toEqual(true)
})

test(
  'a shell call lists what it writes to the scratchpad, to named files and to another repo',
  GERMAN,
  async ($, on) => {
    // A file system in memory: path to time of the last write
    const disk = new Map([
      ['/pad/alt.txt', 1],
      ['/pad/sub/geaendert.txt', 1],
      ['/tmp/gelesen.log', SHELL_START + 1],
      ['/ziel/leer.txt', 1],
    ])
    const git: string[] = []
    // On Windows the paths arrive with a drive and backslashes
    const plain = (path: unknown) =>
      String(path)
        .replace(/^[A-Za-z]:/, '')
        .replaceAll('\\', '/')
    const isFolder = (path: string) => [...disk.keys()].some(one => one.startsWith(`${path}/`))
    on('clock.now', () => ({ value: SHELL_START }))
    on('session.cwd', () => ({ value: '/repo' }))
    on('session.info', () => ({ value: { transcriptPath: '', scratchpadDir: '/pad' } }) as never)
    on('fs.list', (_$, e) => {
      const dir = plain(e.path)
      const inside = [...disk.keys()].filter(one => one.startsWith(`${dir}/`))
      const names = [...new Set(inside.map(one => one.slice(dir.length + 1).split('/')[0] ?? ''))]

      return {
        value: names.map(name => {
          const mtimeMs = disk.get(`${dir}/${name}`)

          return {
            name,
            kind: mtimeMs === undefined ? 'dir' : 'file',
            size: 1024,
            mtimeMs: mtimeMs ?? 0,
            isLink: false,
          }
        }),
      }
    })
    on('fs.stat', (_$, e) => {
      const mtimeMs = disk.get(plain(e.path))
      if (mtimeMs !== undefined) return { value: { kind: 'file', size: 1024, mtimeMs, isLink: false } }

      return isFolder(plain(e.path)) ? { value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } } : NO_FILE
    })
    on('process.run', (_$, e) => {
      const cwd = e.init?.cwd ?? ''
      git.push(`${cwd}: ${e.argv[1]}`)
      if (e.argv[1] === 'rev-parse') return { value: { ...RAN_OK, stdout: `${cwd}\naaa\n` } }

      return { value: { ...RAN_OK, stdout: `# branch.oid aaa\n${cwd === '/zwei' ? '? notiz.md\n' : ''}` } }
    })
    on('tool.call', { tool: 'Bash' }, () => {
      disk.set('/pad/sub/geaendert.txt', SHELL_START + 5)
      disk.set('/pad/sub/neu.txt', SHELL_START + 5)
      disk.set('/tmp/benannt.txt', SHELL_START + 5)
      // A copy that keeps the old time still is a new file
      disk.set('/ziel/kopie.pdf', 7)
      disk.set('/zwei/notiz.md', SHELL_START + 5)

      return { result: { stdout: '', stderr: '', interrupted: false } } as never
    })

    const command = 'cat /tmp/gelesen.log > /tmp/benannt.txt; cp -p /quelle/kopie.pdf /ziel; cd /zwei && python x.py'
    await $.tool.call({ tool: 'Bash', command } as never)

    expect(git.includes('/zwei: -c')).toEqual(true)
    const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
    expect(await ui.find({ text: /5 Dateien · 5,0 KB/ })).toBeDefined()
    const seen: string[] = []
    for (let turn = 0; turn < 2; turn += 1) {
      for (const name of [
        'geaendert.txt',
        'neu.txt',
        'benannt.txt',
        'kopie.pdf',
        'notiz.md',
        'alt.txt',
        'gelesen.log',
      ]) {
        if ((await ui.findAll({ text: new RegExp(`^${name.replace('.', '\\.')}$`) })).length > 0) seen.push(name)
      }
      await ui.press({ key: 'files:next' })
    }
    expect([...new Set(seen)].sort()).toEqual(['benannt.txt', 'geaendert.txt', 'kopie.pdf', 'neu.txt', 'notiz.md'])
  },
)

test('outside a git repo a shell call lists the file it names', GERMAN, async ($, on) => {
  const started: string[] = []
  let isWritten = false
  on('clock.now', () => ({ value: SHELL_START }))
  on('session.cwd', () => ({ value: '/tmp' }))
  on('process.run', (_$, e) => {
    started.push(e.argv.join(' '))

    return { value: { ...RAN_OK, exitCode: 128, stdout: '', stderr: 'fatal: not a git repository' } }
  })
  on('fs.stat', () =>
    isWritten ? { value: { kind: 'file', size: 1, mtimeMs: SHELL_START + 500, isLink: false } } : NO_FILE,
  )
  on('tool.call', { tool: 'Bash' }, () => {
    isWritten = true

    return { result: { stdout: '', stderr: '', interrupted: false } } as never
  })

  await $.tool.call({ tool: 'Bash', command: 'echo x > a.md' } as never)

  expect(started).toEqual(['git rev-parse --show-toplevel HEAD'])
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /1 Datei/ })).toBeDefined()
  expect(await ui.find({ text: /a\.md/ })).toBeDefined()
})

test('a shell call that touches dozens of files is a pull or an install and lists nothing', GERMAN, async ($, on) => {
  const many = Array.from({ length: 30 }, (_one, index) => `? paket/datei${index}.js`).join('\n')
  on('clock.now', () => ({ value: SHELL_START }))
  on('session.cwd', () => ({ value: '/repo' }))
  on('process.run', (_$, e) => ({
    value: { ...RAN_OK, stdout: e.argv[1] === 'rev-parse' ? '/repo\naaa\n' : `# branch.oid aaa\n${many}\n` },
  }))
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: SHELL_START + 500, isLink: false } }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false } }) as never)

  await $.tool.call({ tool: 'Bash', command: 'npm install' } as never)

  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /Noch nichts geschrieben/ })).toBeDefined()
})

test('the TODO file is read tolerantly and every foreign line stays as it is', () => {
  const content = ['# Ideas', '', '- [ ] Write the notes', '* [x] Old one', 'just a remark', '- [ ] Later'].join('\n')
  expect(parseTodos(content)).toEqual([
    { line: 2, text: 'Write the notes', isDone: false, addedOn: '' },
    { line: 3, text: 'Old one', isDone: true, addedOn: '' },
    { line: 5, text: 'Later', isDone: false, addedOn: '' },
  ])
  expect(parseTodos('- [ ]   \n- no box\n')).toEqual([])

  const added = addTodo(content, '  Buy\nmilk  ')
  expect(added.endsWith('- [ ] Later\n- [ ] Buy milk\n')).toEqual(true)
  expect(added.startsWith('# Ideas\n\n- [ ] Write the notes\n* [x] Old one\njust a remark\n')).toEqual(true)
  expect(addTodo(content, '   ')).toEqual(content)
  expect(addTodo('', 'First')).toEqual('- [ ] First\n')
})

test('the day a task was noted rides along as a comment and survives ticking and renaming', () => {
  const content = addTodo('', 'Idea: a dark logo', '2026-10-12')
  expect(content).toEqual('- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n')

  const [item] = parseTodos(content)
  if (item === undefined) throw new Error('a task expected')
  expect(item).toEqual({ line: 0, text: 'Idea: a dark logo', isDone: false, addedOn: '2026-10-12' })

  expect(changeTodo(content, item, now => ({ ...now, isDone: true }))).toEqual(
    '- [x] Idea: a dark logo <!-- 2026-10-12 -->\n',
  )
  expect(changeTodo(content, item, now => ({ ...now, text: 'Idea: a light logo' }))).toEqual(
    '- [ ] Idea: a light logo <!-- 2026-10-12 -->\n',
  )
  // A comment in the middle of the text is part of the text, only one at the end is the day
  expect(parseTodos('- [ ] a <!-- 2026-10-12 --> b')[0]?.text).toEqual('a <!-- 2026-10-12 --> b')
  expect(parseTodos('- [ ] a <!-- soon -->')[0]?.addedOn).toEqual('')
  expect(dayStamp(new Date(2026, 0, 5, 23, 59).getTime())).toEqual('2026-01-05')
})

test('tidying moves the done tasks into an archive under a heading of the day', () => {
  const done = parseTodos('- [x] One <!-- 2026-10-01 -->\n- [ ] Open\n- [x] Two\n').filter(one => one.isDone)
  const first = archiveTodos('', done, '2026-10-16')
  expect(first).toEqual('## 2026-10-16\n\n- [x] One <!-- 2026-10-01 -->\n- [x] Two\n')

  // A second tidying on the same day joins the heading, the next day starts a new one
  const later = parseTodos('- [x] Three\n')
  expect(archiveTodos(first, later, '2026-10-16')).toEqual(`${first}- [x] Three\n`)
  expect(archiveTodos(first, later, '2026-10-17')).toEqual(`${first}\n## 2026-10-17\n\n- [x] Three\n`)
  expect(archiveTodos('# By hand', later, '2026-10-17')).toEqual('# By hand\n\n## 2026-10-17\n\n- [x] Three\n')
  expect(archiveTodos(first, [], '2026-10-17')).toEqual(first)

  // Only the archived ones leave the list, one ticked off in the meantime stays
  expect(clearDoneTodos('- [x] One\n- [x] Late\n- [ ] Open\n', ['One'])).toEqual('- [x] Late\n- [ ] Open\n')

  expect(archivePathOf('/home/sam/.claude/turbo-mod-todo.md')).toEqual('/home/sam/.claude/turbo-mod-todo-archive.md')
  expect(exportPathOf('C:\\Users\\Sam\\todo.MD')).toEqual('C:\\Users\\Sam\\todo.json')
  expect(exportPathOf('/home/sam/todo.txt')).toEqual('/home/sam/todo.txt.json')
})

test('the list goes out as plain text with the open tasks and as JSON with all of them', () => {
  const items = parseTodos('# Ideas\n- [ ] One <!-- 2026-10-12 -->\n- [x] Done\n- [ ] Two\n')
  expect(todosAsText(items)).toEqual('- One\n- Two')
  expect(todosAsText([])).toEqual('')

  const json = todosAsJson(items, '/home/sam/todo.md', '2026-10-16T19:00:00.000Z')
  expect(json.endsWith('\n')).toEqual(true)
  expect(JSON.parse(json)).toEqual({
    exportedAt: '2026-10-16T19:00:00.000Z',
    file: '/home/sam/todo.md',
    tasks: [
      { text: 'One', isDone: false, addedOn: '2026-10-12' },
      { text: 'Done', isDone: true, addedOn: null },
      { text: 'Two', isDone: false, addedOn: null },
    ],
  })
})

test('a task is ticked, renamed and removed by its line', () => {
  const content = '# Ideas\n- [ ] One\n- [ ] Two\n'
  const [one, two] = parseTodos(content)
  if (one === undefined || two === undefined) throw new Error('two tasks expected')

  expect(changeTodo(content, one, now => ({ ...now, isDone: true }))).toEqual('# Ideas\n- [x] One\n- [ ] Two\n')
  expect(changeTodo(content, two, now => ({ ...now, text: 'Two again' }))).toEqual(
    '# Ideas\n- [ ] One\n- [ ] Two again\n',
  )
  expect(changeTodo(content, one, () => undefined)).toEqual('# Ideas\n- [ ] Two\n')
  // An empty new text keeps the old one
  expect(changeTodo(content, one, now => ({ ...now, text: '  ' }))).toEqual(content)
})

test('a task that moved in the file is found by its text, one that is gone changes nothing', () => {
  const drawn = parseTodos('- [ ] One\n- [ ] Two\n')[1]
  if (drawn === undefined) throw new Error('a task expected')

  // Somebody added a line on top by hand since the pane drew the list
  const edited = '- [ ] New on top\n- [ ] One\n- [ ] Two\n'
  expect(changeTodo(edited, drawn, now => ({ ...now, isDone: true }))).toEqual(
    '- [ ] New on top\n- [ ] One\n- [x] Two\n',
  )
  expect(changeTodo('- [ ] One\n', drawn, now => ({ ...now, isDone: true }))).toEqual('- [ ] One\n')
})

test('open tasks come first in the order of the file, done ones below, and tidying removes only the done', () => {
  const items = parseTodos('- [x] Done\n- [ ] Low\n- [ ] Normal\n- [ ] High\n- [ ] Normal two\n')
  expect(sortTodos(items).map(one => one.text)).toEqual(['Low', 'Normal', 'High', 'Normal two', 'Done'])
  expect(clearDoneTodos('# Ideas\n- [x] Done\nremark\n- [ ] Low\n')).toEqual('# Ideas\nremark\n- [ ] Low\n')
  expect(formatTodo({ text: ' a  b ', isDone: true })).toEqual('- [x] a b')
})

test('a long task is cut to its room, a button does not shorten its label itself', () => {
  expect(fitTodoText('Short', 20)).toEqual('Short')
  expect(fitTodoText('Call the vet on Monday', 12)).toEqual('Call the...')
  expect(fitTodoText('Call the vet on Monday', 1)).toEqual('C...')
})

test('the TODO list lies below the home folder, with the slashes of that folder', () => {
  expect(todoPathIn('/home/sam')).toEqual('/home/sam/.claude/turbo-mod-todo.md')
  expect(todoPathIn('/home/sam/')).toEqual('/home/sam/.claude/turbo-mod-todo.md')
  expect(todoPathIn('C:\\Users\\Sam')).toEqual('C:\\Users\\Sam\\.claude\\turbo-mod-todo.md')
})

type TestOn = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]

/** Answers the file, the environment and git from memory. `tracked` names folders that count as a git repo. */
const todoHost = (on: TestOn, tracked: string[] = []) => {
  const disk: {
    content: string | undefined
    path: string
    gitDirs: string[]
    now: number
    /** The archive and the export, by path. */
    files: Record<string, string>
    /** Paths whose writing fails. */
    refused: string[]
    /** Every program the mod started apart from git. */
    runs: string[][]
  } = {
    content: undefined,
    path: '',
    gitDirs: [],
    now: new Date(2026, 9, 12, 9, 0, 0).getTime(),
    files: {},
    refused: [],
    runs: [],
  }
  // The test host turns a path into one of its own system
  const plain = (path: string): string =>
    path
      .split('\\')
      .join('/')
      .replace(/^[A-Za-z]:/, '')
  const isBeside = (path: string): boolean => /(-archive\.md|\.json)$/.test(path)
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: disk.now }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
  on('fs.exists', (_$, e) => ({
    value: isBeside(e.path) ? disk.files[plain(e.path)] !== undefined : disk.content !== undefined,
  }))
  on('fs.read', (_$, e) => ({ value: isBeside(e.path) ? (disk.files[plain(e.path)] ?? '') : (disk.content ?? '') }))
  on('fs.write', (_$, e) => {
    if (disk.refused.includes(plain(e.path))) return { deny: 'disk full' }
    if (isBeside(e.path)) disk.files[plain(e.path)] = e.text
    else {
      disk.content = e.text
      disk.path = plain(e.path)
    }

    return { value: undefined }
  })
  on('process.run', (_$, e) => {
    const isGit = e.argv[0] === 'git' && e.argv[3] === 'rev-parse'
    if (isGit) disk.gitDirs.push(String(e.argv[2]))
    else disk.runs.push(e.argv.map(String))

    return {
      value: {
        exitCode: 0,
        stdout: isGit && tracked.includes(String(e.argv[2])) ? 'true\n' : '',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  return disk
}

test('the widget TODO adds a task from the field and from /turbo todo, ticks it and tidies up', async ($, on) => {
  const disk = todoHost(on)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  // In a test the start runs with the first command
  expect((await $.command.run({ command: 'turbo', args: 'todo' } as never)).text).toEqual('0 tasks open.')
  expect(await ui.find({ text: /^TODO$/ })).toBeDefined()
  expect(await ui.find({ text: /^No tasks yet/ })).toBeDefined()

  // The field appears with the plus and takes the task on Enter
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
  await ui.press({ key: 'todo:add' })
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(1)
  await ui.input({ key: 'todo:input', text: 'Call the vet' })
  // The day comes from the clock of the host, 12 October in this test
  expect(disk.content).toEqual('- [ ] Call the vet <!-- 2026-10-12 -->\n')
  expect(disk.path).toEqual('/home/sam/.claude/turbo-mod-todo.md')
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
  expect(await ui.find({ text: /^1 open$/ })).toBeDefined()

  const answer = await $.command.run({ command: 'turbo', args: 'todo Idea: a dark logo' } as never)
  expect(answer.text).toEqual('Task added: Idea: a dark logo')
  expect(disk.content).toEqual('- [ ] Call the vet <!-- 2026-10-12 -->\n- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n')
  expect((await $.command.run({ command: 'turbo', args: 'todo' } as never)).text).toEqual('2 tasks open.')

  // One press on the text does nothing, a late second one neither
  await ui.press({ key: 'todo:text:0' })
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
  disk.now += 5000
  await ui.press({ key: 'todo:text:0' })
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
  // The second press right after it is the double click: the old text is in the field
  disk.now += 200
  await ui.press({ key: 'todo:text:0' })
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(1)
  await ui.input({ key: 'todo:input', text: 'Call the vet on Monday' })
  // Renaming keeps the day the task was noted
  expect(disk.content).toEqual(
    '- [ ] Call the vet on Monday <!-- 2026-10-12 -->\n- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n',
  )

  await ui.press({ key: 'todo:done:0' })
  expect(disk.content).toEqual(
    '- [x] Call the vet on Monday <!-- 2026-10-12 -->\n- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n',
  )
  expect(await ui.find({ text: /^1 open$/ })).toBeDefined()

  // Tidying asks a second time, then the done task moves into the archive next to the list
  await ui.press({ key: 'todo:tidy' })
  expect(disk.files).toEqual({})
  disk.now = new Date(2026, 9, 16, 21, 0, 0).getTime()
  await ui.press({ key: 'todo:tidy' })
  expect(disk.content).toEqual('- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n')
  expect(disk.files['/home/sam/.claude/turbo-mod-todo-archive.md']).toEqual(
    '## 2026-10-16\n\n- [x] Call the vet on Monday <!-- 2026-10-12 -->\n',
  )

  // Removing asks a second time as well, and it removes without an archive
  await ui.press({ key: 'todo:remove:0' })
  expect(disk.content).toEqual('- [ ] Idea: a dark logo <!-- 2026-10-12 -->\n')
  await ui.press({ key: 'todo:remove:0' })
  expect(disk.content).toEqual('')
  expect(Object.keys(disk.files)).toEqual(['/home/sam/.claude/turbo-mod-todo-archive.md'])
})

test('a failed archive keeps the done tasks in the list', async ($, on) => {
  const disk = todoHost(on)
  disk.content = '- [x] Done\n- [ ] Open\n'
  disk.refused.push('/home/sam/.claude/turbo-mod-todo-archive.md')
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  await $.command.run({ command: 'turbo', args: 'todo' } as never)

  await ui.press({ key: 'todo:tidy' })
  await ui.press({ key: 'todo:tidy' })
  expect(disk.content).toEqual('- [x] Done\n- [ ] Open\n')
  expect(disk.files).toEqual({})
})

test('/turbo todo copy puts the open tasks on the clipboard, export writes JSON next to the list', async ($, on) => {
  const disk = todoHost(on)
  disk.content = '# Ideas\n- [ ] One <!-- 2026-10-12 -->\n- [x] Done\n- [ ] Two\n'
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })

  const copied = await $.command.run({ command: 'turbo', args: 'todo copy' } as never)
  expect(copied.text).toEqual('2 open tasks are on the clipboard.')
  expect(disk.runs.some(argv => argv.join(' ').includes('- One\n- Two'))).toEqual(true)
  // The button in the pane does the same
  const runsBefore = disk.runs.length
  await ui.press({ key: 'todo:copy' })
  expect(disk.runs.length).toEqual(runsBefore + 1)

  const exported = await $.command.run({ command: 'turbo', args: 'todo export' } as never)
  expect(exported.text).toEqual('3 tasks written as JSON to: /home/sam/.claude/turbo-mod-todo.json')
  const json = JSON.parse(disk.files['/home/sam/.claude/turbo-mod-todo.json'] ?? '{}')
  expect(json.tasks).toEqual([
    { text: 'One', isDone: false, addedOn: '2026-10-12' },
    { text: 'Done', isDone: true, addedOn: null },
    { text: 'Two', isDone: false, addedOn: null },
  ])

  // A task that only starts with the word is still a task, the list itself stays as it was
  await $.command.run({ command: 'turbo', args: 'todo export the logo for print' } as never)
  expect(disk.content?.endsWith('- [ ] export the logo for print <!-- 2026-10-12 -->\n')).toEqual(true)

  disk.content = '- [x] Only done\n'
  expect((await $.command.run({ command: 'turbo', args: 'todo kopieren' } as never)).text).toEqual(
    'No open task to copy.',
  )
})

test('cancel closes the field without writing, and an empty Enter adds nothing', async ($, on) => {
  const disk = todoHost(on)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  await $.command.run({ command: 'turbo', args: 'todo' } as never)

  await ui.press({ key: 'todo:add' })
  await ui.press({ key: 'todo:cancel' })
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
  expect(disk.content).toEqual(undefined)

  await ui.press({ key: 'todo:add' })
  await ui.input({ key: 'todo:input', text: '   ' })
  expect(disk.content).toEqual(undefined)
  expect((await ui.findAll({ type: 'Input' })).length).toEqual(0)
})

test('a file inside a git repo is refused, so the tasks never reach a history', async ($, on) => {
  const disk = todoHost(on, ['/work/repo/notes'])
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })

  const refused = await $.command.run({ command: 'turbo', args: 'todo file /work/repo/notes/todo.md' } as never)
  expect(refused.text).toMatch(/lies inside a git repo/)
  expect((await $.command.run({ command: 'turbo', args: 'todo file' } as never)).text).toEqual(
    'The TODO list is kept in: /home/sam/.claude/turbo-mod-todo.md',
  )

  const taken = await $.command.run({ command: 'turbo', args: 'todo file /home/sam/notes/todo.md' } as never)
  expect(taken.text).toEqual('The TODO list is now kept in: /home/sam/notes/todo.md')
  await $.command.run({ command: 'turbo', args: 'todo Somewhere else' } as never)
  expect(disk.path).toEqual('/home/sam/notes/todo.md')
  expect(disk.gitDirs.includes('/home/sam/notes')).toEqual(true)
})

test('the sample data brings invented tasks and writes nothing', async ($, on) => {
  const disk = todoHost(on)
  // The real list holds a task with the text of an invented one, a click in the sample must not tick it
  const real = '- [ ] My real task\n- [ ] Write the release notes\n'
  disk.content = real
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  await $.command.run({ command: 'turbo', args: 'todo' } as never)
  expect((await ui.find({ key: 'todo:text:0' }))?.text).toEqual('My real task')

  await $.command.run({ command: 'turbo', args: 'demo' } as never)
  expect((await ui.find({ key: 'todo:text:0' }))?.text).toEqual('Write the release notes')
  // The pane is 40 columns wide here, the long task is cut
  expect((await ui.find({ key: 'todo:text:1' }))?.text).toEqual('Idea: a dark variant of the...')
  await ui.press({ key: 'todo:done:0' })
  expect(disk.content).toEqual(real)

  await $.command.run({ command: 'turbo', args: 'demo' } as never)
  expect((await ui.find({ key: 'todo:text:0' }))?.text).toEqual('My real task')
})

test('a sync pulls only repos that are behind and clean, the others are skipped', () => {
  const repo = (name: string, ahead: number, behind: number, changed: number, untracked = 0, isRead = true) => ({
    root: '/repos',
    dir: `/repos/${name}`,
    name,
    branch: 'main',
    ahead,
    behind,
    changed,
    untracked,
    isRead,
  })
  const { pull, skipped } = syncCandidates([
    repo('behind', 0, 2, 0),
    repo('new-files', 0, 1, 0, 3),
    repo('current', 0, 0, 0),
    repo('changed', 0, 1, 2),
    repo('diverged', 1, 1, 0),
    repo('unreadable', 0, 1, 0, 0, false),
  ])
  expect(pull.map(one => one.name)).toEqual(['behind', 'new-files'])
  expect(skipped.map(one => one.name)).toEqual(['changed', 'diverged', 'unreadable'])
})

test('[sync all] fetches every repo, pulls the clean ones behind and counts the rest', async ($, on) => {
  const git: string[] = []
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({
    value: ['clean', 'dirty', 'fresh'].map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })),
  }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  const pulledDirs: string[] = []
  on('process.run', (_$, e) => {
    const dir = String(e.init?.cwd)
    git.push(`${e.argv[1]} ${dir}`)
    if (e.argv[1] === 'pull') pulledDirs.push(dir)
    const behind = dir.endsWith('fresh') || pulledDirs.includes(dir) ? 0 : 2
    const changes = dir.endsWith('dirty') ? '1 .M N... 100644 100644 100644 a b file.ts\n' : ''

    return {
      value: {
        exitCode: 0,
        stdout: `# branch.head main\n# branch.ab +0 -${behind}\n${changes}`,
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })

  // One press only arms the button, nothing reaches git
  git.length = 0
  await ui.press({ key: 'repos:sync' })
  expect(git).toEqual([])
  expect((await ui.find({ key: 'repos:sync' }))?.text).not.toEqual('[sync all]')

  await ui.press({ key: 'repos:sync' })
  expect(git.filter(call => call.startsWith('fetch'))).toEqual([
    'fetch /repos/clean',
    'fetch /repos/dirty',
    'fetch /repos/fresh',
  ])
  // Only the clean repo behind the server is pulled, the one with changes is skipped
  expect(git.filter(call => call.startsWith('pull'))).toEqual(['pull /repos/clean'])
  expect(git[git.length - 1]).toEqual('status /repos/clean')
  expect((await ui.find({ key: 'repos:sync' }))?.text).toEqual('[sync all]')
})

const NOW_PLAYING = (fields: Record<string, unknown> = {}): string =>
  JSON.stringify({
    version: 1,
    app: 'retro-amp',
    running: true,
    state: 'playing',
    title: 'Space Oddity',
    artist: 'David Bowie',
    album: 'David Bowie',
    display_name: 'David Bowie - Space Oddity',
    position_seconds: 60,
    duration_seconds: 300,
    updated: 1760000000,
    commands: ['play_pause', 'play', 'pause', 'next', 'previous', 'stop'],
    ...fields,
  })

test('parseNowPlaying takes only the format of retro-amp', () => {
  const found = parseNowPlaying(NOW_PLAYING())
  expect(found?.state).toEqual('playing')
  expect(found?.updatedMs).toEqual(1760000000000)
  expect(found?.isRunning).toEqual(true)
  expect(parseNowPlaying(NOW_PLAYING({ app: 'other' }))).toEqual(undefined)
  expect(parseNowPlaying(NOW_PLAYING({ version: 2 }))).toEqual(undefined)
  expect(parseNowPlaying('{"app": "retro-amp", ')).toEqual(undefined)
  expect(parseNowPlaying(NOW_PLAYING({ state: 'exploding' }))?.state).toEqual('stopped')
})

test('positionAt runs on while a track plays and stops at its end', () => {
  const playing = parseNowPlaying(NOW_PLAYING()) as NonNullable<ReturnType<typeof parseNowPlaying>>
  expect(positionAt(playing, 1760000000000 + 7000)).toEqual(67)
  expect(positionAt(playing, 1760000000000 + 19000)).toEqual(79)
  expect(positionAt({ ...playing, durationSeconds: 62 }, 1760000000000 + 7000)).toEqual(62)
  expect(positionAt({ ...playing, state: 'paused' }, 1760000000000 + 7000)).toEqual(60)
  // Without a fresh writing retro-amp is gone, the time stands still
  expect(isLive(playing, 1760000000000 + STALE_MS)).toEqual(false)
  expect(positionAt(playing, 1760000000000 + STALE_MS)).toEqual(60)
  expect(isLive({ ...playing, isRunning: false }, 1760000000000)).toEqual(false)
})

test('formatPlayTime and trackName read like the display of a watch', () => {
  expect(formatPlayTime(0)).toEqual('0:00')
  expect(formatPlayTime(187.9)).toEqual('3:07')
  expect(formatPlayTime(3727)).toEqual('1:02:07')
  const playing = parseNowPlaying(NOW_PLAYING()) as NonNullable<ReturnType<typeof parseNowPlaying>>
  expect(trackName(playing)).toEqual('David Bowie - Space Oddity')
  expect(trackName({ ...playing, artist: '', displayName: 'track01' })).toEqual('track01')
  expect(statusPathIn('C:\\Users\\Sam\\')).toEqual('C:\\Users\\Sam\\.retro-amp\\now-playing.json')
  expect(controlPathIn('/home/sam')).toEqual('/home/sam/.retro-amp/control')
})

/** Answers the status file of retro-amp and the control file from memory. */
const musicHost = (on: TestOn) => {
  const disk: { status: string | undefined; control: string; controlPath: string } = {
    status: undefined,
    control: '',
    controlPath: '',
  }
  on('store.set', () => ({ value: undefined }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
  on('ui.panes', () => ({ value: [{ id: 'turbo-mod', isPlaced: true }] }) as never)
  on('fs.exists', (_$, e) => ({ value: e.path.endsWith('now-playing.json') && disk.status !== undefined }))
  on('fs.read', () => ({ value: disk.status ?? '' }))
  on('fs.write', (_$, e) => {
    disk.control = e.text
    disk.controlPath = e.path
      .split('\\')
      .join('/')
      .replace(/^[A-Za-z]:/, '')

    return { value: undefined }
  })
  on('process.run', () => ({
    value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))

  return disk
}

test('without the status file of retro-amp the widget does not appear', async ($, on) => {
  const disk = musicHost(on)
  const clock = mock.clock(on, { now: 1760000000000 })
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await $.command.run({ command: 'turbo', args: 'todo' } as never)
  expect(await ui.find({ text: /^retro-amp$/ })).toEqual(undefined)
  expect(await ui.find({ key: 'music:next' })).toEqual(undefined)
  // Not even the line that separates it from the next widget
  const rules = (await ui.findAll({ text: /^─+$/ })).length

  // retro-amp starts later: the slow beat finds it within ten seconds
  disk.status = NOW_PLAYING({ updated: 1760000009 })
  await clock.advance(10000)
  expect(await ui.find({ text: /^retro-amp$/ })).toBeDefined()
  expect((await ui.findAll({ text: /^─+$/ })).length).toEqual(rules + 1)
})

test('the widget retro-amp shows the track, lets the time run and sends commands', GERMAN, async ($, on) => {
  const disk = musicHost(on)
  const clock = mock.clock(on, { now: 1760000000000 })
  disk.status = NOW_PLAYING()
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await $.command.run({ command: 'turbo', args: 'todo' } as never)
  expect(await ui.find({ text: /^retro-amp$/ })).toBeDefined()
  expect(await ui.find({ text: /▶ läuft/ })).toBeDefined()
  expect(await ui.find({ text: /^David Bowie - Space Oddity$/ })).toBeDefined()
  expect(await ui.find({ text: / 1:00 \/ 5:00$/ })).toBeDefined()

  // A second later the timer has read again, the time runs on without a new writing
  await clock.advance(3000)
  expect(await ui.find({ text: / 1:03 \/ 5:00$/ })).toBeDefined()

  await ui.press({ key: 'music:next' })
  expect(disk.control).toEqual('next')
  expect(disk.controlPath).toEqual('/home/sam/.retro-amp/control')
  await ui.press({ key: 'music:play_pause' })
  expect(disk.control).toEqual('play_pause')

  // Right after its start retro-amp has no track: a hint instead of an empty line, no time
  disk.status = NOW_PLAYING({
    state: 'stopped',
    title: '',
    artist: '',
    album: '',
    display_name: '',
    position_seconds: 0,
    duration_seconds: 0,
    updated: 1760000003,
  })
  await clock.advance(1000)
  expect(await ui.find({ text: /^kein Titel geladen$/ })).toBeDefined()
  expect(await ui.find({ text: / 0:00$/ })).toEqual(undefined)
  expect(await ui.find({ key: 'music:play_pause' })).toBeDefined()

  // retro-amp has ended: the last track stays, dimmed and without buttons
  disk.status = NOW_PLAYING({ running: false, state: 'stopped', updated: 1760000003 })
  await clock.advance(1000)
  expect(await ui.find({ text: /zuletzt gespielt/ })).toBeDefined()
  expect(await ui.find({ text: /^David Bowie - Space Oddity$/ })).toBeDefined()
  expect(await ui.find({ key: 'music:next' })).toEqual(undefined)
})

test('the input history counts the typed slash commands, a broken line is skipped', () => {
  const history = [
    JSON.stringify({ display: '/update-skill', timestamp: 1 }),
    JSON.stringify({ display: '  /update-skill please', timestamp: 2 }),
    JSON.stringify({ display: '/release', timestamp: 3 }),
    JSON.stringify({ display: 'a prompt with /update-skill in it', timestamp: 4 }),
    'not json at all',
    JSON.stringify({ other: 'field' }),
    '',
  ].join('\n')
  expect(countSlashCommands(history)).toEqual({ 'update-skill': 2, release: 1 })
  expect(countSlashCommands('')).toEqual({})
  expect(historyPathIn('C:\\Users\\Sam')).toEqual('C:\\Users\\Sam\\.claude\\history.jsonl')
})

test('the dialog lists ticked commands first, then by use, then by name, without the hidden ones', () => {
  const commands = [
    { name: 'zeta', description: 'Last by name', count: 0 },
    { name: 'clear', description: 'Built in', count: 63 },
    { name: 'release', description: 'Release a version', count: 58 },
    { name: 'alpha', description: 'First by name', count: 0 },
    { name: 'update-skill', description: 'Save what was learned', count: 170 },
    { name: 'daily', description: 'Summary for the daily', count: 2 },
  ]
  const order = sortCommands(commands, ['daily'], ['clear']).map(one => one.name)
  expect(order).toEqual(['daily', 'update-skill', 'release', 'alpha', 'zeta'])

  expect(filterCommands(commands, 'RELEASE').map(one => one.name)).toEqual(['release'])
  expect(filterCommands(commands, 'learned').map(one => one.name)).toEqual(['update-skill'])
  expect(filterCommands(commands, '  ').length).toEqual(commands.length)
})

test('/turbo befehle opens the dialog sorted by use, with filter, pages and ticks', GERMAN, async ($, on) => {
  const filler = Array.from({ length: 30 }, (_, at) => ({
    name: `skill-${String(at).padStart(2, '0')}`,
    description: 'Filler',
    source: 'skills',
  }))
  const history = ['/update-skill', '/update-skill', '/release', '/clear', '/clear', '/clear']
    .map(display => JSON.stringify({ display }))
    .join('\n')
  on('store.set', () => ({ value: undefined }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
  on('fs.read', (_$, e) => ({ value: e.path.endsWith('history.jsonl') ? history : '' }))
  // The test host has no list of its own, so the test hands one in
  on(
    'command.list',
    () =>
      ({
        value: [
          ...filler,
          { name: 'release', description: 'Release a version', source: 'skills' },
          { name: 'clear', description: 'Clear the conversation', source: 'builtin' },
          { name: 'turbo', description: 'Turbo-MOD', source: 'plugin' },
          { name: 'update-skill', description: 'Save what was learned', source: 'skills' },
        ],
      }) as never,
  )
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  const main = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await main.press({ key: 'notice:accept' })

  const answer = await $.command.run({ command: 'turbo', args: 'befehle' } as never)
  expect(answer.text).toEqual('34 Befehle gelesen, der Dialog ist offen.')

  const dialog = await $.ui.mount({ ...MOUNT, requestId: 'turbo-befehle', surface: 'terminal' })
  // /clear has its button in the Claude widget and /turbo is the mod itself
  expect(await dialog.find({ text: /^32 Befehle, 0 angehakt/ })).toBeDefined()
  expect(await dialog.find({ key: 'pick:clear' })).toBeUndefined()
  expect(await dialog.find({ key: 'pick:turbo' })).toBeUndefined()
  const order = (await dialog.findAll({ text: /^\/[a-z0-9-]+ {2}/ })).map(one => one.text.split(' ')[0])
  expect(order.slice(0, 3)).toEqual(['/update-skill', '/release', '/skill-00'])
  expect(await dialog.find({ text: '2×' })).toBeDefined()

  // 32 commands do not fit on one page, the last filler is on the second
  expect(await dialog.find({ key: 'pick:skill-29' })).toBeUndefined()
  await dialog.press({ key: 'pick:next' })
  expect(await dialog.find({ key: 'pick:skill-29' })).toBeDefined()
  await dialog.press({ key: 'pick:back' })

  // A tick moves the command to the top, the filter narrows the list while typing
  await dialog.press({ key: 'pick:skill-07' })
  expect((await dialog.find({ key: 'pick:skill-07' }))?.text).toEqual('[x]')
  const ticked = (await dialog.findAll({ text: /^\/[a-z0-9-]+ {2}/ })).map(one => one.text.split(' ')[0])
  expect(ticked[0]).toEqual('/skill-07')
  await dialog.input({ key: 'pick:filter', text: 'release' })
  expect((await dialog.findAll({ text: /^\/[a-z0-9-]+ {2}/ })).length).toEqual(1)
})

test('the file of ticked commands is a Markdown list, written by hand or by the dialog', () => {
  const file = formatCommandFile(['daily', 'repo-sync'], 'Quick commands of Turbo-MOD')
  expect(file).toEqual('# Quick commands of Turbo-MOD\n\n- /daily\n- /repo-sync\n')
  expect(parseCommandFile(file)).toEqual(['daily', 'repo-sync'])
  // A hand written file may leave out the slash, use stars and repeat itself, prose is ignored
  expect(parseCommandFile('Meine Befehle\n* release\n- /daily  am Morgen\n- /daily\n')).toEqual(['release', 'daily'])
  expect(commandsPathIn('C:\\Users\\Sam')).toEqual('C:\\Users\\Sam\\.claude\\turbo-mod-commands.md')
  expect(commandsPathIn('/home/sam/')).toEqual('/home/sam/.claude/turbo-mod-commands.md')
})

test('buttonLines counts the lines a wrapping row of buttons takes', () => {
  expect(buttonLines([], 20)).toEqual(1)
  expect(buttonLines(['[/daily]', '[pick]'], 20)).toEqual(1)
  // 8 + 1 + 11 = 20 still fits, the next one wraps
  expect(buttonLines(['[/daily]', '[/repo-sync]', '[pick]'], 20)).toEqual(2)
  expect(buttonLines(['[/a-very-long-command-name]'], 10)).toEqual(1)
})

test(
  'the widget Befehle shows the ticked commands as buttons, runs them and saves the ticks',
  GERMAN,
  async ($, on) => {
    const disk: Record<string, string> = { '/home/sam/.claude/turbo-mod-commands.md': '# Meine\n\n- /daily\n' }
    const ran: string[] = []
    on('store.set', () => ({ value: undefined }))
    on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
    // On Windows the host hands the paths on with a drive and backslashes
    const plain = (path: string) => path.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
    on('fs.exists', (_$, e) => ({ value: plain(e.path) in disk }))
    on('fs.read', (_$, e) => ({ value: disk[plain(e.path)] ?? '' }))
    on('fs.write', (_$, e) => {
      disk[plain(e.path)] = e.text

      return { value: undefined }
    })
    on(
      'command.list',
      () =>
        ({
          value: [
            { name: 'daily', description: 'Summary for the daily', source: 'skills' },
            { name: 'repo-sync', description: 'Are my repos current', source: 'skills' },
          ],
        }) as never,
    )
    on('ui.open', () => ({ value: { isPlaced: true } }) as never)
    // Beneath the hooks of the mod: what /turbo does not answer lands here
    on('command.run', (_$, e) => {
      ran.push(e.command)

      return { value: { text: '' } } as never
    })
    // The pane starts the mod only after its first render, a command starts it right away
    await $.command.run({ command: 'turbo', args: 'lang de' } as never)
    const main = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
    await main.press({ key: 'notice:accept' })
    expect(await main.find({ text: /^Befehle$/ })).toBeDefined()
    expect((await main.find({ key: 'quick:daily' }))?.text).toEqual('[/daily]')

    // A press runs the command as if it was typed
    await main.press({ key: 'quick:daily' })
    expect(ran).toEqual(['daily'])

    // A tick in the dialog lands in the file and as a button in the pane
    await main.press({ key: 'quick:pick' })
    const dialog = await $.ui.mount({ ...MOUNT, requestId: 'turbo-befehle', surface: 'terminal' })
    expect((await dialog.find({ key: 'pick:daily' }))?.text).toEqual('[x]')
    await dialog.press({ key: 'pick:repo-sync' })
    expect(disk['/home/sam/.claude/turbo-mod-commands.md']).toEqual(
      '# Schnellbefehle von Turbo-MOD\n\n- /daily\n- /repo-sync\n',
    )
    expect(await main.find({ key: 'quick:repo-sync' })).toBeDefined()

    // Without a tick the section goes, the button to pick moves next to /compact and /clear
    await dialog.press({ key: 'pick:daily' })
    await dialog.press({ key: 'pick:repo-sync' })
    expect(parseCommandFile(disk['/home/sam/.claude/turbo-mod-commands.md'] ?? 'x')).toEqual([])
    expect(await main.find({ text: /^Befehle$/ })).toEqual(undefined)
    expect(await main.find({ key: 'quick:pick' })).toEqual(undefined)
    expect((await main.find({ key: 'session:commands' }))?.text).toEqual('[Befehle]')
  },
)

test('a failed save of the ticks shows a toast', GERMAN, async ($, on) => {
  const toasts: string[] = []
  on('store.set', () => ({ value: undefined }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
  on('fs.write', () => {
    throw new Error('read-only')
  })
  on('command.list', () => ({ value: [{ name: 'daily', description: 'Daily', source: 'skills' }] }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  on('ui.toast', (_$, e) => {
    toasts.push(String(e.text ?? e))

    return { value: undefined } as never
  })
  await $.command.run({ command: 'turbo', args: 'befehle' } as never)
  const dialog = await $.ui.mount({ ...MOUNT, requestId: 'turbo-befehle', surface: 'terminal' })
  await dialog.press({ key: 'pick:daily' })
  expect(toasts.some(one => one.includes('ließ sich nicht speichern'))).toEqual(true)
})

const OK = (stdout = '', exitCode = 0, stderr = '') => ({
  value: { exitCode, stdout, stderr, isStdoutTruncated: false, isStderrTruncated: false },
})

test('a list with Windows line endings can be ticked and keeps them', () => {
  const file = '- [ ] One\r\n- [ ] Two\r\n'
  const item = parseTodos(file)[0] as never
  expect(changeTodo(file, item, now => ({ ...now, isDone: true }))).toEqual('- [x] One\r\n- [ ] Two\r\n')
  expect(changeTodo(file, item, () => undefined)).toEqual('- [ ] Two\r\n')
  expect(clearDoneTodos('- [x] One\r\n- [ ] Two\r\n')).toEqual('- [ ] Two\r\n')
  expect(addTodo(file, 'Three')).toEqual(`${file}- [ ] Three\r\n`)
})

test('tidying a list with Windows line endings archives each task once', async ($, on) => {
  const disk = todoHost(on)
  disk.content = '- [x] Done\r\n- [ ] Open\r\n'

  await $.command.run({ command: 'turbo', args: 'todo' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  for (let i = 0; i < 4; i += 1) if (await ui.find({ key: 'todo:tidy' })) await ui.press({ key: 'todo:tidy' })
  const archive = Object.values(disk.files).join('')
  expect(archive.split('Done').length - 1).toEqual(1)
})

test('the sample folder never reaches the stored repo folders', async ($, on) => {
  const kept: unknown[] = []
  on('store.set', (_$, e) => {
    kept.push([e.key, e.value])
    return { value: undefined }
  })
  on('clock.now', () => ({ value: 1760000000000 }))
  on('process.run', () => OK())
  await $.command.run({ command: 'turbo', args: 'demo' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'repos:remove:/home/sam/projects' })
  await $.command.run({ command: 'turbo', args: 'repos /other' } as never)
  expect(kept.filter(one => (one as unknown[])[0] === 'reposRoots')).toEqual([])
})

test('sample data during a run stays untouched and the repos can be read again afterwards', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({ value: [{ name: 'secret-repo', kind: 'dir', size: 0, mtimeMs: 0, isLink: false }] }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  let release: () => void = () => undefined
  let hold = false
  let statusCalls = 0
  on('process.run', async (_$, e) => {
    if (e.argv[1] === 'status') {
      statusCalls += 1
      if (hold)
        await new Promise<void>(done => {
          release = done
        })
    }
    return OK('# branch.head main\n# branch.ab +0 -2\n')
  })
  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  hold = true
  const running = $.command.run({ command: 'turbo', args: 'repos' } as never)
  for (let i = 0; i < 5000 && statusCalls < 2; i += 1) await Promise.resolve()
  if (statusCalls < 2) throw new Error('second read never started')
  await $.command.run({ command: 'turbo', args: 'demo' } as never)
  hold = false
  release()
  await running
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  const real = await ui.find({ text: /secret-repo/ })
  const sample = await ui.find({ text: /website/ })
  await $.command.run({ command: 'turbo', args: 'demo' } as never)
  const before = statusCalls
  await $.command.run({ command: 'turbo', args: 'repos' } as never)
  expect({ real: real !== undefined, sample: sample !== undefined, readsAgain: statusCalls > before }).toEqual({
    real: false,
    sample: true,
    readsAgain: true,
  })
})

test(
  '/turbo feed off stays off even with a feed in the options',
  { options: { ticketFeed: 'my-feed' } },
  async ($, on) => {
    on('store.get', (_$, e) => ({ value: e.key === 'feedCommand' ? '' : undefined }))
    on('store.set', () => ({ value: undefined }))
    on('clock.now', () => ({ value: 1760000000000 }))
    on('process.run', () => OK())
    await $.command.run({ command: 'turbo', args: 'lang en' } as never)
    const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
    expect(await ui.find({ key: 'fold:feed' })).toEqual(undefined)
  },
)

test('[sync all] says how many repos could not be fetched', async ($, on) => {
  const toasts: string[] = []
  on('ui.toast', (_$, e) => {
    toasts.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('fs.list', () => ({ value: [{ name: 'one', kind: 'dir', size: 0, mtimeMs: 0, isLink: false }] }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }))
  on('process.run', (_$, e) =>
    e.argv[1] === 'fetch'
      ? OK('', 128, 'fatal: could not resolve host')
      : OK('# branch.head main\n# branch.ab +0 -0\n'),
  )
  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  await ui.press({ key: 'repos:sync' })
  await ui.press({ key: 'repos:sync' })
  expect(toasts.join(' | ')).toMatch(/1 not fetched/)
})

test('two ticks in quick succession both reach the file', async ($, on) => {
  const disk = todoHost(on)
  disk.content = '- [ ] One\n- [ ] Two\n'

  await $.command.run({ command: 'turbo', args: 'todo' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  await ui.press({ key: 'notice:accept' })
  await Promise.all([ui.press({ key: 'todo:done:0' }), ui.press({ key: 'todo:done:1' })])
  expect(disk.content).toEqual('- [x] One\n- [x] Two\n')
})

test('the same file in two spellings is one entry', async ($, on) => {
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: 1, isLink: false } }))
  on('process.run', () => OK())
  on('tool.call', { tool: 'Write' }, () => ({
    result: { type: 'create', filePath: 'x', content: 'x', structuredPatch: [], originalFile: null },
  }))
  await $.tool.call({ tool: 'Write', file_path: 'C:\\x\\a.md', content: 'x' } as never)
  await $.tool.call({ tool: 'Write', file_path: 'C:/x/a.md', content: 'x' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  const keys = (await ui.findAll({ type: 'Button' }))
    .map(one => String(one.key))
    .filter(key => key.startsWith('copy-path:'))
  expect(keys.length === 1 ? 'one' : keys).toEqual('one')
})

test('a tick keeps what another session ticked in the meantime', async ($, on) => {
  let content = '- /alpha\n'
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/sam' : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  on('process.run', () => OK())
  on('fs.exists', (_$, e) => ({ value: e.path.includes('turbo-mod-commands') }))
  on('fs.read', (_$, e) => ({ value: e.path.includes('turbo-mod-commands') ? content : '' }))
  on('fs.write', (_$, e) => {
    content = e.text
    return { value: undefined }
  })
  on('command.list', () => ({ value: ['alpha', 'beta', 'gamma'].map(name => ({ name, description: name })) }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  await $.command.run({ command: 'turbo', args: 'commands' } as never)
  const ui = await $.ui.mount({ ...MOUNT, requestId: 'turbo-befehle', surface: 'terminal' })
  content = '- /alpha\n- /beta\n'
  await ui.press({ key: 'pick:gamma' })
  expect(content).toMatch(/beta/)
})

test('a semicolon in a name never starts a second command in Windows Terminal', () => {
  const wt = { os: 'windows', terminal: 'wt' } as const
  expect(openEditorArgv(wt, 'nvim', 'C:\\a;calc.md', 'C:\\x;y')?.slice(6)).toEqual([
    'C:\\x\\;y',
    'nvim',
    'C:\\a\\;calc.md',
  ])
  const own = terminalActions(wt, 'C:\\x;y').flatMap(action => (action.key === 'close-last' ? [] : action.argv))
  // Only the separator before swap-pane is a real one
  expect(own.filter(one => /(^|[^\\]);/.test(one))).toEqual([';'])
})

test('folders without a repo do not count against the limit of repos', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1760000000000 }))
  const names = [...Array.from({ length: 250 }, (_one, index) => `plain-${index}`), 'last-repo']
  on('fs.list', () => ({ value: names.map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) }))
  on('fs.stat', (_$, e) =>
    e.path.includes('last-repo')
      ? { value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }
      : { value: { kind: 'other', size: 0, mtimeMs: 0, isLink: false } },
  )
  on('process.run', () => OK('# branch.head main\n# branch.ab +0 -2\n'))
  await $.command.run({ command: 'turbo', args: 'repos /repos' } as never)
  const ui = await $.ui.mount({ ...MOUNT, surface: 'terminal' })
  expect(await ui.find({ text: /last-repo/ })).toBeDefined()
})
