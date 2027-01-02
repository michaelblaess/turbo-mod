// Widget: new tickets.

import type { EngineInterface } from 'claude-code'
import { refreshFeed } from '../actions/feed'
import { formatClock, formatDay } from '../format'
import type { View } from './view'

export function feedWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Link,
    look,
    language,
    t,
    feedState,
    ink,
    working,
    isFeedOn,
    isFeedFolded,
    shownTickets,
    feedNote,
    press,
    head,
    rule,
  } = view

  return [
    isFeedOn && rule,
    isFeedOn &&
      head(
        'feed',
        t.feed,
        feedState.checkedAt > 0 && feedNote.length === 0
          ? t.feedCount(feedState.list.length, formatDay(feedState.since, language))
          : '',
      ),
    isFeedOn && !isFeedFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {feedNote.length > 0 && (
          <Text color={look.warn} wrap="wrap">
            {feedNote}
          </Text>
        )}
        {feedNote.length === 0 && feedState.checkedAt > 0 && feedState.list.length === 0 && (
          <Text color={look.ok}>{t.feedEmpty}</Text>
        )}
        {shownTickets.map(ticket => (
          <Text wrap="truncate-end" {...ink}>
            {ticket.url.length > 0 ? <Link href={ticket.url}>{ticket.key}</Link> : <Text bold>{ticket.key}</Text>}
            <Text dimColor>{` ${ticket.summary}`}</Text>
          </Text>
        ))}
        {feedState.list.length > shownTickets.length && (
          <Text dimColor {...ink}>
            {t.more(feedState.list.length - shownTickets.length)}
          </Text>
        )}
        <Box flexDirection="row" gap={2}>
          {press('feed:refresh', feedState.isBusy ? working(t.reading) : t.reread, () => refreshFeed($), true)}
          <Text dimColor {...ink}>
            {feedState.checkedAt > 0 ? formatClock(feedState.checkedAt) : ''}
          </Text>
        </Box>
      </Box>
    ),
  ]
}
