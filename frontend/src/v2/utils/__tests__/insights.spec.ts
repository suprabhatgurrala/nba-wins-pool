import { describe, expect, test } from 'vitest'
import type { RosterRow, TeamRow } from '@/types/leaderboard'
import {
  leadChanges,
  headlines,
  hotAndCold,
  movers,
  projectionMoves,
  rosterColors,
  seasonHeadlines,
} from '@/v2/utils/insights'

const R = (name: string, extra: Partial<RosterRow> = {}): RosterRow =>
  ({
    rank: 1,
    name,
    wins: 10,
    losses: 10,
    wins_today: 0,
    losses_today: 0,
    wins_yesterday: 0,
    losses_yesterday: 0,
    wins_last7: 2,
    losses_last7: 2,
    wins_last30: 5,
    losses_last30: 5,
    auction_price: 100,
    win_probability: 0.2,
    ...extra,
  }) as RosterRow

const T = (abbreviation: string, owner: string, extra: Partial<TeamRow> = {}): TeamRow =>
  ({
    name: owner,
    team: abbreviation,
    abbreviation,
    logo_url: '',
    wins: 10,
    losses: 10,
    today_result: '',
    yesterday_result: '',
    wins_today: 0,
    losses_today: 0,
    wins_last7: 2,
    losses_last7: 2,
    wins_last30: 5,
    losses_last30: 5,
    auction_price: 10,
    ...extra,
  }) as TeamRow

const undrafted = R('Undrafted', { rank: null as unknown as number })

test('roster colors are alphabetical and stable', () => {
  const a = rosterColors(['Zed', 'Amy'])
  const b = rosterColors(['Amy', 'Zed', 'Amy'])
  expect([...a.keys()]).toEqual(['Amy', 'Zed'])
  expect(a.get('Zed')).toBe(b.get('Zed'))
})

test('movers split up and down, biggest first, ignoring tiny moves and Undrafted', () => {
  const roster = [R('A'), R('B'), R('C'), R('D'), undrafted]
  const deltas = new Map([
    ['A', 1.2],
    ['B', 4],
    ['C', -3],
    ['D', 0.01],
    ['Undrafted', 9],
  ])
  const { up, down } = movers(roster, deltas)
  expect(up.map((m) => m.name)).toEqual(['B', 'A'])
  expect(down.map((m) => m.name)).toEqual(['C'])
})

describe('hot and cold', () => {
  const roster = [R('A'), R('B'), undrafted]
  const teams = [
    T('LAL', 'A', { wins_last7: 4, losses_last7: 0 }),
    T('BOS', 'A', { wins_last7: 3, losses_last7: 0 }),
    T('GSW', 'B', { wins_last7: 0, losses_last7: 3 }),
    T('OKC', 'B', { wins_last7: 1, losses_last7: 1 }),
    T('SAC', 'Undrafted', { wins_last7: 5, losses_last7: 0 }),
    T('MIA', 'B', { wins_last7: 2, losses_last7: 0 }),
  ]
  const { hot, cold } = hotAndCold(teams, roster)
  test('only drafted teams with enough games, more wins first on a tie', () => {
    expect(hot.map((r) => r.team.abbreviation)).toEqual(['LAL', 'BOS'])
  })
  test('even records are neither', () => {
    expect(cold.map((r) => r.team.abbreviation)).toEqual(['GSW'])
  })
  test('30 days reads L30 and needs more games', () => {
    const month = hotAndCold(
      [
        T('LAL', 'A', { wins_last30: 9, losses_last30: 1 }),
        T('BOS', 'A', { wins_last30: 5, losses_last30: 0 }),
      ],
      roster,
      { days: 30 },
    )
    expect(month.hot.map((r) => [r.team.abbreviation, r.wins])).toEqual([['LAL', 9]])
  })
})

test('projection moves compare sim with the preseason projection', () => {
  const roster = [R('A')]
  const { up, down } = projectionMoves(
    [
      T('MEM', 'A', { expected_wins: 47, preseason_projected_wins: 32 }),
      T('OKC', 'A', { expected_wins: 47, preseason_projected_wins: 70 }),
      T('NOP', 'A', {}),
    ],
    roster,
  )
  expect(up.map((r) => [r.team.abbreviation, r.delta])).toEqual([['MEM', 15]])
  expect(down.map((r) => [r.team.abbreviation, r.delta])).toEqual([['OKC', -23]])
})

test('projection moves over a window compare the record with the preseason pace', () => {
  // 41 projected wins is a .500 pace: 4-0 is two wins above it, 1-3 one below
  const { up, down } = projectionMoves(
    [
      T('MEM', 'A', { preseason_projected_wins: 41, wins_last7: 4, losses_last7: 0 }),
      T('OKC', 'A', { preseason_projected_wins: 41, wins_last7: 1, losses_last7: 3 }),
    ],
    [R('A')],
    { window: 7 },
  )
  expect(up.map((r) => [r.team.abbreviation, r.delta, r.wins])).toEqual([['MEM', 2, 4]])
  expect(down.map((r) => [r.team.abbreviation, r.delta])).toEqual([['OKC', -1]])
})

test('headlines skip what has no data', () => {
  const roster = [R('A', { win_probability: 0.45, wins_last7: 0, losses_last7: 0 })]
  expect(headlines(roster, [], new Map())).toEqual([])
  // A Win % rise over the week is the one headline with data here
  const chips = headlines(roster, [], new Map([['A', 2]]))
  expect(chips.map((c) => c.key)).toEqual(['riser'])
  expect(chips[0]).toMatchObject({ value: '2.0', who: 'A' })
})

describe('season headlines', () => {
  // A leads, B passes A on the 3rd, A ties on the 4th (B keeps it) and retakes it on the 5th
  const race = (
    [
      ['01', 1, 0],
      ['02', 2, 1],
      ['03', 2, 3],
      ['04', 3, 3],
      ['05', 5, 3],
    ] as const
  ).flatMap(([d, a, b]) => [
    { date: `2025-01-${d}`, roster: 'A', wins: a },
    { date: `2025-01-${d}`, roster: 'B', wins: b },
  ])

  test('lead changes count outright passes; ties keep the lead', () => {
    expect(leadChanges(race)).toEqual({ changes: 2, leader: 'A', since: '2025-01-05' })
    expect(leadChanges([{ date: '2025-01-01', roster: 'A', wins: 0 }])).toBeNull()
  })

  test('margin, best value, biggest bust and lead changes, each from its data', () => {
    const roster = [R('A', { rank: 1, wins: 50 }), R('B', { rank: 2, wins: 42 }), undrafted]
    const teams = [
      T('OKC', 'A', { wins: 60, auction_price: 60 }),
      // At $20 a team usually wins 40 here; DET won 50, BOS 30
      T('DET', 'B', { wins: 50, auction_price: 20 }),
      T('BOS', 'B', { wins: 30, auction_price: 20 }),
      T('UTA', 'Undrafted', { wins: 30, auction_price: null }),
    ]
    const cards = seasonHeadlines(roster, teams, race)
    expect(cards.map((c) => [c.key, c.value, c.unit, c.team])).toEqual([
      ['margin', '8', 'W', undefined],
      ['value', '50', 'W for $20', 'DET'],
      ['bust', '30', 'W for $20', 'BOS'],
      ['lead', '2', undefined, undefined],
    ])
    expect(cards[0].who).toBe('A over B')
    expect(cards[3].who).toBe('A since Jan 5')
  })

  test('cards without data are left out', () => {
    expect(seasonHeadlines([R('A', { wins: 5 })], [], [])).toEqual([])
  })
})
