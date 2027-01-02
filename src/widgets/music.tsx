// Widget: what retro-amp plays.

import type { EngineInterface } from 'claude-code'
import type { MusicState } from '../../types'
import { sendMusic } from '../actions/music'
import { barCells } from '../format'
import { formatPlayTime, positionAt, trackName } from '../retroamp'
import type { View } from './view'

export function musicWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    look,
    t,
    musicState,
    columns,
    ink,
    playing,
    isMusicFolded,
    isMusicLive,
    hasTrack,
    press,
    head,
    rule,
  } = view

  // The elapsed time as a bar with the figures behind it, like the display of a sports watch
  const musicClock = (now: NonNullable<MusicState['now']>) => {
    const position = positionAt(now, musicState.checkedAt)
    const suffix =
      now.durationSeconds > 0
        ? ` ${formatPlayTime(position)} / ${formatPlayTime(now.durationSeconds)}`
        : ` ${formatPlayTime(position)}`
    const width = Math.max(4, columns - 3 - suffix.length)
    const filled = now.durationSeconds > 0 ? barCells((position / now.durationSeconds) * 100, width) : 0

    return (
      <Text wrap="truncate-end" {...ink}>
        <Text color={look.accent}>{'█'.repeat(filled)}</Text>
        <Text dimColor>{'█'.repeat(width - filled)}</Text>
        {suffix}
      </Text>
    )
  }

  return [
    playing !== undefined && rule,
    playing !== undefined && head('music', t.music, isMusicLive ? (t.musicStates[playing.state] ?? '') : t.musicLast),
    playing !== undefined && !isMusicFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {isMusicLive && hasTrack ? (
          <Text bold wrap="truncate-end" {...ink}>
            {trackName(playing)}
          </Text>
        ) : (
          <Text dimColor wrap="truncate-end" {...ink}>
            {hasTrack ? trackName(playing) : t.musicNoTrack}
          </Text>
        )}
        {isMusicLive && hasTrack && musicClock(playing)}
        {isMusicLive && (
          <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            {playing.commands.includes('previous') && press('music:previous', '[◂◂]', () => sendMusic($, 'previous'))}
            {playing.commands.includes('play_pause') &&
              press('music:play_pause', playing.state === 'playing' ? '[❚❚]' : '[▶]', () => sendMusic($, 'play_pause'))}
            {playing.commands.includes('next') && press('music:next', '[▸▸]', () => sendMusic($, 'next'))}
            {playing.commands.includes('stop') &&
              playing.state !== 'stopped' &&
              press('music:stop', '[■]', () => sendMusic($, 'stop'), true)}
          </Box>
        )}
      </Box>
    ),
  ]
}
