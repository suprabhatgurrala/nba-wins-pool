import { ref } from 'vue'
import type { WinProbabilityHistory } from '@/types/winProbabilityHistory'

export function useWinProbabilityHistory() {
  const history = ref<WinProbabilityHistory | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(false)
  let loadedFor: string | null = null

  /**
   * Fetch a pool season's win probability history; repeat calls for the loaded season do nothing,
   * unless `refresh` is set, which refetches it while keeping the loaded history on screen.
   */
  async function fetchHistory(slug: string, season: string, { refresh = false } = {}) {
    const key = `${slug}/${season}`
    if (loadedFor === key && !refresh) return
    if (loadedFor !== key) history.value = null
    loadedFor = key
    loading.value = true
    error.value = null
    try {
      const url = `/api/pools/slug/${encodeURIComponent(slug)}/seasons/${encodeURIComponent(season)}/win-probability-history`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: WinProbabilityHistory = await res.json()
      if (loadedFor === key) history.value = data
    } catch (e: any) {
      console.error('Error fetching win probability history:', e)
      // A failed refresh keeps the history that's already on screen
      if (loadedFor !== key || history.value) return
      error.value = e?.message || 'Failed to fetch win probability history'
      loadedFor = null
    } finally {
      if (loadedFor === key || loadedFor === null) loading.value = false
    }
  }

  return { history, error, loading, fetchHistory }
}
