// Widget: the state of the git repos.

import type { EngineInterface } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { isSecondPress, run } from '../actions/common'
import {
  fetchAllRepos,
  pickReposRoot,
  pullRepo,
  refreshRepos,
  rootsOf,
  setReposRoots,
  syncAllRepos,
} from '../actions/repos'
import { formatClock, shortenDir, ticketHref, ticketOf } from '../format'
import { repoCounts } from '../git'
import { terminalActions } from '../platform'
import { memory, NO_REPOS } from '../state'
import type { View } from './view'

const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const repoPage = atom({ plugin: 'turbo-mod', key: 'repoPage' } as const, 0)

export function reposWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Link,
    repoState,
    hostInfo,
    look,
    armedKey,
    t,
    ticketPattern,
    columns,
    ink,
    isFolded,
    dirty,
    note,
    repoRoom,
    repoPageCount,
    shownRepoPage,
    roots,
    pulling,
    dots,
    working,
    shownRepos,
    press,
    head,
    rule,
  } = view

  // A ticket key in the branch name becomes a link once a ticket address is set
  const branchText = (branch: string) => {
    const ticket = ticketPattern.length > 0 ? ticketOf(branch) : undefined
    if (ticket === undefined) {
      return (
        <Text dimColor wrap="truncate-end" {...ink}>
          {branch}
        </Text>
      )
    }

    const at = branch.indexOf(ticket)

    return (
      <Text dimColor wrap="truncate-end" {...ink}>
        {branch.slice(0, at)}
        <Link href={ticketHref(ticketPattern, ticket)}>{ticket}</Link>
        {branch.slice(at + ticket.length)}
      </Text>
    )
  }

  return [
    rule,
    head('repos', t.repos, repoState.list.length > 0 ? t.reposCount(dirty.length, repoState.list.length) : ''),
    !isFolded('repos') && roots.length === 0 && (
      <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.noFolder}
        </Text>
        {press('repos:pick', t.pickFolder, () => pickReposRoot($))}
      </Box>
    ),
    !isFolded('repos') && note.length > 0 && (
      <Text color={look.warn} wrap="wrap">
        {'  '}
        {note}
      </Text>
    ),
    !isFolded('repos') &&
      roots.map(root => {
        const here = shownRepos.filter(repo => (repo.root ?? root) === root)
        if (here.length === 0) return null

        return (
          <Box flexDirection="column">
            {roots.length > 1 && (
              <Text dimColor wrap="truncate-start" {...ink}>
                {'  '}
                {shortenDir(root, columns - 2)}
              </Text>
            )}
            {here.map(repo => (
              <Box flexDirection="row" gap={1}>
                <Box flexShrink={0}>
                  <Text {...ink}>
                    <Text color={!repo.isRead || repo.behind > 0 ? look.bad : look.warn}>{'  ● '}</Text>
                    <Text bold>{repo.name}</Text>
                    <Text color={look.warn}>{` ${repo.isRead ? repoCounts(repo) : t.unreadable}`}</Text>
                  </Text>
                </Box>
                {/* The button stands before the branch: a long branch name is cut, the button never is */}
                {repo.isRead && (repo.dir ?? '').length > 0 && (
                  <Box flexShrink={0}>
                    {press(`pull:${repo.dir}`, pulling === repo.dir ? dots : t.pull, () => pullRepo($, repo))}
                  </Box>
                )}
                {hostInfo.terminal !== 'none' && (repo.dir ?? '').length > 0 && (
                  <Box flexShrink={0}>
                    {press(`shell:${repo.dir}`, '>_', async () => {
                      const split = terminalActions(hostInfo, repo.dir).find(one => one.key === 'split-right')
                      if (split !== undefined) await run($, split.argv, repo.name)
                    })}
                  </Box>
                )}
                <Box flexShrink={1}>{branchText(repo.branch)}</Box>
              </Box>
            ))}
          </Box>
        )
      }),
    !isFolded('repos') && repoPageCount > 1 && (
      <Box flexDirection="row" columnGap={1} marginLeft={2}>
        {press('repos:prev', '◂', () => update($, repoPage, () => (shownRepoPage + repoPageCount - 1) % repoPageCount))}
        <Text dimColor {...ink}>
          {t.range(shownRepoPage * repoRoom + 1, shownRepoPage * repoRoom + shownRepos.length, dirty.length)}
        </Text>
        {press('repos:next', '▸', () => update($, repoPage, () => (shownRepoPage + 1) % repoPageCount))}
      </Box>
    ),
    !isFolded('repos') && repoState.list.length > 0 && dirty.length === 0 && (
      <Text color={look.ok}>
        {'  '}
        {t.allClean}
      </Text>
    ),
    !isFolded('repos') && roots.length > 0 && (
      <Box flexDirection="column" marginLeft={2}>
        {roots.map(root => (
          <Box flexDirection="row" gap={1}>
            {press(
              `repos:remove:${root}`,
              '×',
              async () =>
                setReposRoots(
                  $,
                  rootsOf(await read($, repos)).filter(one => one !== root),
                ),
              true,
            )}
            <Text dimColor wrap="truncate-start" {...ink}>
              {shortenDir(root, columns - 6)}
            </Text>
          </Box>
        ))}
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {press(
            'repos:refresh',
            repoState.isBusy && !repoState.isFetching ? working(t.reading) : t.reread,
            () => refreshRepos($),
            true,
          )}
          {press('repos:fetch', repoState.isFetching ? working(t.fetching) : t.fetchAll, () => fetchAllRepos($), true)}
          {/* Pulling changes the working trees of many repos at once, so it needs a second press */}
          {press(
            'repos:sync',
            memory.isSyncingAll ? working(t.syncing) : armedKey === 'repos:sync' ? t.confirmRun : t.syncAll,
            async () => {
              if (await isSecondPress($, 'repos:sync')) await syncAllRepos($)
            },
            true,
          )}
          {press('repos:pick', t.addFolder, () => pickReposRoot($), true)}
          <Text dimColor {...ink}>
            {repoState.checkedAt > 0 ? formatClock(repoState.checkedAt) : ''}
          </Text>
        </Box>
      </Box>
    ),
  ]
}
