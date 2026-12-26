import { ref } from 'vue'
import type { SeasonLive, SeasonPage } from '@/types/pool'

export function useSeasonPage() {
  const page = ref<SeasonPage | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(true)

  let latest = 0
  async function fetchSeasonPage(slug: string, season: string) {
    // Switching quickly: only the last pool or season asked for is shown
    const request = ++latest
    loading.value = true
    error.value = null
    try {
      const res = await fetch(
        `/api/pools/slug/${encodeURIComponent(slug)}/seasons/${encodeURIComponent(season)}`,
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: SeasonPage = await res.json()
      if (request === latest) page.value = data
    } catch (e: any) {
      console.error('Error fetching season:', e)
      if (request === latest) error.value = e?.message || 'Failed to fetch season'
    } finally {
      if (request === latest) loading.value = false
    }
  }

  return { page, error, loading, fetchSeasonPage }
}

/** Give up on a hung background refresh, e.g. one cut off when a phone went to sleep, so the next can run. */
const BACKGROUND_TIMEOUT_MS = 20_000

export function useSeasonLive() {
  const error = ref<string | null>(null)
  const loading = ref(false)

  /**
   * Standings, wins race and the day's games; resolves to null when the request fails.
   * A `background` refresh leaves `loading` alone and doesn't report failures, so what's on screen stays.
   */
  async function fetchSeasonLive(
    slug: string,
    season: string,
    { background = false } = {},
  ): Promise<SeasonLive | null> {
    if (!background) {
      loading.value = true
      error.value = null
    }
    try {
      const url = `/api/pools/slug/${encodeURIComponent(slug)}/seasons/${encodeURIComponent(season)}/live`
      const res = await fetch(
        url,
        background ? { signal: AbortSignal.timeout(BACKGROUND_TIMEOUT_MS) } : undefined,
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: SeasonLive = await res.json()
      error.value = null
      return data
    } catch (e: any) {
      console.error('Error fetching live season data:', e)
      if (!background) error.value = e?.message || 'Failed to fetch standings'
      return null
    } finally {
      if (!background) loading.value = false
    }
  }

  return { error, loading, fetchSeasonLive }
}
