/**
 * The Stats tab's insight cards, from the leaderboard rows and the win-probability history the app
 * already loads. Plain functions so they can be tested without the page.
 */
import { LINE_COLORS } from '@/utils/chartColors'
import type { RosterRow, TeamRow } from '@/types/leaderboard'

/** Every chart and card gives a roster the same color: by name, alphabetically, as the charts do. */
export function rosterColors(names: string[]): Map<string, string> {
  const sorted = [...new Set(names)].sort((a, b) => a.localeCompare(b))
  return new Map(sorted.map((n, i) => [n, LINE_COLORS[i % LINE_COLORS.length]!]))
}

/** Ranked rosters only: Undrafted is not anyone's. */
export const rankedRosters = (roster: RosterRow[]) => roster.filter((r) => r.rank != null)

/** Teams someone drafted. Team rows name their roster in `name`. */
const drafted = (teams: TeamRow[], roster: RosterRow[]) => {
  const owners = new Set(rankedRosters(roster).map((r) => r.name))
  return teams.filter((t) => owners.has(t.name))
}

export interface Mover {
  name: string
  /** Win % now, 0–1. */
  pct: number
  /** Change over the range, in percentage points. */
  delta: number
}

/** Rosters whose Win % moved over the range, split into up and down, biggest first. */
export function movers(
  roster: RosterRow[],
  deltas: Map<string, number>,
  { min = 0.05 } = {},
): { up: Mover[]; down: Mover[] } {
  const rows = rankedRosters(roster).flatMap((r) => {
    const delta = deltas.get(r.name)
    return delta == null ? [] : [{ name: r.name, pct: r.win_probability ?? 0, delta }]
  })
  return {
    up: rows.filter((m) => m.delta >= min).sort((a, b) => b.delta - a.delta),
    down: rows.filter((m) => m.delta <= -min).sort((a, b) => a.delta - b.delta),
  }
}

export interface FormTeam {
  team: TeamRow
  wins: number
  losses: number
}

/** Recent-form windows the leaderboard carries (L7, L30). */
export type FormDays = 7 | 30

const lastN = (t: TeamRow, days: FormDays) =>
  days === 30
    ? { wins: t.wins_last30, losses: t.losses_last30 }
    : { wins: t.wins_last7, losses: t.losses_last7 }

/**
 * The hottest and coldest drafted teams over the last 7 or 30 days (the leaderboard's L7 and L30).
 * NBA win streaks aren't in the data, so this stands in for the design's Streaks card. Teams need
 * at least `minGames` in the window (3 over 7 days, 8 over 30 by default).
 */
export function hotAndCold(
  teams: TeamRow[],
  roster: RosterRow[],
  opts: { count?: number; days?: FormDays; minGames?: number } = {},
): { hot: FormTeam[]; cold: FormTeam[] } {
  const { count = 3, days = 7 } = opts
  const minGames = opts.minGames ?? (days === 30 ? 8 : 3)
  const rows = drafted(teams, roster)
    .map((t) => ({ team: t, ...lastN(t, days) }))
    .filter((r) => r.wins + r.losses >= minGames)
  const pct = (r: FormTeam) => r.wins / (r.wins + r.losses)
  // Best win share first; more wins breaks a tie (5-0 above 3-0)
  const hot = [...rows]
    .filter((r) => pct(r) > 0.5)
    .sort((a, b) => pct(b) - pct(a) || b.wins - a.wins)
    .slice(0, count)
  const cold = [...rows]
    .filter((r) => pct(r) < 0.5)
    .sort((a, b) => pct(a) - pct(b) || b.losses - a.losses)
    .slice(0, count)
  return { hot, cold }
}

export interface ProjectionMove {
  team: TeamRow
  /** Wins above (or below) the preseason projection: see `projectionMoves`. */
  delta: number
  /** The team's record over the window, for 7 or 30 days. */
  wins?: number
  losses?: number
}

const SEASON_GAMES = 82

/**
 * Drafted teams furthest from their preseason projection, both ways.
 *
 * - `season`: simulated wins now minus the preseason projection.
 * - 7 or 30 days: wins over the window minus the wins the preseason projection's pace gives for
 *   those games. Team projections aren't kept over time on the client, so this is the stand-in
 *   for "how much did the sim move this team this week".
 */
