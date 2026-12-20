/**
 * Box score for one game from `GET /api/games/{game_id}/boxscore`: the NBA live-data box score
 * trimmed to what the game page shows. The NBA
 * publishes it shortly before tip-off with the rosters and injury report, then fills in stats.
 */

export interface BoxScorePlayer {
  id: number
  name: string
  /** "S. Hart", the NBA's short form. */
  short_name: string
  position: string | null
  starter: boolean
  played: boolean
  /** Ruled out before the game (injury, G League, …), as opposed to an active player who sat. */
  inactive: boolean
  /** Why a player didn't play: the injury ("Left Hamstring Strain"), "G League two-way", or "DNP". */
  not_playing_reason: string | null
  min: number
  pts: number
  reb: number
  ast: number
  stl: number
  blk: number
  tov: number
  fgm: number
  fga: number
  tpm: number
  tpa: number
  ftm: number
  fta: number
  plus_minus: number
}

export interface BoxScoreTeamStats {
  fgm: number
  fga: number
  tpm: number
  tpa: number
  ftm: number
  fta: number
  reb: number
  ast: number
  stl: number
  blk: number
  tov: number
  biggest_lead: number
  bench_points: number
}

export interface BoxScoreTeam {
  tricode: string
  score: number
  /** Points per period so far: Q1–Q4, then OT1, OT2… */
  periods: { label: string; score: number }[]
  stats: BoxScoreTeamStats
  players: BoxScorePlayer[]
}

export interface BoxScore {
  game_id: string
  status: 1 | 2 | 3
  /** Periods scheduled so far (at least 4), so the line score can show empty quarters. */
  period_count: number
  officials: string[]
  away: BoxScoreTeam
  home: BoxScoreTeam
}
