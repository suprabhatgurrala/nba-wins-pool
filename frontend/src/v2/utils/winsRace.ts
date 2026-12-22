/** The Wins Race's numbers: each roster's record by day, and what each view plots from it. */
import type { WinsRaceItem } from '@/types/winsRace'

/** Games over .500 (wins minus losses), wins ahead of last place, or total wins. */
export type WinsRaceView = 'even' | 'last' | 'total'

export interface DayRecord {
  wins: number
  losses: number
}
/** Each roster's record at the end of each day, by roster name and then by day (ms, at noon). */
export type RecordsByRoster = Map<string, Map<number, DayRecord>>

/** Rows name the roster in `roster`; older payloads used `owner`. */
export type WinsRaceRow = Omit<WinsRaceItem, 'roster'> & { roster?: string; owner?: string }

/** A calendar day ("2026-12-21") as a time on the chart: noon, so no time zone moves it to another day. */
export const chartDay = (date: string) => Date.parse(`${date}T12:00:00`)

/** The records of the rosters in `names`; anyone else (Undrafted) is left out. */
export function recordsByRoster(rows: WinsRaceRow[], names: Set<string>): RecordsByRoster {
  const out: RecordsByRoster = new Map()
  for (const row of rows) {
    const name = row.roster ?? row.owner
    if (!name || !names.has(name)) continue
    if (!out.has(name)) out.set(name, new Map())
    out.get(name)!.set(chartDay(row.date), { wins: row.wins, losses: row.losses ?? 0 })
  }
  return out
}

/** Each roster's line in a view, by name: a point for every day, null where it has no record. */
export function winsRacePoints(
  records: RecordsByRoster,
  view: WinsRaceView,
): Map<string, [number, number | null][]> {
  const rosters = [...records.values()]
  const days = [...new Set(rosters.flatMap((r) => [...r.keys()]))].sort((a, b) => a - b)
  const fewestWins = new Map(
    days.map((day) => [day, Math.min(...rosters.flatMap((r) => r.get(day)?.wins ?? []))]),
  )
  const value = (day: number, { wins, losses }: DayRecord) => {
    if (view === 'even') return wins - losses
    return view === 'last' ? wins - fewestWins.get(day)! : wins
  }
  return new Map(
    [...records].map(([name, byDay]) => [
      name,
      days.map((day) => {
        const record = byDay.get(day)
        return [day, record ? value(day, record) : null]
      }),
    ]),
  )
}
