/**
 * The v2 icons PrimeIcons lacks, each an SVG path on a 24-unit grid drawn with a stroke. Draw them
 * with AppIcon (`<AppIcon :icon="FLAME" />`), which also takes PrimeIcons classes ("pi pi-trophy").
 * The changes icon and its plus/minus version take two colours, so they are their own component:
 * ChangesIcon.
 */

/** A flame: a hot streak. */
export const FLAME =
  'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'

/** A flask: experiments. */
export const FLASK =
  'M9 3h6M10 3v6.5L4.7 18.4A1.75 1.75 0 0 0 6.2 21h11.6a1.75 1.75 0 0 0 1.5-2.6L14 9.5V3M7.2 15h9.6'

/** A line trending up. */
export const TRENDING = 'M3 17l6-6 4 4 8-8M14 7h7v7'

/** Two arrows pulling apart from the middle, as PrimeIcons' diagonal "expand" but level: a margin. */
export const ARROWS_APART = 'M10 12H3M6.5 8.5 3 12l3.5 3.5M14 12h7M17.5 8.5 21 12l-3.5 3.5'

/** A push pin, for pinned games. Draw it `filled` while pinned. */
export const PIN =
  'M12 17v5M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z'

/** A house, for the home pool. Draw it `filled` for the home pool. */
export const HOME = 'M3.75 10.875 12 3.75l8.25 7.125v9.375h-5.625v-5.25h-5.25v5.25H3.75z'

/** Chart views: a pie with a slice pulled out, a filled area, and a line. */
export const PIE = 'M11 4a8 8 0 1 0 9 9h-9zM14.5 2.5a7 7 0 0 1 7 7h-7z'
export const AREA = 'M3 20h18M3 20v-6l5-4 4 3 4-6 5 3v10z'
export const LINES = 'M3 17l5-6 4 4 9-9'

/** The LINES line above a floor: wins ahead of last place. */
export const LINE_OVER_FLOOR = 'M3 20h18M3 15.5l5-6 4 4 9-9'