export function projectionMoves(
  teams: TeamRow[],
  roster: RosterRow[],
  { count = 3, window = 'season' as 'season' | FormDays } = {},
): { up: ProjectionMove[]; down: ProjectionMove[] } {
  const rows = drafted(teams, roster).flatMap((t): ProjectionMove[] => {
    const pre = t.preseason_projected_wins
    if (pre == null) return []
    if (window === 'season') {
      return t.expected_wins == null ? [] : [{ team: t, delta: t.expected_wins - pre }]
    }
    const { wins, losses } = lastN(t, window)
    if (!wins && !losses) return []
    return [{ team: t, delta: wins - ((wins + losses) * pre) / SEASON_GAMES, wins, losses }]
  })
  return {
    up: rows
      .filter((r) => r.delta > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, count),
    down: rows
      .filter((r) => r.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, count),
  }
}

/** A flame (PrimeIcons has none), as an SVG path on a 24-unit grid, drawn with a stroke. */
export const FLAME =
  'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'

/** An up arrow and a down arrow with a slash between: the Overview's changes toggle, in one colour. */
export const ARROWS_UP_DOWN =
  'M6.75 10.125v-6.75M4.125 6 6.75 3.375 9.375 6M17.25 13.875v6.75M14.625 18l2.625 2.625L19.875 18M18.75 4.5 5.25 19.5'
/** A line trending up. */
export const TRENDING = 'M3 17l6-6 4 4 8-8M14 7h7v7'

export interface Headline {
  key: string
  /** A PrimeIcons class ("pi pi-trophy"), or an SVG path such as `FLAME`. */
  icon: string
  label: string
  /** The headline number, e.g. "45%". */
  value: string
  /** A unit after the number, e.g. "pts" or "W". */
  unit?: string
  /** A direction drawn before the number, in green or red. */
  arrow?: 'up' | 'down'
  /** The roster it's about, e.g. "Rishi". */
  who: string
  /** The team it's about, if any, e.g. "LAL": shown before the roster with its color. */
  team?: string
  /** The roster it's about, for its color. */
  roster: string | null
}

/** Headline cards at the top of Stats. Each is skipped when it has no data. */
export function headlines(
  roster: RosterRow[],
  teams: TeamRow[],
  deltas: Map<string, number>,
): Headline[] {
  const out: Headline[] = []
  const ranked = rankedRosters(roster)

  const { up } = movers(roster, deltas, { min: 0.5 })
  if (up[0]) {
    out.push({
      key: 'riser',
      icon: 'pi pi-arrow-up-right',
      label: 'Riser · 7D',
      unit: '%',
      value: up[0].delta.toFixed(1),
      arrow: 'up',
      who: up[0].name,
      roster: up[0].name,
    })
  }

  const week = [...ranked].sort(
    (a, b) => b.wins_last7 - a.wins_last7 || a.losses_last7 - b.losses_last7,
  )[0]
  if (week && week.wins_last7 + week.losses_last7 > 0) {
    out.push({
      key: 'week',
      icon: 'pi pi-calendar',
      label: 'Best week',
      unit: 'W-L',
      value: `${week.wins_last7}-${week.losses_last7}`,
      who: week.name,
      roster: week.name,
    })
  }

  const { hot } = hotAndCold(teams, roster, { count: 1 })
  if (hot[0]) {
    out.push({
      key: 'hot',
      icon: FLAME,
      label: 'Hottest team',
      unit: 'W-L',
      value: `${hot[0].wins}-${hot[0].losses}`,
      who: hot[0].team.name,
      team: hot[0].team.abbreviation,
      roster: hot[0].team.name,
    })
  }

  const ahead = [...ranked]
    .filter((r) => r.expected_wins != null && r.preseason_projected_wins != null)
    .map((r) => ({ r, d: r.expected_wins! - r.preseason_projected_wins! }))
    .sort((a, b) => b.d - a.d)[0]
  if (ahead && ahead.d > 0) {
    out.push({
      key: 'beat',
      icon: 'pi pi-bullseye',
      label: 'Above proj.',
      unit: 'W',
      value: ahead.d.toFixed(1),
      arrow: 'up',
      who: ahead.r.name,
      roster: ahead.r.name,
    })
  }
  return out
}

/** The daily Wins Race: each roster's running win total by date ("YYYY-MM-DD"). */
export type WinsRacePoint = { date: string; roster?: string; owner?: string; wins: number }

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })

