import type { TeamRow } from '@/types/leaderboard'
import type { WinProbabilityHistory } from '@/types/winProbabilityHistory'

/** The window the leaderboard's diffs and the charts look back over. */
export type Range = '1d' | '7d' | '30d' | 'all'

export const RANGES: { value: Range; label: string }[] = [
  { value: '1d', label: '1D' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: 'all', label: 'All' },
]

export const DEFAULT_RANGE: Range = '1d'

/** The charts keep their own range: a single day of hourly runs reads poorly, so there is no 1D. */
export const CHART_RANGES = RANGES.filter((r) => r.value !== '1d')
export const DEFAULT_CHART_RANGE: Range = '30d'

/** Milliseconds the range looks back, or null for the whole season. */
export function rangeSpan(range: Range): number | null {
  return range === 'all' ? null : RANGE_DAYS[range] * DAY_MS
}

export function parseRange(value: unknown, fallback: Range = DEFAULT_RANGE): Range {
  if (value === 'draft') return 'all' // links from before the rename
  return RANGES.some((r) => r.value === value) ? (value as Range) : fallback
}

const DAY_MS = 24 * 60 * 60 * 1000
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = { '1d': 1, '7d': 7, '30d': 30 }

/**
 * Each roster's change in win probability (percentage points), or in expected wins with `which`, over
 * the range, keyed by roster name.
 * Compares the latest run with the last run at or before the start of the range ("all" = the first run).
 */
export function winProbabilityDeltas(
  history: WinProbabilityHistory | null,
  range: Range,
  /** Which series to diff: Win % (the default) or expected wins (Sim). */
  which: 'series' | 'expected_wins' = 'series',
): Map<string, number> {
  const deltas = new Map<string, number>()
  if (!history || history.timestamps.length < 2) return deltas
  const { timestamps, rosters } = history
  const series = history[which] ?? {}
  const last = timestamps.length - 1
  let start = 0
  if (range !== 'all') {
    const cutoff = timestamps[last] - RANGE_DAYS[range] * DAY_MS
    for (let i = 0; i <= last && timestamps[i] <= cutoff; i++) start = i
  }
  for (const roster of rosters) {
    const values = series[roster.id] ?? []
    const now = latestAtOrBefore(values, last)
    const then = latestAtOrBefore(values, start)
    if (now != null && then != null) deltas.set(roster.name, now - then)
  }
  return deltas
}

/** A team's change in expected wins (Sim) over a range shorter than the season; null when unknown. */
export function teamSimDelta(
  team: Pick<
    TeamRow,
    'expected_wins' | 'expected_wins_1d_ago' | 'expected_wins_7d_ago' | 'expected_wins_30d_ago'
  >,
  range: Exclude<Range, 'all'>,
): number | null {
  const then = team[`expected_wins_${range}_ago`]
  if (team.expected_wins == null || then == null) return null
  return team.expected_wins - then
}

type WinPctRow = {
  name: string
  rank?: number | null
  win_probability?: number | null
  eliminated?: boolean | null
}

/**
 * A roster's Win % (0-1). A finished season is settled: the winner has 100% and everyone else 0%,
 * the same in the leaderboard and the pie. Null when the season has no simulation for it.
 */
export function winPctOf(row: WinPctRow, finished: boolean): number | null {
  if (finished) return row.rank === 1 ? 1 : 0
  return row.eliminated ? 0 : (row.win_probability ?? null)
}

/**
 * Each roster's Win % now (0-1), by name: settled for a finished season, else from the leaderboard,
 * else the last simulation run.
 */
export function currentWinProbabilities(
  roster: WinPctRow[],
  history: WinProbabilityHistory | null,
  finished = false,
): Map<string, number> {
  if (finished || roster.some((r) => r.win_probability != null))
    return new Map(roster.filter((r) => r.rank).map((r) => [r.name, winPctOf(r, finished) ?? 0]))
  if (roster.some((r) => r.win_probability != null))
    return new Map(roster.map((r) => [r.name, r.eliminated ? 0 : (r.win_probability ?? 0)]))
  const current = new Map<string, number>()
  if (!history?.timestamps.length) return current
  const last = history.timestamps.length - 1
  // The history is in percent
  for (const r of history.rosters)
    current.set(r.name, (latestAtOrBefore(history.series[r.id] ?? [], last) ?? 0) / 100)
  return current
}

function latestAtOrBefore(values: (number | null)[], index: number): number | null {
  for (let i = index; i >= 0; i--) if (values[i] != null) return values[i]
  return null
}

/** A change with an arrow for its direction, e.g. ↑0.8 or ↓2, the same everywhere in v2. No change gives a dash; `digits` fixes the decimals. */
export function formatDelta(value: number, digits = 0): string {
  const rounded = roundTo(value, digits)
  // No change is a dash rather than 0 / 0.0; deltaClass greys it
  if (rounded === 0) return '—'
  const text = Math.abs(rounded).toFixed(digits)
  return rounded > 0 ? `↑${text}` : `↓${text}`
}

export function deltaClass(value: number, digits = 0): string {
  const rounded = roundTo(value, digits)
  if (rounded > 0) return 'text-green-400'
  if (rounded < 0) return 'text-red-400'
  return 'text-surface-500'
}

function roundTo(value: number, digits: number): number {
  const f = 10 ** digits
  return Math.round(value * f) / f
}

/** Win % to one decimal: "45.3%", "<0.1%", "0.0%" once eliminated. Takes a 0-1 probability. */
export function formatWinPct(p: number | null | undefined, eliminated = false): string {
  if (eliminated) return '0.0%'
  if (p == null) return '—'
  if (p > 0 && p < 0.0005) return '<0.1%'
  return `${(p * 100).toFixed(1)}%`
}
