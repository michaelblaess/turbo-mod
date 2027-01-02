// The git repos: reading, fetching, pulling and the folders they lie in.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { RepoEntry, ReposState } from '../../types'
import { FETCH_ARGV, GIT_ENV, PULL_ARGV, parseStatus, STATUS_ARGV, sortRepos, syncCandidates } from '../git'
import { joinPath, pickFolderArgv } from '../platform'
import { FIRST_FOLDED, memory, NO_HOST, NO_REPOS, putRepos } from '../state'
import { textsFor } from '../texts'
import { isAccepted, languageNow, NET_TIMEOUT_MS, RUN_TIMEOUT_MS } from './common'

const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)

// Per root folder: repos that are read, and folders that are looked at to find them
const MAX_REPOS = 200

const MAX_FOLDERS = 1000

const PICK_TIMEOUT_MS = 300000

/** The root folders of a state. A state kept from before 0.6.0 has one `root` and no `roots`. */
export const rootsOf = (state: ReposState): string[] => {
  const old = (state as { root?: unknown }).root

  return Array.isArray(state.roots) ? state.roots : typeof old === 'string' && old.length > 0 ? [old] : []
}

/** Reads the state of one repo from `git status`. */
async function readRepo($: EngineInterface, root: string, dir: string, name: string): Promise<RepoEntry> {
  const status = await $.process
    .run(STATUS_ARGV, { cwd: dir, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS })
    .catch(() => undefined)

  return status === undefined || status.exitCode !== 0
    ? { root, dir, name, branch: '?', ahead: 0, behind: 0, changed: 0, untracked: 0, isRead: false }
    : parseStatus(name, status.stdout, root, dir)
}

/**
 * Reads the state of all git repos under the root folders. Contacts no server, unless `isFetching`
 * asks for a `git fetch` in every repo first. Returns how many fetches failed, `undefined` if the
 * run did not take place.
 */
export async function refreshRepos($: EngineInterface, isFetching = false): Promise<number | undefined> {
  if (memory.isDemo) return undefined

  const before = await read($, repos)
  const roots = rootsOf(before)
  // A pull reads its repo itself, a run next to it would bring back the state from before
  if (roots.length === 0 || before.isBusy || (before.pulling ?? '').length > 0) return undefined
  // Reading the local state is plain display, only the fetch talks to a server
  if (isFetching && !(await isAccepted($))) return undefined

  await putRepos($, now => ({ ...now, isBusy: true, isFetching, note: '' }))
  const list: RepoEntry[] = []
  let unreadable = 0
  let unreached = 0
  let isCapped = false
  for (const root of roots) {
    const entries = await $.fs.list(root).catch(() => undefined)
    if (entries === undefined) {
      unreadable += 1
      continue
    }

    const folders = entries.filter(one => one.kind === 'dir')
    if (folders.length > MAX_FOLDERS) isCapped = true
    let found = 0
    for (const entry of folders.slice(0, MAX_FOLDERS)) {
      const dir = joinPath(root, entry.name)
      // .git is a file in a worktree, otherwise a folder
      const marker = await $.fs.stat(joinPath(dir, '.git')).catch(() => undefined)
      if (marker === undefined || marker.kind === 'other') continue

      if (found >= MAX_REPOS) {
        isCapped = true
        break
      }
      found += 1

      // A failed fetch leaves the counters as they were. Without a remote git has nothing to do and succeeds.
      if (isFetching) {
        const fetched = await $.process.run(FETCH_ARGV, { cwd: dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
        if (fetched?.exitCode !== 0) unreached += 1
      }
      list.push(await readRepo($, root, dir, entry.name))
    }
  }

  const checkedAt = await $.clock.now()
  await putRepos($, now => ({
    ...now,
    isBusy: false,
    isFetching: false,
    list: sortRepos(list),
    checkedAt,
    note: unreadable === roots.length ? 'unreadable' : list.length === 0 ? 'empty' : isCapped ? 'capped' : '',
  }))

  return unreached
}

/** Fetches every repo and says in a toast if some servers gave no answer. */
export async function fetchAllRepos($: EngineInterface): Promise<void> {
  const unreached = (await refreshRepos($, true)) ?? 0
  if (unreached > 0) $.ui.toast(textsFor(await languageNow($)).unreached(unreached))
}

/** Fetches one repo and pulls it fast-forward only, then reads its state again. */
export async function pullRepo($: EngineInterface, repo: RepoEntry): Promise<void> {
  if (memory.isDemo) return

  const before = await read($, repos)
  if (before.isBusy || (before.pulling ?? '').length > 0) return
  if (!(await isAccepted($))) return

  await putRepos($, now => ({ ...now, pulling: repo.dir }))
  const t = textsFor(await languageNow($))
  const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.runFailed(`${repo.name}: pull`, 'git'))
  } else if (result.exitCode !== 0) {
    // git says why: diverged branches, local changes in the way, no upstream
    $.ui.toast(`${repo.name}: ${result.stderr.trim().split('\n')[0] ?? 'git pull'}`)
  } else {
    $.ui.toast(t.pulled(repo.name))
  }

  const after = await readRepo($, repo.root, repo.dir, repo.name)
  await putRepos($, now => ({
    ...now,
    pulling: '',
    list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
  }))
}

