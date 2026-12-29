// Which commands the given operating system and terminal need - without $ and therefore directly testable.

import type { HostInfo } from '../types'

export type TerminalAction = {
  /** Key of the command, also the key of its label in texts.ts. */
  key: string
  argv: string[]
  /** True for commands that close something: the button then asks once. */
  needsConfirm?: true
}

/** A program with the variables it gets on top of the environment. */
export type HostCommand = { argv: string[]; env?: Record<string, string> }

export const CHEAT_SHEET = 'https://www.michaelblaess.de/helfer/windows-terminal.html'

/** Detects operating system and terminal from environment variables and the output of `uname -s`. */
export const detectHost = (
  env: {
    os?: string
    wtSession?: string
    tmux?: string
    kittyWindowId?: string
    kittyListenOn?: string
    termProgram?: string
  },
  uname?: string,
): HostInfo => {
  const isWindows = (env.os ?? '').toLowerCase() === 'windows_nt'
  const os = isWindows ? 'windows' : (uname ?? '').trim().toLowerCase() === 'darwin' ? 'mac' : 'linux'
  const isSet = (value?: string): boolean => value !== undefined && value.trim().length > 0
  // tmux first: if it runs inside Windows Terminal (WSL), tmux splits the window
  if (isSet(env.tmux)) return { os, terminal: 'tmux' }
  if (isSet(env.wtSession)) return { os, terminal: 'wt' }
  // kitty only takes commands from outside over its socket, the window alone is not enough
  if (isSet(env.kittyWindowId)) {
    return isSet(env.kittyListenOn) ? { os, terminal: 'kitty' } : { os, terminal: 'none', hint: 'kitty-remote-off' }
  }
  // Ghostty has no command that splits a window from outside
  if ((env.termProgram ?? '').trim().toLowerCase() === 'ghostty') return { os, terminal: 'none', hint: 'ghostty' }

  return { os, terminal: 'none' }
}

