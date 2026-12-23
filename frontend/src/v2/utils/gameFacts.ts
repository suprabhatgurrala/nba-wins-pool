/**
 * One line of pool context per game card. Each card takes the first fact that applies, in this order:
 *
 * Upcoming or live                    Final
 * 1. "CHA win: Zahra passes Josiah"   1. "Zahra passed Josiah"
 * 2. "Rishi wins either way"           2. "Rishi won either way"
 * 3. "Ejnar going for 3–0"             3. "Ejnar 3–0 today"
 * 4. "LAL 4–0 this week"               4. "LAL 4–0 this week"
 * 5. "CHA win: Zahra ties Josiah"     5. "Zahra tied Josiah"
 * 6. the arena                         6. "$3 DAL beat $46 CHI"
 *                                     7. the arena
 *
 * A position change between two owners, or an owner's run of wins today, is told on one card only:
 * the first in the order given. Games that won't show a fact must be skipped, so they don't use one up.
 */
import type { RosterRow, TeamRow, TodayGame } from '@/types/leaderboard'

/** An unbeaten week of at least this many wins counts as a streak (teams play 3–4 games a week). */
const STREAK_MIN_WINS = 4
/** An owner this many wins up today, with no losses, is "going for" one more. */
const OWNER_DAY_MIN_WINS = 2
/** A win by a team drafted this much cheaper (both ways) is worth a mention. */
const PRICE_RATIO = 3
const PRICE_MIN_GAP = 30

type Side = 'away' | 'home'
const SIDES: Side[] = ['away', 'home']
const other = (side: Side): Side => (side === 'away' ? 'home' : 'away')

interface Move {
  owner: string
  past: string
  /** The passed owner's wins, to pick the biggest move when there are several. */
  pastWins: number
  kind: 'past' | 'even'
}

