import { onUnmounted, ref, watch, type Ref } from 'vue'
import type { TodayGame } from '@/types/leaderboard'
import type { BoxScore } from '@/types/boxScore'

/** Live games refresh this often while the page is visible; upcoming ones check for the injury report. */
const LIVE_REFRESH_MS = 30_000
const UPCOMING_REFRESH_MS = 120_000

/**
 * The box score for `game`, or null when the NBA has none yet (the endpoint answers 404 until
 * shortly before tip-off). Live games refresh every 30 seconds, upcoming ones every 2 minutes.
 */
export function useBoxScore(game: Ref<TodayGame | null>) {
  const box = ref<BoxScore | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function load(g: TodayGame) {
    // On a slow connection another game can be open by the time this one answers
    const current = () => game.value?.game_id === g.game_id
    if (box.value?.game_id !== g.game_id) box.value = null
    loading.value = !box.value
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(g.game_id)}/boxscore`)
      if (!current()) return
      if (res.status === 404) {
        box.value = null
        error.value = null
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: BoxScore = await res.json()
      if (!current()) return
      box.value = data
      error.value = null
    } catch (e: any) {
      if (current()) error.value = e?.message || 'Failed to load the box score'
    } finally {
      if (current()) loading.value = false
    }
  }

  watch(
    game,
    (g, prev) => {
      if (
        g &&
        (g.game_id !== prev?.game_id ||
          g.status !== prev?.status ||
          g.home_score !== prev?.home_score)
      )
        load(g)
    },
    { immediate: true },
  )
  const visible = () => document.visibilityState === 'visible'
  const liveTimer = setInterval(() => {
    const g = game.value
    if (g?.status === 2 && visible()) load(g)
  }, LIVE_REFRESH_MS)
  const upcomingTimer = setInterval(() => {
    const g = game.value
    if (g?.status === 1 && visible()) load(g)
  }, UPCOMING_REFRESH_MS)
  onUnmounted(() => {
    clearInterval(liveTimer)
    clearInterval(upcomingTimer)
  })

  return { box, loading, error }
}
