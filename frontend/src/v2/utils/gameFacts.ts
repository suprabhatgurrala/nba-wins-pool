/**
 * One line of pool context per game card. Each card takes the first fact in RULES (below) that
 * applies and that no earlier card has told:
 *
 * Upcoming or live                    Final
 * 1. "CHA win: Zahra passes Josiah"   1. "Zahra passed Josiah"
 * 2. "Rishi wins either way"          2. "Rishi won either way"
 * 3. "Ejnar going for 3–0"            3. "Ejnar 3–0 today"
 * 4. "LAL 4–0 this week"              4. "LAL 4–0 this week"
 * 5. "CHA win: Zahra ties Josiah"     5. "Zahra tied Josiah"
 *                                     6. "$3 DAL beat $46 CHI"
 *
 * To add one, write a Rule and put it in RULES where it ranks. Games that won't show a fact must be
 * skipped, so they don't use one up.
 */
import type { RosterRow, TeamRow, TodayGame } from '@/types/leaderboard'
import { winnerSide } from './gameCards'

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

interface Fact {
  text: string
  /** Told on one card only: the first game with a fact under this key gets it. */
  once?: string
}

/** What a rule has to say about a game, best first; empty when it doesn't apply. */
interface Rule {
  pending?: (game: TodayGame) => Fact[]
  final?: (game: TodayGame, winSide: Side) => Fact[]
}

export function gameFacts(
  games: TodayGame[],
  roster: RosterRow[],
  teams: TeamRow[],
  /** `skip`: games whose card won't show a fact; they still count towards what can happen today. */
  { skip }: { skip?: (game: TodayGame) => boolean } = {},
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

  /** One key for both owners in either order, so passing and tying share it. */
  const pairKey = (m: Move) => `pair:${[m.owner, m.past].sort().join('|')}`

  const moveRule = (kind: Move['kind'], verb: string, pastVerb: string): Rule => ({
    pending: (game) =>
      SIDES.map((side) => ({ side, move: pendingMove(game, side) }))
        .filter((m): m is { side: Side; move: Move } => m.move?.kind === kind)
        .sort((x, y) => y.move.pastWins - x.move.pastWins)
        .map(({ side, move }) => ({
          text: `${game[`${side}_team_tricode`]} win: ${move.owner} ${verb} ${move.past}`,
          once: pairKey(move),
        })),
    final: (game, winSide) => {
      const move = finalMove(game, winSide)
      if (move?.kind !== kind) return []
      return [{ text: `${move.owner} ${pastVerb} ${move.past}`, once: pairKey(move) }]
    },
  })

  /** One owner has both teams. */
  const sameOwner = (game: TodayGame, verb: string): Fact[] => {
    const away = owner(game, 'away')
    return away && away === owner(game, 'home') ? [{ text: `${away} ${verb} either way` }] : []
  }

  /** The side's owner and their wins today, when they have at least `min` and no losses. */
  const perfectDay = (
    game: TodayGame,
    side: Side,
    min: number,
    text: (owner: string, wins: number) => string,
  ): Fact[] => {
    const o = owner(game, side)
    const w = game[`${side}_owner_today_wins`] ?? 0
    if (!o || w < min || game[`${side}_owner_today_losses`]) return []
    return [{ text: text(o, w), once: `day:${o}` }]
  }

  /** Every fact, most important first. */
  const RULES: Rule[] = [
    moveRule('past', 'passes', 'passed'),
    {
      pending: (game) => sameOwner(game, 'wins'),
      final: (game) => sameOwner(game, 'won'),
    },
    {
      pending: (game) =>
        SIDES.flatMap((side) =>
          perfectDay(game, side, OWNER_DAY_MIN_WINS, (o, w) => `${o} going for ${w + 1}–0`),
        ),
      final: (game, winSide) =>
        perfectDay(game, winSide, OWNER_DAY_MIN_WINS + 1, (o, w) => `${o} ${w}–0 today`),
    },
    {
      pending: (game) => unbeatenWeek(game, SIDES),
      final: (game, winSide) => unbeatenWeek(game, [winSide]),
    },
    moveRule('even', 'ties', 'tied'),
    { final: upset },
  ]

  const told = new Set<string>()
  const facts = new Map<string, string>()
  for (const game of games) {
    if (skip?.(game)) continue
    const winSide = winnerSide(game)
    const fact = RULES.flatMap((rule) =>
      game.status !== 3
        ? (rule.pending?.(game) ?? [])
        : winSide
          ? (rule.final?.(game, winSide) ?? [])
          : [],
    ).find((f) => !f.once || !told.has(f.once))
    if (!fact) continue
    if (fact.once) told.add(fact.once)
    facts.set(game.game_id, fact.text)
  }
  return facts

  /** The longer unbeaten week of the given sides' teams, if either is long enough. */
  function unbeatenWeek(game: TodayGame, sides: Side[]): Fact[] {
    const best = sides
      .map((s) => teamByTricode.get(game[`${s}_team_tricode`]))
      .filter((t): t is TeamRow => !!t && t.losses_last7 === 0 && t.wins_last7 >= STREAK_MIN_WINS)
      .sort((x, y) => y.wins_last7 - x.wins_last7)[0]
    return best ? [{ text: `${best.abbreviation} ${best.wins_last7}–0 this week` }] : []
  }

  /** A win by the much cheaper of two teams, by draft price. */
  function upset(game: TodayGame, winSide: Side): Fact[] {
    const loseSide = other(winSide)
    const won = game[`${winSide}_team_tricode`]
    const lost = game[`${loseSide}_team_tricode`]
    const lo = teamByTricode.get(won)?.auction_price
    const hi = teamByTricode.get(lost)?.auction_price
    if (lo == null || hi == null || hi < lo * PRICE_RATIO || hi - lo < PRICE_MIN_GAP) return []
    return [{ text: `$${Math.round(lo)} ${won} beat $${Math.round(hi)} ${lost}` }]
  }
}