/**
 * The race for first: how many times the outright lead changed hands, and the date the final leader
 * took it for good. Ties hold the lead where it was. Null before anyone has a win.
 */
export function leadChanges(
  race: WinsRacePoint[],
): { changes: number; leader: string; since: string } | null {
  const byDate = new Map<string, [string, number][]>()
  for (const p of race) {
    const name = p.roster ?? p.owner
    if (!name) continue
    if (!byDate.has(p.date)) byDate.set(p.date, [])
    byDate.get(p.date)!.push([name, p.wins])
  }
  const totals = new Map<string, number>()
  let leader: string | null = null
  let since = ''
  let changes = 0
  for (const date of [...byDate.keys()].sort()) {
    for (const [name, wins] of byDate.get(date)!) totals.set(name, wins)
    const top = Math.max(...totals.values())
    const atTop = [...totals].filter(([, w]) => w === top)
    if (top <= 0 || atTop.length > 1) continue
    const now = atTop[0][0]
    if (now === leader) continue
    if (leader) changes++
    leader = now
    since = date
  }
  return leader ? { changes, leader, since } : null
}

/**
 * Each drafted team against what its price usually buys that season, in wins: a straight line
 * through the season's (price, wins). Wins per dollar would always favor a $1 team, since even cheap
 * teams win 20-odd games.
 */
function winsAbovePrice(teams: TeamRow[]): { team: TeamRow; above: number }[] {
  const drafted = teams.filter((t) => t.auction_price != null && t.auction_price > 0)
  const n = drafted.length
  if (!n) return []
  const mx = drafted.reduce((a, t) => a + t.auction_price!, 0) / n
  const my = drafted.reduce((a, t) => a + t.wins, 0) / n
  const sxx = drafted.reduce((a, t) => a + (t.auction_price! - mx) ** 2, 0)
  const sxy = drafted.reduce((a, t) => a + (t.auction_price! - mx) * (t.wins - my), 0)
  const slope = sxx > 0 ? sxy / sxx : 0
  return drafted
    .map((team) => ({ team, above: team.wins - (my + slope * (team.auction_price! - mx)) }))
    .sort((a, b) => b.above - a.above || b.team.wins - a.team.wins)
}

/** The drafted team furthest above what its price usually buys. */
export function bestValue(teams: TeamRow[]): TeamRow | null {
  return winsAbovePrice(teams)[0]?.team ?? null
}

/** The drafted team furthest below what its price usually buys. */
export function biggestBust(teams: TeamRow[]): TeamRow | null {
  const ranked = winsAbovePrice(teams)
  return ranked[ranked.length - 1]?.team ?? null
}

/**
 * Headline cards for a finished season, in place of the live ones: how far the winner finished
 * ahead, the best value and the biggest bust for the money, and the race for first. Each is skipped
 * when it has no data.
 */
export function seasonHeadlines(
  roster: RosterRow[],
  teams: TeamRow[],
  race: WinsRacePoint[],
): Headline[] {
  const out: Headline[] = []
  const [first, second] = rankedRosters(roster)

  if (first && second && first.wins > second.wins) {
    out.push({
      key: 'margin',
      icon: 'pi pi-trophy',
      label: 'Winning margin',
      value: String(first.wins - second.wins),
      unit: 'W',
      who: `${first.name} over ${second.name}`,
      roster: first.name,
    })
  }

  const value = bestValue(teams)
  const bust = biggestBust(teams)
  for (const [key, icon, label, t] of [
    ['value', 'pi pi-dollar', 'Best value', value],
    ['bust', 'pi pi-thumbs-down', 'Biggest bust', bust === value ? null : bust],
  ] as const) {
    if (!t) continue
    out.push({
      key,
      icon,
      label,
      value: String(t.wins),
      unit: `W for $${t.auction_price}`,
      who: t.name,
      team: t.abbreviation,
      roster: t.name,
    })
  }

  const lead = leadChanges(race)
  if (lead) {
    out.push({
      key: 'lead',
      icon: 'pi pi-arrow-right-arrow-left',
      label: 'Lead changes',
      value: String(lead.changes),
      who: lead.changes
        ? `${lead.leader} since ${shortDate(lead.since)}`
        : `${lead.leader}, wire to wire`,
      roster: lead.leader,
    })
  }
  return out
}