/**
 * Fetches every repo, then pulls fast-forward only those that are behind and clean, one after the
 * other. A repo with own changes or own commits is skipped, the toast at the end counts all three.
 */
export async function syncAllRepos($: EngineInterface): Promise<void> {
  if (memory.isDemo) return
  if (!(await isAccepted($))) return

  const t = textsFor(await languageNow($))
  const unreached = await refreshRepos($, true)
  // The sample data may have come up during the run, its repos are not real
  if (memory.isDemo) return

  const before = await read($, repos)
  if (unreached === undefined || before.isBusy || (before.pulling ?? '').length > 0) {
    $.ui.toast(t.reposBusy)

    return
  }

  const { pull, skipped } = syncCandidates(before.list)
  memory.isSyncingAll = true
  let pulled = 0
  let failed = 0
  for (const repo of pull) {
    await putRepos($, now => ({ ...now, pulling: repo.dir }))
    const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
    if (result?.exitCode === 0) pulled += 1
    else failed += 1

    const after = await readRepo($, repo.root, repo.dir, repo.name)
    await putRepos($, now => ({
      ...now,
      list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
    }))
  }

  memory.isSyncingAll = false
  await putRepos($, now => ({ ...now, pulling: '' }))
  $.ui.toast(t.synced(pulled, skipped.length, failed, unreached))
}

/** Sets the repo folders for this machine, expands the widget and reads. The sample folder is never kept. */
export async function setReposRoots($: EngineInterface, roots: string[]): Promise<void> {
  if (memory.isDemo) {
    $.ui.toast(textsFor(await languageNow($)).demoOn)

    return
  }

  await update($, repos, now => ({ ...now, roots, list: [], checkedAt: 0, note: '' }))
  await $.store.set('reposRoots', roots)
  await update($, collapsed, now => ({ ...now, repos: false }))
  await refreshRepos($)
}

export async function addReposRoot($: EngineInterface, root: string): Promise<void> {
  const roots = rootsOf(await read($, repos))
  await setReposRoots($, roots.includes(root) ? roots : [...roots, root])
}

/** Shows the folder dialog and takes the choice as the repo folder. */
export async function pickReposRoot($: EngineInterface): Promise<void> {
  const t = textsFor(await languageNow($))
  const argv = pickFolderArgv(await read($, host), t.pickTitle)
  const result = await $.process.run(argv, { timeoutMs: PICK_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.pickFailed(argv[0] ?? ''))

    return
  }

  // Cancelled means: nothing printed
  const root = result.stdout.trim()
  if (root.length > 0) await addReposRoot($, root)
}
