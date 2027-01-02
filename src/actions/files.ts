// The files Claude wrote: noticing shell changes and looking at the list again.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { FileEntry } from '../../types'
import type { ChangeEntry } from '../git'
import { CHANGES_ARGV, diffArgv, GIT_ENV, parseChanges, parseDiff, pathKey, repoPath, TOP_HEAD_ARGV } from '../git'
import { joinPath } from '../platform'
import { fileNames, isInside, shellPaths } from '../shell'
import { memory, NO_FILES, putFiles } from '../state'
import { RUN_TIMEOUT_MS, textOf } from './common'

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)

export const MAX_FILES = 200

// Tools that write a file and carry its path in the call
export const WRITERS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']

// A shell changes files without carrying their path in the call, they are found by comparing
export const SHELLS = ['Bash', 'PowerShell']

// More files than this from one call is a pull, a checkout or an install, nothing to list
const MAX_SHELL_FILES = 25

// A repo with more changed files than this is not looked through after every call
const MAX_SHELL_CANDIDATES = 400

// The scratchpad is looked through before and after every shell call, so the look has an end
const MAX_WALK_FOLDERS = 150

const SKIPPED_FOLDERS = ['.git', 'node_modules', '.venv', '__pycache__']

const MAX_COPIED = 100

export const pathOf = (e: unknown): string | undefined => {
  const input = e as { file_path?: unknown; notebook_path?: unknown }
  const path = input.file_path ?? input.notebook_path

  return typeof path === 'string' && path.length > 0 ? path : undefined
}

/** Looks at every listed file again: a deleted one is marked, a changed one gets its new size and time. */
export async function checkFiles($: EngineInterface): Promise<void> {
  const list = await read($, files)
  if (memory.isDemo || list.length === 0) return

  const stats = await Promise.all(list.map(one => $.fs.stat(one.path).catch(() => undefined)))
  const changed = new Map<string, FileEntry>()
  list.forEach((one, index) => {
    const stat = stats[index]
    const wasGone = one.isGone === true
    if (stat === undefined || stat.kind !== 'file') {
      if (!wasGone) changed.set(one.path, { ...one, isGone: true })

      return
    }

    if (wasGone || stat.size !== one.size || stat.mtimeMs !== one.mtimeMs) {
      changed.set(one.path, { ...one, size: stat.size, mtimeMs: stat.mtimeMs, isGone: false })
    }
  })

  if (changed.size > 0) await update($, files, now => now.map(one => changed.get(one.path) ?? one))
}

type RepoPoint = { top: string; head: string }