/** Command that opens a file or folder with the default application. */
export const openDefaultArgv = (host: HostInfo, path: string): string[] => {
  // explorer.exe only understands backslashes, in return it needs no shell and no quoting
  if (host.os === 'windows') return ['explorer.exe', path.replace(/\//g, '\\')]

  return host.os === 'mac' ? ['open', path] : ['xdg-open', path]
}

// Windows Terminal starts a new command at every semicolon, even inside an argument. Without the
// backslash a file or folder name could therefore start a program.
const forWt = (value: string): string => value.replaceAll(';', '\\;')

/** Command that opens the file in the editor in a new split, or undefined without a splittable terminal. */
export const openEditorArgv = (host: HostInfo, editor: string, path: string, cwd: string): string[] | undefined => {
  if (host.terminal === 'wt') {
    return ['wt.exe', '-w', '0', 'split-pane', '-V', '-d', forWt(cwd), forWt(editor), forWt(path)]
  }
  if (host.terminal === 'tmux') return ['tmux', 'split-window', '-h', '-c', cwd, editor, path]
  if (host.terminal === 'kitty') return [...KITTY_LAUNCH, '--location=vsplit', '--cwd', cwd, editor, path]

  return undefined
}

// Windows Terminal has no command for closing. So: focus the last active pane,
// then send the key combination for "close pane" to the foreground window.
const WT_CLOSE_LAST =
  "wt.exe -w 0 move-focus previous; Start-Sleep -Milliseconds 400; (New-Object -ComObject WScript.Shell).SendKeys('^+w')"

// kitty finds its socket through KITTY_LISTEN_ON. The directions only count in the layout "splits".
const KITTY_LAUNCH = ['kitty', '@', 'launch']

// kitty has no split to the left either: split right, the new window is the active one, move it left.
// The folder travels as an argument and never as part of the script.
const KITTY_SPLIT_LEFT = 'kitty @ launch --location=vsplit --cwd "$1" && kitty @ action move_window left'

/** The window commands of the terminal, empty without a splittable terminal. */
export const terminalActions = (host: HostInfo, cwd: string): TerminalAction[] => {
  if (host.terminal === 'wt') {
    const split = ['wt.exe', '-w', '0', 'split-pane']
    const dir = forWt(cwd)

    return [
      // A split to the left is missing on the command line: split right and swap the two panes
      { key: 'split-left', argv: [...split, '-V', '-d', dir, ';', 'swap-pane', 'left'] },
      { key: 'split-right', argv: [...split, '-V', '-d', dir] },
      { key: 'split-down', argv: [...split, '-H', '-d', dir] },
      { key: 'new-tab', argv: ['wt.exe', '-w', '0', 'new-tab', '-d', dir] },
      { key: 'close-last', argv: ['powershell.exe', '-NoProfile', '-Command', WT_CLOSE_LAST], needsConfirm: true },
    ]
  }

  if (host.terminal === 'tmux') {
    return [
      { key: 'split-left', argv: ['tmux', 'split-window', '-h', '-b', '-c', cwd] },
      { key: 'split-right', argv: ['tmux', 'split-window', '-h', '-c', cwd] },
      { key: 'split-down', argv: ['tmux', 'split-window', '-v', '-c', cwd] },
      { key: 'new-tab', argv: ['tmux', 'new-window', '-c', cwd] },
      // The active pane is Claude's own, so the last used other one
      { key: 'close-last', argv: ['tmux', 'kill-pane', '-t', '{last}'], needsConfirm: true },
    ]
  }

  if (host.terminal === 'kitty') {
    return [
      { key: 'split-left', argv: ['sh', '-c', KITTY_SPLIT_LEFT, 'sh', cwd] },
      { key: 'split-right', argv: [...KITTY_LAUNCH, '--location=vsplit', '--cwd', cwd] },
      { key: 'split-down', argv: [...KITTY_LAUNCH, '--location=hsplit', '--cwd', cwd] },
      { key: 'new-tab', argv: [...KITTY_LAUNCH, '--type=tab', '--cwd', cwd] },
      // recent:0 is the active window and with it Claude's own, recent:1 the one used before
      { key: 'close-last', argv: ['kitty', '@', 'close-window', '--match', 'recent:1'], needsConfirm: true },
    ]
  }

  return []
}

const windowsPicker = (title: string): string =>
  [
    '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
    'Add-Type -AssemblyName System.Windows.Forms',
    '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
    `$dialog.Description = '${title}'`,
    // Without a window in the foreground the dialog opens behind the terminal
    '$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }',
    "if ($dialog.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dialog.SelectedPath) }",
  ].join('; ')

/**
 * Command that shows a folder dialog and prints the chosen path.
 * The title ends up in a command text, so quotes in it are removed.
 */
export const pickFolderArgv = (host: HostInfo, title: string): string[] => {
  const safe = title.replace(/['"`$]/g, '')
  if (host.os === 'windows') return ['powershell.exe', '-NoProfile', '-STA', '-Command', windowsPicker(safe)]
  if (host.os === 'mac') return ['osascript', '-e', `POSIX path of (choose folder with prompt "${safe}")`]

  return ['zenity', '--file-selection', '--directory', `--title=${safe}`]
}

/**
 * Command that prints the full path of a program. A new pane inherits the environment of the
 * terminal and not that of Claude Code, so the bare name is not always enough there.
 * `$PATH:` keeps where.exe out of the current folder, a repo could bring its own nvim.cmd.
 */
export const whereArgv = (host: HostInfo, program: string): string[] =>
  host.os === 'windows' ? ['where.exe', `$PATH:${program}`] : ['which', program]

/** Splits a list of folders written with ; or line breaks, without blanks and without duplicates. */
export const splitRoots = (text: string): string[] => [
  ...new Set(
    text
      .split(/[;\n]/)
      .map(one => one.trim())
      .filter(one => one.length > 0),
  ),
]

/** True if the name is already a path and does not have to be looked up first. */
export const isPath = (program: string): boolean => /[\\/]/.test(program)

/** Appends a name to a folder, with the separator the folder itself uses. */
export const joinPath = (dir: string, name: string): string => {
  const separator = dir.includes('\\') ? '\\' : '/'

  return dir.endsWith('/') || dir.endsWith('\\') ? `${dir}${name}` : `${dir}${separator}${name}`
}

export const CLAUDE_SHEET = 'https://www.michaelblaess.de/helfer/claude-code.html'

// The text travels as an argument and never as part of the script, so nothing in it is run
const POSIX_COPY = 'if command -v wl-copy >/dev/null 2>&1; then wl-copy; else xclip -selection clipboard; fi'

// PowerShell ends a string at typographic quotes as well, so quoting a text is not safe. The value
// travels in a variable instead, the script itself is fixed text.
const COPY_VARIABLE = 'TURBO_MOD_COPY'

const powershell = (script: string, value: string): HostCommand => ({
  argv: ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', script],
  env: { [COPY_VARIABLE]: value },
})

/** Command that puts a text on the clipboard. */
export const copyTextArgv = (host: HostInfo, text: string): HostCommand => {
  if (host.os === 'windows') return powershell(`Set-Clipboard -Value $env:${COPY_VARIABLE}`, text)
  if (host.os === 'mac') return { argv: ['sh', '-c', 'printf %s "$1" | pbcopy', 'sh', text] }

  return { argv: ['sh', '-c', `printf %s "$1" | { ${POSIX_COPY}; }`, 'sh', text] }
}

/** Command that puts the content of a text file on the clipboard. */
export const copyFileArgv = (host: HostInfo, path: string): HostCommand => {
  if (host.os === 'windows') {
    return powershell(`Get-Content -Raw -Encoding UTF8 -LiteralPath $env:${COPY_VARIABLE} | Set-Clipboard`, path)
  }
  if (host.os === 'mac') return { argv: ['sh', '-c', 'pbcopy < "$1"', 'sh', path] }

  return { argv: ['sh', '-c', `{ ${POSIX_COPY}; } < "$1"`, 'sh', path] }
}

/** Splits a command line into program and arguments. Double quotes keep blanks together. */
export const splitCommand = (line: string): string[] =>
  (line.match(/"[^"]*"|\S+/g) ?? []).map(part => part.replace(/^"(.*)"$/, '$1'))
