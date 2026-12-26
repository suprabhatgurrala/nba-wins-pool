/**
 * The Pool tab's history: seasons with their top three, champions, records and careers. Built from
 * the pool history (`GET .../history`) and every roster's own history (`GET .../participants/{name}/
 * history`), which carries each season's rank and teams.
 */
import { LINE_COLORS } from '@/utils/chartColors'
import { ARROWS_APART } from '@/v2/utils/icons'
import type {
  ParticipantHistory,
  ParticipantSeasonTeam,
  PoolHistory,
  PoolHistoryParticipant,
} from '@/types/poolHistory'

export interface Placing {
  name: string
  rank: number
  tied: boolean
  wins: number
  losses: number
}

export interface ArchiveSeason {
  season: string
  inProgress: boolean
  rosterCount: number
  /** The usual number of teams per roster that season. */
  teamsEach: number | null
  /** Ranked, best first; ties share a rank. */
  standings: Placing[]
}

export interface Champion {
  name: string
  season: string
}

/** A record, shaped like the Stats headline cards: label, number, who, and the season it's from. */
export interface RecordTile {
  key: string
  icon: string
  label: string
  /** The headline number, e.g. "75". */
  value: string
  /** A unit after the number, e.g. "W". */
  unit?: string
  /** A change against a reference after the number, e.g. +28 over the projection. */
  delta?: number
  /** The roster it's about, e.g. "Ejnar over Rishi" or "Rishi". */
  who: string
  /** The team it's about, if any: shown before the roster with the roster's color. */
  team?: string
  /** The roster whose color goes with `team`. */
  roster?: string
  season: string
}

export interface Career extends PoolHistoryParticipant {
  /** Average wins minus average projected wins (both as the API normalizes them). */
  versusProjection: number | null
  titles: string[]
}

export interface RosterSeason {
  season: string
  inProgress: boolean
  rank: number | null
  tied: boolean
  wins: number
  losses: number
  teams: ParticipantSeasonTeam[]
}

export interface TopTeam {
  abbreviation: string
  name: string
  logo: string
  wins: number
  seasons: number
}

const bySeasonDesc = (a: { season: string }, b: { season: string }) =>
  b.season.localeCompare(a.season)

/** Seasons newest first, each with every roster's finish. */
export function archiveSeasons(
  history: PoolHistory,
  rosters: ParticipantHistory[],
): ArchiveSeason[] {
  return history.seasons
    .map((s) => {
      const entries = rosters.flatMap((r) =>
        r.seasons.filter((x) => x.season === s.season).map((x) => ({ roster: r.name, row: x })),
      )
      const standings: Placing[] = entries
        .map(({ roster, row }) => ({
          name: roster,
          rank: row.rank ?? Number.MAX_SAFE_INTEGER,
          tied: row.rank_tied,
          wins: row.wins,
          losses: row.losses,
        }))
        .sort((a, b) => a.rank - b.rank || b.wins - a.wins || a.name.localeCompare(b.name))
      // No roster histories yet: fall back to the champion and runner-up the history carries
      if (!standings.length) {
        s.champions.forEach((c) => standings.push({ ...c, rank: 1, tied: s.champions.length > 1 }))
        if (s.runner_up) standings.push({ ...s.runner_up, rank: 2, tied: false })
      }
      return {
        season: s.season,
        inProgress: s.in_progress,
        rosterCount: entries.length || standings.length,
        teamsEach: mode(entries.map(({ row }) => row.teams.length)),
        standings,
      }
    })
    .sort(bySeasonDesc)
}

function mode(values: number[]): number | null {
  if (!values.length) return null
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0]
}

/** No season has finished yet, so there are no champions, records or careers to show. */
export const isFirstSeason = (seasons: ArchiveSeason[]) => seasons.every((s) => s.inProgress)

/** Finished seasons' champions, newest first (a tie gives two banners). */
export function champions(history: PoolHistory): Champion[] {
  return history.seasons
    .filter((s) => !s.in_progress)
    .flatMap((s) => s.champions.map((c) => ({ name: c.name, season: s.season })))
    .sort(bySeasonDesc)
}

export function careers(history: PoolHistory): Career[] {
  const titles = new Map<string, string[]>()
  for (const c of champions(history)) titles.set(c.name, [...(titles.get(c.name) ?? []), c.season])
  return history.participants.map((p) => ({
    ...p,
    versusProjection:
      p.average_wins != null && p.average_projected_wins != null
        ? p.average_wins - p.average_projected_wins
        : null,
    titles: titles.get(p.name) ?? [],
  }))
}

/**
 * Records from finished seasons, as tiles. Raw season totals aren't compared (seasons have had
 * different team counts), so every record ranks by a gap or a beat; the wins are shown for reference.
 */
