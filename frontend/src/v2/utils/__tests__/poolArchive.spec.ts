import { describe, expect, test } from 'vitest'
import type { ParticipantHistory, PoolHistory } from '@/types/poolHistory'
import {
  archiveSeasons,
  careers,
  champions,
  isFirstSeason,
  ordinal,
  poolColors,
  records,
  topTeams,
} from '@/v2/utils/poolArchive'

const team = (
  abbreviation: string,
  wins: number,
  price: number | null,
  projected: number | null,
) => ({
  name: abbreviation,
  abbreviation,
  logo_url: '',
  wins,
  losses: 82 - wins,
  auction_price: price,
  projected_wins: projected,
})

const history: PoolHistory = {
  seasons: [
    {
      season: '2024-25',
      champions: [{ name: 'A', wins: 120, losses: 100 }],
      runner_up: { name: 'B', wins: 118, losses: 102 },
      auction_status: 'completed',
      in_progress: false,
      standings: [],
    },
    {
      season: '2025-26',
      champions: [{ name: 'B', wins: 30, losses: 20 }],
      runner_up: { name: 'A', wins: 25, losses: 25 },
      auction_status: 'completed',
      in_progress: true,
      standings: [],
    },
  ],
  participants: [
    {
      name: 'A',
      seasons_played: 2,
      championships: 1,
      average_wins: 120,
      average_finish: 1,
      average_projected_wins: 110,
    },
    {
      name: 'B',
      seasons_played: 2,
      championships: 0,
      average_wins: 118,
      average_finish: 2,
      average_projected_wins: null,
    },
  ],
  wins_normalized: false,
  baseline_team_count: null,
}

const rosters: ParticipantHistory[] = [
  {
    name: 'A',
    blurb: null,
    seasons: [
      {
        season: '2024-25',
        wins: 120,
        losses: 100,
        rank: 1,
        rank_tied: false,
        in_progress: false,
        teams: [team('MEM', 60, 1, 40), team('OKC', 60, 100, 70)],
      },
      {
        season: '2025-26',
        wins: 25,
        losses: 25,
        rank: 2,
        rank_tied: false,
        in_progress: true,
        teams: [team('MEM', 25, 1, 50)],
      },
    ],
  },
  {
    name: 'B',
    blurb: null,
    seasons: [
      {
        season: '2024-25',
        wins: 118,
        losses: 102,
        rank: 2,
        rank_tied: false,
        in_progress: false,
        teams: [team('DAL', 58, 3, 50), team('BOS', 60, 50, 55)],
      },
      {
        season: '2025-26',
        wins: 30,
        losses: 20,
        rank: 1,
        rank_tied: false,
        in_progress: true,
        teams: [team('DAL', 30, 3, 45)],
      },
    ],
  },
]

describe('archive', () => {
  const seasons = archiveSeasons(history, rosters)

  test('seasons newest first with ranked standings and team counts', () => {
    expect(seasons.map((s) => s.season)).toEqual(['2025-26', '2024-25'])
    expect(seasons[1]!.standings.map((p) => p.name)).toEqual(['A', 'B'])
    expect(seasons[1]!.teamsEach).toBe(2)
  })

  test('a first season is one with no finished season', () => {
    expect(isFirstSeason(seasons)).toBe(false)
    expect(isFirstSeason(seasons.filter((s) => s.inProgress))).toBe(true)
    expect(isFirstSeason([])).toBe(true)
  })

  test('champions skip the season in progress', () => {
    expect(champions(history)).toEqual([{ name: 'A', season: '2024-25' }])
  })

  test('careers carry titles and the projection gap', () => {
    const [a, b] = careers(history)
    expect(a!.titles).toEqual(['2024-25'])
    expect(a!.versusProjection).toBe(10)
    expect(b!.versusProjection).toBeNull()
  })

  test('records come from finished seasons only', () => {
    const tiles = Object.fromEntries(records(seasons, rosters).map((t) => [t.key, t]))
    expect(tiles.closest!).toMatchObject({ value: '2', unit: 'wins', who: 'A over B' })
    // One finished season: the biggest margin is the closest, so it's left out
    expect(tiles.runaway).toBeUndefined()
    expect(tiles.steal!).toMatchObject({
      team: 'MEM',
      value: '60',
      unit: 'W of 40 proj',
      who: 'A · $1',
    })
    // OKC cost $100 and won 60 against 70 projected: a seventh of its price wasted
    expect(tiles.bust!).toMatchObject({
      team: 'OKC',
      value: '60',
      unit: 'W of 70 proj',
      who: 'A · $100',
    })
    expect(Object.keys(tiles)).toEqual(['closest', 'steal', 'bust'])
  })

  test('top teams add wins across seasons', () => {
    expect(topTeams(rosters[0], 1)).toEqual([
      { abbreviation: 'MEM', name: 'MEM', logo: '', wins: 85, seasons: 2 },
    ])
  })
})

test('ordinals', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map((n) => ordinal(n))).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
  ])
  expect(ordinal(2, true)).toBe('T-2nd')
  expect(ordinal(null)).toBe('—')
})

test('pool colors keep the current rosters on the chart colors', () => {
  const c = poolColors(['B', 'A'], ['A', 'B', 'Old'])
  const charts = poolColors(['A', 'B'], [])
  expect(c.get('A')).toBe(charts.get('A'))
  expect(c.get('Old')).not.toBe(c.get('A'))
  expect(c.get('Old')).not.toBe(c.get('B'))
})
