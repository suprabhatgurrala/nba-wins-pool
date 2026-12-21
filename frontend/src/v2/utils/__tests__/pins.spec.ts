import { beforeEach, describe, expect, it } from 'vitest'
import type { TodayGame } from '@/types/leaderboard'
import { isPinned, sortGames, togglePin } from '@/v2/utils/gameCards'
import { autoPinRosters } from '@/v2/utils/prefs'

const game = (id: string, home: string | null, away: string | null, time = '') =>
  ({ game_id: id, status: 1, game_time: time, home_owner: home, away_owner: away }) as TodayGame

describe('pins', () => {
  beforeEach(() => {
    autoPinRosters.value = {}
    for (const g of [game('1', null, null), game('2', null, null)]) {
      for (const pool of ['a', 'b']) if (isPinned(pool, g)) togglePin(pool, g)
    }
  })

  it('belong to one pool', () => {
    const g = game('1', 'Ann', 'Bo')
    togglePin('a', g)
    expect(isPinned('a', g)).toBe(true)
    expect(isPinned('b', g)).toBe(false)
  })

  it("auto-pin a pool's roster, and a card can opt out and back in", () => {
    autoPinRosters.value = { a: 'Ann' }
    const mine = game('1', null, 'Ann')
    expect(isPinned('a', mine)).toBe(true)
    expect(isPinned('b', mine)).toBe(false)
    expect(isPinned('a', game('2', 'Bo', null))).toBe(false)
    togglePin('a', mine)
    expect(isPinned('a', mine)).toBe(false)
    togglePin('a', mine)
    expect(isPinned('a', mine)).toBe(true)
    // Back to following auto-pin: turning it off unpins the card
    autoPinRosters.value = {}
    expect(isPinned('a', mine)).toBe(false)
  })

  it("sort the pool's pinned games first", () => {
    autoPinRosters.value = { a: 'Ann' }
    const games = [game('1', 'Bo', null, '1'), game('2', 'Ann', null, '2')]
    expect(sortGames(games, { pinsOf: 'a' }).map((g) => g.game_id)).toEqual(['2', '1'])
    expect(sortGames(games, { pinsOf: 'b' }).map((g) => g.game_id)).toEqual(['1', '2'])
    expect(sortGames(games).map((g) => g.game_id)).toEqual(['1', '2'])
  })
})
