// What a shell command says about the files it writes: the paths it names and the folders it goes to.

import { splitPath } from './format'
import { pathKey, repoPath } from './git'

/** What a path in a command can stand on. `vars` are the variables whose value is known beforehand. */
export type ShellGround = { cwd: string; home: string; temp: string; vars: Record<string, string> }

export type ShellPaths = {
  /** Absolute paths the command names, files and folders alike. */
  named: string[]
  /** Folders the command changes into or points git at. */
  folders: string[]
}

// A long script holds many words that only look like a path
const MAX_NAMED = 150

const MAX_GUESSED_FOLDERS = 3

const isDrive = (path: string): boolean => /^[A-Za-z]:[\\/]/.test(path)

export const isAbsolute = (path: string): boolean => isDrive(path) || path.startsWith('/')

/** True for the folder itself and everything below it. */
export const isInside = (path: string, folder: string): boolean => {
  const inner = pathKey(path)
  const outer = pathKey(folder).replace(/[\\/]+$/, '')

  return inner === outer || inner.startsWith(`${outer}/`) || inner.startsWith(`${outer}\\`)
}

// Resolves . and .. so that one file has one spelling
const folded = (path: string): string => {
  const drive = isDrive(path) ? path.slice(0, 2).toUpperCase() : ''
  const parts: string[] = []
  for (const part of path.slice(drive.length).split(/[\\/]+/)) {
    if (part === '' || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }

  return drive === '' ? `/${parts.join('/')}` : `${drive}\\${parts.join('\\')}`
}

/** The absolute path a word of a command means, undefined if it cannot be one. */
const resolved = (word: string, base: string, ground: ShellGround): string | undefined => {
  // What is still a variable, a pattern, an address or a network share is not looked up
  if (/[$*?<>|"\n]|:\/\//.test(word) || /^(\\\\|\/\/)/.test(word)) return undefined

  let path = word
  if (/^~(?=[\\/]|$)/.test(path)) {
    if (ground.home === '') return undefined
    path = `${ground.home}${path.slice(1)}`
  }

  if (isDrive(ground.cwd)) {
    // Git Bash writes C:\ as /c/ and the temporary folder as /tmp
    path = path.replace(/^\/([A-Za-z])(?=\/|$)/, '$1:/')
    if (/^\/tmp(?=\/|$)/.test(path) && ground.temp !== '') path = `${ground.temp}${path.slice(4)}`
    if (path.startsWith('/')) return undefined
  }

  // C:name without a separator is relative to a drive, and anything else with a colon is no path
  if (path.indexOf(':') !== (isDrive(path) ? 1 : -1) || path.lastIndexOf(':') > 1) return undefined

  return folded(isAbsolute(path) ? path : repoPath(base, path))
}

const unquoted = (word: string): string => word.replace(/^(["'])(.*)\1$/s, '$2')

// A word in quotes or a bare one
const WORD = String.raw`("[^"\n]*"|'[^'\n]*'|[^\s"';&|()]+)`

/** Puts in the variables whose value is known, from the environment or set by the command itself. */
const withVariables = (command: string, ground: ShellGround): string => {
  const vars = new Map(Object.entries(ground.vars).filter(([, value]) => value !== ''))
  const filled = (text: string): string =>
    text.replace(/\$(?:env:)?(?:\{(\w+)\}|(\w+))/g, (whole, braced?: string, bare?: string) => {
      return vars.get(braced ?? bare ?? '') ?? whole
    })

  for (const match of command.matchAll(new RegExp(String.raw`(?:^|[\s;&(])\$?(\w+)\s?=\s?${WORD}`, 'g'))) {
    const value = filled(unquoted(match[2] ?? ''))
    if (match[1] !== undefined && !value.includes('$')) vars.set(match[1], value)
  }

  return filled(command)
}

/**
 * Reads the paths out of a command. This is a reading of the text and not a shell: a path that only
 * comes about while the command runs stays unseen, and a word that is no path does no harm, as
 * only files that really changed get listed.
 */
export const shellPaths = (command: string, ground: ShellGround): ShellPaths => {
  // Inside quotes a Windows path is often written with doubled backslashes
  const text = withVariables(command, ground).replace(/(?<=\w|:)\\\\(?=\w)/g, '\\')

  const folders: string[] = []
  const goes = new RegExp(String.raw`(?:^|[\n;&|(])\s*(?:cd|pushd|Set-Location|git\s+-C)\s+${WORD}`, 'gi')
  for (const match of text.matchAll(goes)) {
    const folder = resolved(unquoted(match[1] ?? ''), folders.at(-1) ?? ground.cwd, ground)
    if (folder !== undefined && !folders.includes(folder)) folders.push(folder)
  }

  const words = [
    ...[...text.matchAll(/"([^"\n]{1,300})"|'([^'\n]{1,300})'/g)].map(match => match[1] ?? match[2] ?? ''),
    ...text.split(/[\s"'`;|&<>(){}[\],=]+/),
  ].filter(word => /[\\/]|\.\w{1,8}$/.test(word))

  const named = new Map<string, string>()
  // Absolute paths first, they count even when the many words of a script fill the list
  const isFixed = (word: string): boolean => isAbsolute(word) || word.startsWith('~')
  for (const word of [...words.filter(isFixed), ...words.filter(one => !isFixed(one))]) {
    for (const base of isFixed(word) ? [ground.cwd] : [ground.cwd, ...folders.slice(0, MAX_GUESSED_FOLDERS)]) {
      const path = resolved(word, base, ground)
      if (path !== undefined && named.size < MAX_NAMED) named.set(pathKey(path), path)
    }
  }

  return { named: [...named.values()], folders: folders.slice(0, MAX_GUESSED_FOLDERS) }
}

/** The file names among paths, for a copy that only names the folder it goes to. */
export const fileNames = (paths: readonly string[]): string[] => [
  ...new Set(paths.map(path => splitPath(path).name).filter(name => /\.\w+$/.test(name))),
]
