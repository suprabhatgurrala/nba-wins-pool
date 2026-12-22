import { describe, expect, it } from 'vitest'
import { chartDay, recordsByRoster, winsRacePoints } from '@/v2/utils/winsRace'

const DAY_1 = '2026-10-21'
const DAY_2 = '2026-10-22'
const rows = [
  { date: DAY_2, roster: 'Alice', wins: 5, losses: 1 },
  { date: DAY_1, roster: 'Alice', wins: 2, losses: 1 },
  { date: DAY_1, roster: 'Bob', wins: 3, losses: 0 },
  { date: DAY_2, roster: 'Bob', wins: 3, losses: 4 },
  { date: DAY_1, roster: 'Undrafted', wins: 0, losses: 9 },
]
const names = new Set(['Alice', 'Bob'])
const values = (view: 'even' | 'last' | 'total') =>
  Object.fromEntries(
    [...winsRacePoints(recordsByRoster(rows, names), view)].map(([name, points]) => [
      name,
      points.map(([, v]) => v),
    ]),
  )

describe('recordsByRoster', () => {
  it('keeps only the named rosters, by day', () => {
    const records = recordsByRoster(rows, names)
    expect([...records.keys()]).toEqual(['Alice', 'Bob'])
    expect(records.get('Bob')!.get(chartDay(DAY_2))).toEqual({ wins: 3, losses: 4 })
  })

  it('reads older payloads: `owner` for the roster, and no losses', () => {
    const records = recordsByRoster([{ date: DAY_1, owner: 'Alice', wins: 2 }], names)
    expect(records.get('Alice')!.get(chartDay(DAY_1))).toEqual({ wins: 2, losses: 0 })
  })
})

describe('winsRacePoints', () => {
  it('plots wins minus losses, in day order', () => {
    expect(values('even')).toEqual({ Alice: [1, 4], Bob: [3, -1] })
  })

  it("plots wins ahead of each day's last place", () => {
    expect(values('last')).toEqual({ Alice: [0, 2], Bob: [1, 0] })
  })

  it('plots total wins', () => {
    expect(values('total')).toEqual({ Alice: [2, 5], Bob: [3, 3] })
  })

  it('leaves a gap where a roster has no record', () => {
    const records = recordsByRoster(rows.slice(0, 3), names)
    expect(winsRacePoints(records, 'last').get('Bob')).toEqual([
      [chartDay(DAY_1), 1],
      [chartDay(DAY_2), null],
    ])
  })
})
