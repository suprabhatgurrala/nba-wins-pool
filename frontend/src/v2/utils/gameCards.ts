/** What the Overview games strip and the Games tab share: ordering, pins, odds and labels. */
import type { TodayGame } from '@/types/leaderboard'
import { formatUTCTime } from '@/utils/time'
import { autoPinRosters, pinChoice, setPinChoice } from './prefs'

/** Whether the pool's auto-pinned roster owns either team. */
export function isAutoPinned(pool: string, game: TodayGame): boolean {
  const roster = autoPinRosters.value[pool]
  return !!roster && (game.home_owner === roster || game.away_owner === roster)
}

/** Whether a game is pinned in a pool: the card's own choice, else auto-pin. */
export const isPinned = (pool: string, game: TodayGame) =>
  pinChoice(pool, game.game_id) ?? isAutoPinned(pool, game)

export function togglePin(pool: string, game: TodayGame) {
  setPinChoice(pool, game.game_id, !isPinned(pool, game), isAutoPinned(pool, game))
}

/** Whether a game has win probabilities to show (live or upcoming, while the book prices it). */
export const hasOdds = (game: TodayGame) =>
  game.status !== 3 && game.away_win_pct != null && game.home_win_pct != null

/**
 * Live, upcoming, final; by tip-off within each. With `pinsOf` (a pool's slug; the Overview strip
 * only), that pool's pinned games come first.
 */
const ORDER: Record<number, number> = { 2: 0, 1: 1, 3: 2 }
export function sortGames(games: TodayGame[], { pinsOf }: { pinsOf?: string } = {}): TodayGame[] {
  const pinned = (g: TodayGame) => (pinsOf !== undefined && isPinned(pinsOf, g) ? 1 : 0)
  return [...games].sort(
    (a, b) =>
      pinned(b) - pinned(a) ||
      (ORDER[a.status] ?? 1) - (ORDER[b.status] ?? 1) ||
      (a.game_time ?? '').localeCompare(b.game_time ?? ''),
  )
}

/*
 * NBA's labels, as the schedule spells them (see backend/tests/fixtures/sample-nba-schedule-*.json):
 *
 *   game_label                 series_game_text     series_status_text
 *   Emirates NBA Cup           East Group B         —
 *   Emirates NBA Cup           West Quarterfinal    —
 *   Emirates NBA Cup           Championship         Neutral Site
 *   SoFi Play-In Tournament    East                 MIA clinch 8 seed
 *   East First Round           Game 5               NYK leads 3-2
 *   East - Conf. Finals        Game 6               Series tied 3-3   (older seasons, with " - ")
 *   NBA Finals                 Game 7               OKC wins 4-3
 *   NBA Paris Games            —                    Paris
 *
 * Three sizes: the strip takes one short item, the Games tab card the round and the series, and the
 * game page the round in its corner and the series under the bar.
 */
const isCup = (g: TodayGame) => !!g.game_label?.includes('NBA Cup')
const isPlayIn = (g: TodayGame) => !!g.game_label?.includes('Play-In')

/** The series score or play-in result; not the place notes ("Neutral Site", "Paris"). */
export function seriesLine(game: TodayGame): string {
  const t = game.series_status_text ?? ''
  return /\b(leads|wins|tied|clinch|eliminated)\b/.test(t) ? t : ''
}

/** "NBA Cup · West Quarterfinal", "West First Round · Game 7 (if nec.)", "East Play-In". */
export function roundLabel(game: TodayGame): string {
  const sub = game.series_game_text ?? ''
  if (isCup(game)) return ['NBA Cup', sub].filter(Boolean).join(' · ')
  if (isPlayIn(game)) return [sub, 'Play-In'].filter(Boolean).join(' ')
  const round = (game.game_label ?? '').replace(' - ', ' ')
  const nth = sub && game.if_necessary ? `${sub} (if nec.)` : sub
  return [round, nth].filter(Boolean).join(' · ')
}

const CUP_SHORT: Record<string, string> = {
  Quarterfinal: 'Cup QF',
  Semifinal: 'Cup SF',
  Championship: 'Cup Final',
}

/** One short item for the strip: "NYK leads 3-2", "Tied 3-3", "Cup QF", "NBA Cup", "Play-In". */
export function shortLabel(game: TodayGame): string {
  if (isCup(game)) {
    const stage = Object.keys(CUP_SHORT).find((k) => game.series_game_text?.includes(k))
    return stage ? CUP_SHORT[stage]! : 'NBA Cup'
  }
  if (isPlayIn(game)) return 'Play-In'
  const series = seriesLine(game).replace(/^Series tied/, 'Tied')
  return series || (game.game_label ? (game.series_game_text ?? '') : '')
}

/** "Q3 4:21", "Final/OT", or the tip-off time ("7:30 PM", with `zone`: "7:30 PM PST"). */
export function statusLabel(game: TodayGame, { zone = false } = {}): string {
  if (game.status === 2) return game.status_text || 'Live'
  if (game.status === 3) return game.status_text?.startsWith('Final') ? game.status_text : 'Final'
  if (game.game_time) {
    return formatUTCTime(game.game_time, {
      hour: 'numeric',
      minute: '2-digit',
      ...(zone ? { timeZoneName: 'short' as const } : {}),
    })
  }
  return game.status_text || ''
}

/** The classic page's status chip colours: green live, blue upcoming, grey final. */
export function statusChipClass(game: TodayGame): string {
  if (game.status === 2) return 'border border-green-500/30 bg-green-500/20 text-green-400'
  if (game.status === 3) return 'border border-transparent bg-surface-700 text-surface-0'
  return 'border border-blue-500/30 bg-blue-500/20 text-blue-400'
}

/** The side that won a final, or null for any other game (or a tie in the data). */
export function winnerSide(game: TodayGame): 'home' | 'away' | null {
  if (game.status !== 3 || game.home_score == null || game.away_score == null) return null
  if (game.home_score === game.away_score) return null
  return game.home_score > game.away_score ? 'home' : 'away'
}

/** "Oklahoma City Thunder" → "Thunder"; the one two-word nickname is kept whole. */
export function nickname(fullName: string): string {
  if (fullName.endsWith('Trail Blazers')) return 'Trail Blazers'
  return fullName.split(' ').pop() || fullName
}
