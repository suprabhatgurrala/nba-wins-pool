import { onScopeDispose, type Ref } from 'vue'
import type { TodayGame } from '@/types/leaderboard'
import { parseUTCTimestamp } from '@/utils/time'

/** While a game is live or about to start. The server polls the NBA every 10 seconds then. */
export const LIVE_REFRESH_MS = 30_000
/** The rest of the time, matching how often the server polls the NBA. */
export const IDLE_REFRESH_MS = 5 * 60_000
/** Refresh at the live pace from this long before tip-off... */
const TIPOFF_LEAD_MS = 5 * 60_000
/** ...until this long after it, for games that start late. */
const LATE_TIPOFF_MS = 3 * 60 * 60_000
/** How often to check whether a refresh is due. */
const TICK_MS = 5_000

/** How old the day's games may get before they're refetched. */
export function refreshInterval(games: TodayGame[] | null, now: number): number {
  const active = games?.some((g) => {
    if (g.status === 2) return true
    if (g.status !== 1) return false
    const tipoff = parseUTCTimestamp(g.game_time)?.getTime()
    return tipoff != null && now >= tipoff - TIPOFF_LEAD_MS && now <= tipoff + LATE_TIPOFF_MS
  })
  return active ? LIVE_REFRESH_MS : IDLE_REFRESH_MS
}

/**
 * Keeps live data current while the page is visible, and catches up as soon as it is shown again,
 * e.g. when a phone reopens the site from its home screen. Nothing is fetched while it's hidden.
 *
 * `refresh` resolves to whether it worked; a failure is retried at the live pace.
 * Call `markLoaded` after any other load of the same data, so it isn't fetched again right away.
 */
export function useLiveRefresh(options: {
  games: Ref<TodayGame[] | null>
  enabled: Ref<boolean>
  refresh: () => Promise<boolean>
}) {
  let loadedAt = Date.now()
  let failed = false
  let busy = false

  function markLoaded() {
    loadedAt = Date.now()
    failed = false
  }

  async function refreshIfOlderThan(maxAge: number) {
    if (busy || !options.enabled.value || document.visibilityState !== 'visible') return
    if (Date.now() - loadedAt < maxAge) return
    busy = true
    try {
      failed = !(await options.refresh())
    } finally {
      loadedAt = Date.now()
      busy = false
    }
  }

  const onTick = () =>
    refreshIfOlderThan(failed ? LIVE_REFRESH_MS : refreshInterval(options.games.value, Date.now()))
  const onReturn = () => refreshIfOlderThan(LIVE_REFRESH_MS)

  const timer = setInterval(onTick, TICK_MS)
  document.addEventListener('visibilitychange', onReturn)
  window.addEventListener('pageshow', onReturn)
  window.addEventListener('online', onReturn)
  onScopeDispose(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onReturn)
    window.removeEventListener('pageshow', onReturn)
    window.removeEventListener('online', onReturn)
  })

  return { markLoaded }
}
