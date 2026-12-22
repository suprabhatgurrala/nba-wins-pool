/**
 * The v2 style catalog: the classes and colors shared across pages, so every card, line and grey is
 * the same everywhere.
 *
 * Text: white (`text-surface-0`) for values and names; `text-surface-400` for labels, sub text,
 * headers and icons; `text-surface-500` only to de-emphasise (a loser's score, an unselected chip).
 * Lines: 2px card borders and 1px dividers in `--p-content-border-color`; 1px `border-surface-700`
 * on controls (chips, buttons, segmented controls) over `bg-surface-900/50`.
 * Hover: rows `hover:bg-surface-800/50`, buttons `hover:bg-surface-800`, text to white.
 * Small-caps labels: `text-[11px] font-semibold uppercase tracking-wide text-surface-400` (10px in
 * dense tables). Card header icons: `text-surface-400` at the header's own size.
 */

/** Every card: a 2px border, rounded, clipping its content. */
export const cardClass =
  'border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]'

/**
 * A small tile inside a card or a strip (a game, a headline number, a highlight): the cards' 2px line on
 * the plain card background. `tileBase` leaves out the line's color, for tiles that change it (a live game).
 */
export const tileBase = 'rounded-xl border-2 bg-[var(--p-card-background)]'
export const tileClass = `${tileBase} border-[var(--p-content-border-color)]`

/**
 * A tile that links somewhere hovers like the pools list: its line turns the primary green, and with
 * `group` on the tile, an arrow marked `tileArrow` slides right and turns green too.
 */
export const tileLinkHover = 'transition-colors hover:border-primary'
export const tileArrow = 'transition-transform group-hover:translate-x-1 group-hover:text-primary'

/** Card padding: none in the body, the header inset to line up with the rows. */
export const cardPt = { body: 'p-0', header: 'px-4 pt-3' }

/** A card whose content fills its grid row, so cards side by side end level. */
export const fillPt = { root: 'h-full', body: 'p-0 h-full', content: 'h-full' }

/** A small-caps label: a section in a card, a table's column heads, a tile's caption. */
export const labelClass = 'text-[11px] font-semibold uppercase tracking-wide text-surface-400'

/**
 * A toggle chip (the roster filter, the menu's star and home): outlined grey when off, green when on.
 * Add the layout (`flex items-center gap-…`) where it's used.
 */
export const chipClass = (on: boolean) => [
  'h-[30px] rounded-lg border px-2.5 text-xs font-medium transition-colors',
  on
    ? 'border-primary/50 bg-primary/10 text-primary'
    : 'border-surface-700 bg-surface-800 text-surface-400 hover:border-surface-500 hover:text-surface-0',
]

/** A roster or team with no colour of its own (zinc 500). */
export const NEUTRAL_COLOR = '#71717a'
