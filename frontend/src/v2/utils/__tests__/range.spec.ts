import { describe, expect, it } from 'vitest'
import type { WinProbabilityHistory } from '@/types/winProbabilityHistory'
import { deltaClass, formatDelta, teamSimDelta, winProbabilityDeltas } from '@/v2/utils/range'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const NOW = Date.UTC(2026, 11, 20)

const history: WinProbabilityHistory = {
  rosters: [
    { id: 'a', name: 'Alice' },
    { id: 'b', name: 'Bob' },
  ],
  timestamps: [NOW - 10 * DAY, NOW - DAY - HOUR, NOW - HOUR, NOW],
  series: { a: [20, 30, 35, 40], b: [80, 70, null, 60] },
  expected_wins: { a: [100, 104, 105, 106.5], b: [110, 108, 107, 106] },
  milestones: [],
}

describe('teamSimDelta', () => {
  const team = { expected_wins: 50, expected_wins_1d_ago: 49.5, expected_wins_7d_ago: 52 }

  it('compares the Sim with the start of the range', () => {
    expect(teamSimDelta(team, '1d')).toBe(0.5)
    expect(teamSimDelta(team, '7d')).toBe(-2)
  })

  it('is null without a Sim now or at the start', () => {
    expect(teamSimDelta(team, '30d')).toBeNull()
    expect(teamSimDelta({ expected_wins_1d_ago: 49.5 }, '1d')).toBeNull()
  })
})

describe('winProbabilityDeltas', () => {
  it('diffs Win % from the last run at or before the start of the range', () => {
    expect(winProbabilityDeltas(history, '1d')).toEqual(
      new Map([
        ['Alice', 10],
        ['Bob', -10],
      ]),
    )
    expect(winProbabilityDeltas(history, 'all').get('Alice')).toBe(20)
  })

  it('diffs expected wins (Sim) the same way', () => {
    const sim = winProbabilityDeltas(history, '1d', 'expected_wins')
    expect(sim.get('Alice')).toBeCloseTo(2.5)
    expect(sim.get('Bob')).toBeCloseTo(-2)
  })

  it('gives no Sim changes when the history has no expected wins', () => {
    const older: WinProbabilityHistory = { ...history, expected_wins: undefined }
    expect(winProbabilityDeltas(older, '7d', 'expected_wins').size).toBe(0)
  })
})

describe('formatDelta', () => {
  it('shows a grey dash for no change, after rounding', () => {
    expect(formatDelta(0.04, 1)).toBe('—')
    expect(deltaClass(0.04, 1)).toBe('text-surface-500')
    expect(formatDelta(-1.26, 1)).toBe('↓1.3')
    expect(deltaClass(2)).toBe('text-green-400')
  })
})