export function gameFacts(
  games: TodayGame[],
  roster: RosterRow[],
  teams: TeamRow[],
  /** Fall back to the arena when no fact applies: always, never, or for the games it says. */
  {
    fallbacks = true,
    skip,
  }: {
    fallbacks?: boolean | ((game: TodayGame) => boolean)
    /** Games whose card won't show a fact; they still count towards what can happen today. */
    skip?: (game: TodayGame) => boolean
  } = {},
): Map<string, string> {
  // Ranked rosters only: the Undrafted pseudo-roster is no one's
  const wins = new Map(roster.filter((r) => r.rank != null).map((r) => [r.name, r.wins]))
  const teamByTricode = new Map(teams.map((t) => [t.abbreviation, t]))
  const pending = games.filter((g) => g.status !== 3)

  const owner = (g: TodayGame, side: Side) => {
    const name = g[`${side}_owner`]
    return name != null && wins.has(name) ? name : null
  }

  /**
   * Who a win for `side` in an unfinished game moves past (or level with) in every way the day's
   * other unfinished games can go: the owner at their fewest wins against each rival at their most.
   */
  function pendingMove(game: TodayGame, side: Side): Move | null {
    const a = owner(game, side)
    if (!a || a === owner(game, other(side))) return null
    const rest = pending.filter((g) => g.game_id !== game.game_id)
    const aMin =
      wins.get(a)! + 1 + rest.filter((g) => owner(g, 'away') === a && owner(g, 'home') === a).length
    let best: Move | null = null
    for (const [b, bWins] of wins) {
      if (b === a || bWins < wins.get(a)!) continue
      const bMax =
        bWins + rest.filter((g) => owner(g, 'away') === b || owner(g, 'home') === b).length
      const kind = aMin > bMax ? 'past' : aMin === bMax && bWins > wins.get(a)! ? 'even' : null
      if (kind && (!best || rank(kind, bWins) > rank(best.kind, best.pastWins))) {
        best = { owner: a, past: b, pastWins: bWins, kind }
      }
    }
    return best
  }

  /** Who this finished game's win moved the winner past (or level with), against it going the other way. */
  function finalMove(game: TodayGame, winSide: Side): Move | null {
    const a = owner(game, winSide)
    const loser = owner(game, other(winSide))
    if (!a || a === loser) return null
    const aWins = wins.get(a)!
    let best: Move | null = null
    for (const [b, bWins] of wins) {
      if (b === a) continue
      const bWithoutThis = bWins + (b === loser ? 1 : 0)
      if (aWins - 1 > bWithoutThis) continue
      const kind = aWins > bWins ? 'past' : aWins === bWins ? 'even' : null
      if (kind && (!best || rank(kind, bWins) > rank(best.kind, best.pastWins))) {
        best = { owner: a, past: b, pastWins: bWins, kind }
      }
    }
    return best
  }

  /** Passing beats pulling even; then the higher the rival, the better. */
  const rank = (kind: Move['kind'], pastWins: number) => (kind === 'past' ? 1e6 : 0) + pastWins

  const claimedPairs = new Set<string>()
  const claimedOwnerDays = new Set<string>()
  const pairKey = (m: Move) => [m.owner, m.past].sort().join('|')

  const fallsBack = (g: TodayGame) => (typeof fallbacks === 'function' ? fallbacks(g) : fallbacks)

  const facts = new Map<string, string>()
  for (const game of games) {
    if (skip?.(game)) continue
    const fact = game.status === 3 ? finalFact(game) : pendingFact(game)
    if (fact) facts.set(game.game_id, fact)
  }
  return facts

  function pendingFact(game: TodayGame): string | null {
    const moves = SIDES.map((side) => ({ side, move: pendingMove(game, side) })).filter(
      (m) => m.move && !claimedPairs.has(pairKey(m.move)),
    )
    moves.sort(
      (x, y) => rank(y.move!.kind, y.move!.pastWins) - rank(x.move!.kind, x.move!.pastWins),
    )
    const passing = moves.find((m) => m.move!.kind === 'past')
    if (passing) {
      claimedPairs.add(pairKey(passing.move!))
      return `${game[`${passing.side}_team_tricode`]} win: ${passing.move!.owner} passes ${passing.move!.past}`
    }

    const away = owner(game, 'away')
    if (away && away === owner(game, 'home')) return `${away} wins either way`

    for (const side of SIDES) {
      const o = owner(game, side)
      const w = game[`${side}_owner_today_wins`] ?? 0
      if (
        o &&
        !claimedOwnerDays.has(o) &&
        w >= OWNER_DAY_MIN_WINS &&
        !game[`${side}_owner_today_losses`]
      ) {
        claimedOwnerDays.add(o)
        return `${o} going for ${w + 1}–0`
      }
    }

    const streak = streakFact(game, SIDES)
    if (streak) return streak

    const even = moves.find((m) => m.move!.kind === 'even')
    if (even) {
      claimedPairs.add(pairKey(even.move!))
      return `${game[`${even.side}_team_tricode`]} win: ${even.move!.owner} ties ${even.move!.past}`
    }

    return fallsBack(game) ? arena(game) : null
  }

  function arena(game: TodayGame): string | null {
    return [game.arena_name, game.arena_city].filter(Boolean).join(', ') || null
  }

  function finalFact(game: TodayGame): string | null {
    if (game.home_score == null || game.away_score == null || game.home_score === game.away_score) {
      return null
    }
    const winSide: Side = game.home_score > game.away_score ? 'home' : 'away'
    const winner = owner(game, winSide)

    const move = finalMove(game, winSide)
    const moveFree = move && !claimedPairs.has(pairKey(move))
    if (move && moveFree && move.kind === 'past') {
      claimedPairs.add(pairKey(move))
      return `${move.owner} passed ${move.past}`
    }

    if (winner && winner === owner(game, other(winSide))) return `${winner} won either way`

    const w = game[`${winSide}_owner_today_wins`] ?? 0
    if (
      winner &&
      !claimedOwnerDays.has(winner) &&
      w > OWNER_DAY_MIN_WINS &&
      !game[`${winSide}_owner_today_losses`]
    ) {
      claimedOwnerDays.add(winner)
      return `${winner} ${w}–0 today`
    }

    const streak = streakFact(game, [winSide])
    if (streak) return streak

    if (move && moveFree && move.kind === 'even') {
      claimedPairs.add(pairKey(move))
      return `${move.owner} tied ${move.past}`
    }

    const prices = priceGap(game)
    if (prices && prices[winSide] < prices[other(winSide)]) {
      const lose = other(winSide)
      return `$${prices[winSide]} ${game[`${winSide}_team_tricode`]} beat $${prices[lose]} ${game[`${lose}_team_tricode`]}`
    }

    return fallsBack(game) ? arena(game) : null
  }

  /** The longer unbeaten week of the given sides' teams, if either is long enough. */
  function streakFact(game: TodayGame, sides: Side[]): string | null {
    const best = sides
      .map((s) => teamByTricode.get(game[`${s}_team_tricode`]))
      .filter((t): t is TeamRow => !!t && t.losses_last7 === 0 && t.wins_last7 >= STREAK_MIN_WINS)
      .sort((x, y) => y.wins_last7 - x.wins_last7)[0]
    return best ? `${best.abbreviation} ${best.wins_last7}–0 this week` : null
  }

  /** Both teams' draft prices, when they're far enough apart for a win by the cheap one to be an upset. */
  function priceGap(game: TodayGame): Record<Side, number> | null {
    const away = teamByTricode.get(game.away_team_tricode)?.auction_price
    const home = teamByTricode.get(game.home_team_tricode)?.auction_price
    if (away == null || home == null) return null
    const [lo, hi] = [Math.min(away, home), Math.max(away, home)]
    if (hi < lo * PRICE_RATIO || hi - lo < PRICE_MIN_GAP) return null
    return { away: Math.round(away), home: Math.round(home) }
  }
}
