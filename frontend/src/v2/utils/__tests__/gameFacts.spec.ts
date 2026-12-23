import { describe, expect, it } from 'vitest'
import type { RosterRow, TodayGame } from '@/types/leaderboard'
import { gameFacts } from '@/v2/utils/gameFacts'

const game = (id: string, away: [string, string], home: [string, string]) =>
  ({
    game_id: id,
    status: 2,
    away_team_tricode: away[0],
    away_owner: away[1],
    home_team_tricode: home[0],
    home_owner: home[1],
  }) as TodayGame

const roster = [
  { rank: 1, name: 'Sup', wins: 11 },
  { rank: 2, name: 'Josiah', wins: 10 },
  { rank: 3, name: 'Sharan', wins: 2 },
] as RosterRow[]

// A win in either one ties Josiah with Sup, so only the first in the order says so
const tor = game('tor', ['TOR', 'Josiah'], ['WAS', 'Sharan'])
const bos = game('bos', ['BOS', 'Josiah'], ['MIA', 'Sharan'])
const facts = (games: TodayGame[], skip?: (g: TodayGame) => boolean) =>
  Object.fromEntries(gameFacts(games, roster, [], { fallbacks: false, skip }))

describe('gameFacts', () => {
  it('tells a position change on the first game only', () => {
    expect(facts([tor, bos])).toEqual({ tor: 'TOR win: Josiah ties Sup' })
    expect(facts([bos, tor])).toEqual({ bos: 'BOS win: Josiah ties Sup' })
  })

  it("doesn't let a skipped game use up the line", () => {
    expect(facts([bos, tor], (g) => g === bos)).toEqual({ tor: 'TOR win: Josiah ties Sup' })
  })

  it('still counts a skipped game towards what can happen today', () => {
    const sup = game('sup', ['LAL', 'Sup'], ['NYK', 'Sharan'])
    expect(facts([sup, tor], (g) => g === sup)).toEqual({})
  })
})
