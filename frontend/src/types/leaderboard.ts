// Leaderboard response types

export interface RosterRow {
  rank: number
  name: string
  wins: number
  losses: number
  wins_today: number
  losses_today: number
  wins_yesterday: number
  losses_yesterday: number
  wins_last7: number
  losses_last7: number
  wins_last30: number
  losses_last30: number
  auction_price: number | null
  preseason_projected_wins?: number
  expected_wins?: number
  win_probability?: number
  eliminated?: boolean
}

export interface TeamRow {
  name: string
  team: string
  abbreviation: string
  logo_url: string
  wins: number
  losses: number
  today_result: string
  yesterday_result: string
  wins_today: number
  losses_today: number
  wins_last7: number
  losses_last7: number
  wins_last30: number
  losses_last30: number
  auction_price: number | null
  preseason_projected_wins?: number
  expected_wins?: number
  /** expected_wins at the start of each range; missing for past seasons. */
  expected_wins_1d_ago?: number | null
  expected_wins_7d_ago?: number | null
  expected_wins_30d_ago?: number | null
  eliminated?: boolean
}

export interface LeaderboardResponse {
  roster: RosterRow[]
  team: TeamRow[]
  sim_last_updated: string | null
  /** When the server last successfully checked nba.com; null for past seasons. */
  nba_checked_at: string | null
}

export interface TodayGame {
  game_id: string
  game_url: string | null
  status: 1 | 2 | 3 // 1=PREGAME, 2=INGAME, 3=FINAL
  status_text: string
  game_clock: string
  game_time: string | null
  home_win_pct: number | null
  away_win_pct: number | null
  arena_name: string | null
  arena_city: string | null
  arena_state: string | null
  national_broadcaster_logos: string[] | null
  home_team_id: number | null
  home_team_name: string
  home_team_tricode: string
  home_team_logo_url: string | null
  home_score: number | null
  home_owner: string | null
  home_owner_wins: number | null
  home_owner_today_wins: number | null
  home_owner_today_losses: number | null
  away_team_id: number | null
  away_team_name: string
  away_team_tricode: string
  away_team_logo_url: string | null
  away_score: number | null
  away_owner: string | null
  away_owner_wins: number | null
  away_owner_today_wins: number | null
  away_owner_today_losses: number | null
  game_label: string | null
  series_game_text: string | null
  series_status_text: string | null
  if_necessary: boolean
  home_seed: number | null
  away_seed: number | null
}

export interface TodayGamesResponse {
  date: string | null
  scoreboard_date: string | null
  game_dates: string[]
  games: TodayGame[]
}