/** Top folder and commit of the repo a folder lies in, undefined outside a repo. */
async function readTopHead($: EngineInterface, cwd: string): Promise<RepoPoint | undefined> {
  const result = await $.process.run(TOP_HEAD_ARGV, { cwd, timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined || result.exitCode !== 0) return undefined

  const [top = '', head = ''] = result.stdout.split('\n').map(line => line.trim())

  return top.length > 0 && head.length > 0 ? { top, head } : undefined
}

type Stamps = Map<string, Stamp>

type Stamp = { path: string; size: number; mtimeMs: number }

/** Size and time of the files that exist among the paths, and which of the paths are folders. */
async function stampsOf($: EngineInterface, paths: readonly string[]): Promise<{ files: Stamps; folders: string[] }> {
  const found: Stamps = new Map()
  const folders: string[] = []
  const stats = await Promise.all(paths.map(path => $.fs.stat(path).catch(() => undefined)))
  paths.forEach((path, index) => {
    const stat = stats[index]
    if (stat?.kind === 'dir') folders.push(path)
    if (stat?.kind === 'file') found.set(pathKey(path), { path, size: stat.size, mtimeMs: stat.mtimeMs })
  })

  return { files: found, folders }
}

/** The files in a folder and below it. `isWhole` is false if there was more than one look may take. */
async function walk($: EngineInterface, root: string): Promise<{ files: Stamps; isWhole: boolean }> {
  const found: Stamps = new Map()
  let level = [root]
  let seen = 0
  while (level.length > 0) {
    if (seen + level.length > MAX_WALK_FOLDERS) return { files: found, isWhole: false }

    seen += level.length
    const lists = await Promise.all(level.map(async dir => ({ dir, list: await $.fs.list(dir).catch(() => []) })))
    level = []
    for (const { dir, list } of lists) {
      for (const one of list) {
        const path = joinPath(dir, one.name)
        if (one.kind === 'dir' && !SKIPPED_FOLDERS.includes(one.name)) level.push(path)
        if (one.kind === 'file') found.set(pathKey(path), { path, size: one.size, mtimeMs: one.mtimeMs })
      }
    }
  }

  return { files: found, isWhole: true }
}

type ShellPoint = {
  startedAt: number
  repos: RepoPoint[]
  /** Paths the command names outside those repos, and what lay there before the call. */
  named: string[]
  namedFiles: Stamps
  scratchpad: string
  scratchFiles: Stamps
  isScratchWhole: boolean
}

/**
 * What a shell call can change, looked at before it runs: the repo of the session and those the
 * command goes to, the files it names outside of them, and the scratchpad of the session.
 */
export async function readShellPoint($: EngineInterface, e: unknown): Promise<ShellPoint> {
  const { command } = e as { command?: unknown }
  const cwd = textOf(await $.session.cwd().catch(() => undefined))
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  const temp =
    textOf(await $.env.get('TEMP').catch(() => undefined)) || textOf(await $.env.get('TMPDIR').catch(() => undefined))
  const vars = { HOME: home, USERPROFILE: home, TEMP: temp, TMP: temp, TMPDIR: temp }
  const paths = shellPaths(textOf(command), { cwd, home, temp, vars })
  const scratchpad = textOf((await $.session.info().catch(() => undefined))?.scratchpadDir)

  const [points, scratch] = await Promise.all([
    Promise.all([cwd, ...paths.folders].filter(dir => dir !== '').map(dir => readTopHead($, dir))),
    scratchpad === '' ? { files: new Map(), isWhole: true } : walk($, scratchpad),
  ])
  const repos = new Map<string, RepoPoint>()
  for (const point of points) if (point !== undefined) repos.set(pathKey(point.top), point)

  // Inside a repo git answers, and it knows what is ignored
  const isOutside = (path: string): boolean =>
    ![...repos.values()].some(repo => isInside(path, repo.top)) && !/[\\/]\.git([\\/]|$)/.test(path)
  const named = paths.named.filter(isOutside)
  const direct = await stampsOf($, named)
  // A copy often names only the folder it goes to, the file name stands with the source
  const names = fileNames(paths.named)
  const copied = direct.folders.flatMap(dir => names.map(name => joinPath(dir, name))).slice(0, MAX_COPIED)
  const below = await stampsOf($, copied)

  return {
    startedAt: await $.clock.now(),
    repos: [...repos.values()],
    named: [...named, ...copied],
    namedFiles: new Map([...direct.files, ...below.files]),
    scratchpad,
    scratchFiles: scratch.files,
    isScratchWhole: scratch.isWhole,
  }
}

type Written = Stamp & { isNew: boolean }

type ShellFind = { written: Written[]; gone: string[] }

const NOTHING: ShellFind = { written: [], gone: [] }

/**
 * The files of a repo a shell call changed: what differs from the last commit, and what a new
 * commit brought along. Only files written since the call started count.
 */
async function changedInRepo($: EngineInterface, before: RepoPoint, startedAt: number): Promise<ShellFind> {
  const options = { cwd: before.top, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS }
  const status = await $.process.run(CHANGES_ARGV, options).catch(() => undefined)
  if (status === undefined || status.exitCode !== 0) return NOTHING

  const now = parseChanges(status.stdout)
  // A chain that commits leaves a clean tree, its files are only in the new commit
  const isMoved = now.head.length > 0 && now.head !== before.head
  const diff = isMoved
    ? await $.process.run(diffArgv(before.head, now.head), options).catch(() => undefined)
    : undefined
  const committed = diff === undefined || diff.exitCode !== 0 ? [] : parseDiff(diff.stdout)

  // A deletion counts only from a commit: the status also lists what was deleted long before this call
  const candidates = new Map<string, ChangeEntry>()
  for (const one of committed) candidates.set(one.path, one)
  for (const one of now.list.filter(each => !each.isGone)) candidates.set(one.path, one)
  if (candidates.size === 0 || candidates.size > MAX_SHELL_CANDIDATES) return NOTHING

  // A file system with a coarse clock rounds the time down to the second
  const since = Math.floor(startedAt / 1000) * 1000
  const all = [...candidates.values()].map(one => ({ ...one, path: repoPath(before.top, one.path) }))
  const { files: there } = await stampsOf(
    $,
    all.map(one => one.path),
  )

  return {
    written: all.flatMap(one => {
      const stamp = there.get(pathKey(one.path))

      return stamp !== undefined && stamp.mtimeMs >= since ? [{ ...stamp, isNew: one.isNew }] : []
    }),
    gone: all.filter(one => one.isGone && !there.has(pathKey(one.path))).map(one => one.path),
  }
}

/** The files that are new or different after a call. If the look before was cut short, the time decides. */
const changedSince = (before: Stamps, after: Stamps, startedAt: number, isWhole = true): Written[] =>
  [...after].flatMap(([key, now]): Written[] => {
    const old = before.get(key)
    if (old === undefined) return isWhole || now.mtimeMs >= startedAt ? [{ ...now, isNew: true }] : []

    return old.size !== now.size || old.mtimeMs !== now.mtimeMs ? [{ ...now, isNew: false }] : []
  })

/**
 * Puts the files into the list that a shell command changed. A shell call names no file as the
 * write tools do, so the places it can have written to are compared with what they held before.
 */
export async function noteShellChanges($: EngineInterface, before: ShellPoint): Promise<void> {
  const [inRepos, named, scratch] = await Promise.all([
    Promise.all(before.repos.map(repo => changedInRepo($, repo, before.startedAt))),
    stampsOf($, before.named),
    before.scratchpad === '' ? { files: new Map(), isWhole: true } : walk($, before.scratchpad),
  ])
  const finds: ShellFind[] = [
    ...inRepos,
    {
      written: changedSince(
        before.scratchFiles,
        scratch.files,
        before.startedAt,
        before.isScratchWhole && scratch.isWhole,
      ),
      gone: [],
    },
  ].filter(one => one.written.length + one.gone.length <= MAX_SHELL_FILES)
  // What the command names itself counts even where it wrote many files besides
  finds.push({ written: changedSince(before.namedFiles, named.files, before.startedAt), gone: [] })

  // One place can lie inside another, a file still counts once
  const written = new Map(finds.flatMap(one => one.written).map(one => [pathKey(one.path), one]))
  const gone = finds.flatMap(one => one.gone)
  if (written.size + gone.length === 0) return

  await putFiles($, list => {
    let next = list
    const nextNo = (): number => next.reduce((highest, each) => Math.max(highest, each.no), 0) + 1

    for (const [key, one] of written) {
      const known = next.find(each => pathKey(each.path) === key)
      const entry: FileEntry = {
        path: known?.path ?? one.path,
        size: one.size,
        mtimeMs: one.mtimeMs,
        isNew: known?.isNew ?? one.isNew,
        writes: (known?.writes ?? 0) + 1,
        no: known?.no ?? nextNo(),
      }
      next = [entry, ...next.filter(each => pathKey(each.path) !== key)]
    }

    for (const path of gone) {
      const key = pathKey(path)
      next = next.some(each => pathKey(each.path) === key)
        ? next.map(each => (pathKey(each.path) === key ? { ...each, isGone: true } : each))
        : [{ path, size: 0, mtimeMs: before.startedAt, isNew: false, writes: 1, no: nextNo(), isGone: true }, ...next]
    }

    return next.slice(0, MAX_FILES)
  })
  // What the shell wrote is on top, so the list goes back to the first page
  if (written.size > 0) await update($, filePage, () => 0)
}
