/**
 * Settings remembered in this browser (localStorage), so they survive reloads and visits. Nothing
 * here leaves the browser; another device or browser starts fresh.
 */
import { computed, type WritableComputedRef } from 'vue'
import { useLocalStorage } from '@vueuse/core'

/** Every key starts `wp.`, leaving room for other sports' pools beside these. */
const KEY = 'wp'

/**
 * The keys before the rename (`nwp.*`) only ever held defaults (nothing could opt a browser in to
 * the new design then), so they're dropped rather than moved. Safe to delete after a release or two.
 */
if (typeof localStorage !== 'undefined') {
  for (const key of Object.keys(localStorage))
    if (key.startsWith('nwp.')) localStorage.removeItem(key)
}

/** Starred pools, by slug. */
export const starredSlugs = useLocalStorage<string[]>(`${KEY}.starredPools`, [])

/** The home pool, by slug: opening the site lands here. Only a starred pool can be home. */
export const homePoolSlug = useLocalStorage<string | null>(`${KEY}.homePool`, null)

/** The line charts that can name their lines at the right end. */
export type LabelledChart = 'winProbability' | 'winsRace'
/** Chart views that are off by default: Win Probability's area and the Wins Race's last place. */
export type ExtraView = 'winProbabilityArea' | 'winsRaceLast'

/**
 * View toggles, one stored object for all pages. Add a toggle here with its default; a browser that
 * saved the object before the toggle existed gets the default.
 */
const SETTINGS = {
  /** The leaderboard shows the changes on Sim and Win % (its +/- button). */
  showChanges: false,
  /** Line labels switched on or off by chart; one not here follows the screen (`useLineLabels`). */
  lineLabels: {} as Partial<Record<LabelledChart, boolean>>,
  /** Chart views left out of the Stats tab's selectors unless turned on. */
  extraViews: [] as ExtraView[],
  /** The new design has told this browser, once, that it can switch back from the menu. */
  seenDesignTip: false,
  /** The classic season page's "Try the new design" banner was closed. */
  hideDesignBanner: false,
}
type Settings = typeof SETTINGS
export const settings = useLocalStorage<Settings>(`${KEY}.settings`, SETTINGS, {
  mergeDefaults: true,
})

/** One setting as a ref, for `v-model` or a toggle button. */
export function setting<K extends keyof Settings>(key: K): WritableComputedRef<Settings[K]> {
  return computed({
    get: () => settings.value[key],
    set: (v) => (settings.value = { ...settings.value, [key]: v }),
  })
}

export const showChanges = setting('showChanges')
export const lineLabels = setting('lineLabels')
export const extraViews = setting('extraViews')

/**
 * Pinned game cards: they sort to the front of the games strip. Pins belong to a pool, since its
 * rosters decide which games matter there. A pool can pin one roster's games by itself
 * (`autoPinRosters`); pinning or unpinning a card is a choice that wins over that for the card. A
 * game only matters around its own day, so a choice lapses after two days, and only the 30 most
 * recent are kept.
 */
interface PinChoice {
  /** The pool, by slug. */
  pool: string
  id: string
  /** Pinned, or unpinned though its roster is auto-pinned. */
  pinned: boolean
  /** When it was chosen, in ms. */
  at: number
}
const PIN_LIFETIME_MS = 2 * 24 * 60 * 60 * 1000
const MAX_PINNED_GAMES = 30
const pins = useLocalStorage<PinChoice[]>(`${KEY}.pins`, [])
// Also drops pins saved before they belonged to a pool
const isFresh = (p: PinChoice) =>
  typeof p.pool === 'string' && typeof p.pinned === 'boolean' && Date.now() - p.at < PIN_LIFETIME_MS
pins.value = pins.value.filter(isFresh)

/** Per pool (by slug), the roster whose games pin themselves. */
export const autoPinRosters = useLocalStorage<Record<string, string>>(`${KEY}.autoPin`, {})

/** The card's own choice in this pool, or undefined when it has none. */
export function pinChoice(pool: string, gameId: string): boolean | undefined {
  return pins.value.find((p) => p.pool === pool && p.id === gameId && isFresh(p))?.pinned
}

/**
 * Record a card's choice. One that matches what auto-pin would do anyway (`auto`) is dropped, so a
 * card follows auto-pin again once it is put back.
 */
export function setPinChoice(pool: string, gameId: string, pinned: boolean, auto: boolean) {
  const kept = pins.value.filter((p) => isFresh(p) && !(p.pool === pool && p.id === gameId))
  if (pinned !== auto) kept.push({ pool, id: gameId, pinned, at: Date.now() })
  pins.value = kept.slice(-MAX_PINNED_GAMES)
}

/**
 * Which design this browser shows at the pool addresses: the redesign ('new') once it has opted in,
 * the classic pages otherwise. Both answer the same addresses, so links and previews are the same.
 */
export type Design = 'new' | 'classic'
const DESIGN_KEY = `${KEY}.design`

/** This browser's design, read once at startup to pick the pool routes. */
export function readDesign(): Design {
  return localStorage.getItem(DESIGN_KEY) === 'new' ? 'new' : 'classic'
}

/** Switch this browser's design and load `path` (this page by default) in it. */
export function switchDesign(
  design: Design,
  path = window.location.pathname + window.location.search,
) {
  localStorage.setItem(DESIGN_KEY, design)
  window.location.assign(path)
}

/**
 * Forget what the redesign remembers in this browser (starred and home pools, pinned and auto-pinned
 * games, settings), then reload. The design choice is kept, so the page stays in the new design.
 */
export function resetSettings() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(`${KEY}.`) && key !== DESIGN_KEY) localStorage.removeItem(key)
  }
  window.location.reload()
}
