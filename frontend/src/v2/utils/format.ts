/** Small text formats shared across the v2 pages. Changes and Win % are in `range.ts`. */

/** A win-loss record: "41-20". */
export const formatRecord = (wins: number, losses: number) => `${wins}-${losses}`

/** A game's win chance, whole percent ("62%"); nothing when there's none. */
export const formatChance = (p: number | null | undefined) =>
  p == null ? '' : `${Math.round(p * 100)}%`

/** A season in short: "2024-25" to "24-25". */
export const shortSeason = (season: string) => season.replace(/^20(\d\d)-(\d\d)$/, '$1-$2')