export function records(seasons: ArchiveSeason[], rosters: ParticipantHistory[]): RecordTile[] {
  const out: RecordTile[] = []
  const done = seasons.filter((s) => !s.inProgress && s.standings.length > 1)
  const finished = new Set(done.map((s) => s.season))
  const gaps = done.map((s) => ({ s, gap: s.standings[0]!.wins - s.standings[1]!.wins }))
  const winsUnit = (n: number) => (n === 1 ? 'win' : 'wins')

  const closest = [...gaps].sort((a, b) => a.gap - b.gap)[0]
  if (closest) {
    out.push({
      key: 'closest',
      icon: 'pi pi-stopwatch',
      label: 'Closest finish',
      value: closest.gap === 0 ? 'Tied' : String(closest.gap),
      unit: closest.gap === 0 ? undefined : winsUnit(closest.gap),
      who: `${closest.s.standings[0]!.name} over ${closest.s.standings[1]!.name}`,
      season: closest.s.season,
    })
  }

  const runaway = [...gaps].sort((a, b) => b.gap - a.gap)[0]
  if (runaway && runaway !== closest) {
    out.push({
      key: 'runaway',
      icon: ARROWS_APART,
      label: 'Biggest margin',
      value: String(runaway.gap),
      unit: winsUnit(runaway.gap),
      who: `${runaway.s.standings[0]!.name} over ${runaway.s.standings[1]!.name}`,
      season: runaway.s.season,
    })
  }

  const finishedSeasons = rosters.flatMap((r) =>
    r.seasons.filter((s) => finished.has(s.season)).map((s) => ({ roster: r.name, s })),
  )

  const teams = finishedSeasons.flatMap(({ roster, s }) =>
    s.teams.map((t) => ({ roster, season: s.season, t })),
  )

  // The team season furthest above its preseason projection
  const steal = teams
    .filter(({ t }) => t.projected_wins != null)
    .map((x) => ({ ...x, over: x.t.wins - x.t.projected_wins! }))
    .sort((a, b) => b.over - a.over)[0]
  if (steal && steal.over > 0) {
    out.push({
      key: 'steal',
      icon: 'pi pi-flag',
      label: 'Overperformer',
      value: String(steal.t.wins),
      unit: `W of ${Math.round(steal.t.projected_wins!)} proj`,
      who: steal.t.auction_price ? `${steal.roster} · $${steal.t.auction_price}` : steal.roster,
      team: steal.t.abbreviation,
      roster: steal.roster,
      season: steal.season,
    })
  }

  // The biggest bust: ranked by the dollars a pick wasted (its price times the share of its
  // projected wins it didn't deliver), as a share of all the money spent that season, since budgets
  // and team counts have changed. The tile shows its wins against the projection, not the dollars.
  const spent = new Map<string, number>()
  for (const { season, t } of teams)
    spent.set(season, (spent.get(season) ?? 0) + (t.auction_price ?? 0))
  const bust = teams
    .filter(({ t }) => t.auction_price && t.projected_wins && t.wins < t.projected_wins)
    .map((x) => {
      const wasted = x.t.auction_price! * ((x.t.projected_wins! - x.t.wins) / x.t.projected_wins!)
      return { ...x, wasted, share: wasted / (spent.get(x.season) || 1) }
    })
    .sort((a, b) => b.share - a.share)[0]
  if (bust) {
    out.push({
      key: 'bust',
      icon: 'pi pi-dollar',
      label: 'Biggest bust',
      value: String(bust.t.wins),
      unit: `W of ${Math.round(bust.t.projected_wins!)} proj`,
      who: `${bust.roster} · $${bust.t.auction_price}`,
      team: bust.t.abbreviation,
      roster: bust.roster,
      season: bust.season,
    })
  }
  return out
}

/** One roster's seasons, newest first. */
export function rosterSeasons(history: ParticipantHistory | undefined): RosterSeason[] {
  return (history?.seasons ?? [])
    .map((s) => ({
      season: s.season,
      inProgress: s.in_progress,
      rank: s.rank,
      tied: s.rank_tied,
      wins: s.wins,
      losses: s.losses,
      teams: s.teams,
    }))
    .sort(bySeasonDesc)
}

/** The teams that won a roster the most games across its seasons. */
export function topTeams(history: ParticipantHistory | undefined, count = 4): TopTeam[] {
  const totals = new Map<string, TopTeam>()
  for (const s of history?.seasons ?? []) {
    for (const t of s.teams) {
      const row = totals.get(t.abbreviation) ?? {
        abbreviation: t.abbreviation,
        name: t.name,
        logo: t.logo_url,
        wins: 0,
        seasons: 0,
      }
      row.wins += t.wins
      row.seasons += 1
      totals.set(t.abbreviation, row)
    }
  }
  return [...totals.values()].sort((a, b) => b.wins - a.wins).slice(0, count)
}

/** "1st", "2nd", "3rd", "4th"…, with "T-" for a tie. */
export function ordinal(rank: number | null, tied = false): string {
  if (rank == null) return '—'
  const s = ['th', 'st', 'nd', 'rd']
  const v = rank % 100
  return `${tied ? 'T-' : ''}${rank}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}

/** A top-three rank as a trophy place (1, 2 or 3). */
export const podium = (rank: number | null) => Math.min(3, Math.max(1, rank ?? 3)) as 1 | 2 | 3

/**
 * Roster colors for the Pool tab: this season's rosters keep the charts' colors (alphabetical, as in
 * insights.rosterColors); rosters from past seasons only take the colors left over, then repeat.
 */
export function poolColors(current: string[], all: string[]): Map<string, string> {
  const now = [...new Set(current)].sort((a, b) => a.localeCompare(b))
  const colors = new Map(now.map((n, i) => [n, LINE_COLORS[i % LINE_COLORS.length]!]))
  const spare = LINE_COLORS.slice(now.length)
  const past = [...new Set(all)].filter((n) => !colors.has(n)).sort((a, b) => a.localeCompare(b))
  past.forEach((n, i) =>
    colors.set(n, (spare.length ? spare : LINE_COLORS)[i % (spare.length || LINE_COLORS.length)]!),
  )
  return colors
}
