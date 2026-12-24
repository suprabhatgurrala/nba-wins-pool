import { ref } from 'vue'
import type { TodayGame, TodayGamesResponse } from '@/types/leaderboard'

/** The last response for each date fetched, so the game page can open with what a list already loaded. */
const loadedDays = new Map<string, TodayGamesResponse>()
const dayKey = (slug: string, season: string, date: string) => `${slug}/${season}/${date}`

export function useTodayGames() {
  const games = ref<TodayGame[] | null>(null)
  const gamesDate = ref<string | null>(null)
  const scoreboardDate = ref<string | null>(null)
  const gameDates = ref<string[]>([])
  const error = ref<string | null>(null)
  const loading = ref<boolean>(false)

  function setTodayGames(data: TodayGamesResponse) {
    if (data.game_dates?.length) gameDates.value = data.game_dates
    games.value = data.games
    gamesDate.value = data.date
    scoreboardDate.value = data.scoreboard_date
  }

  /** Show a date's games as last loaded, without fetching; none if they weren't. */
  function showLoadedDay(slug: string, season: string, date: string) {
    const data = loadedDays.get(dayKey(slug, season, date))
    if (data) return setTodayGames(data)
    games.value = null
    gamesDate.value = null
  }

  let latest = 0
  async function fetchGamesForDate(slug: string, season: string, date: string) {
    // Stepping through dates quickly: only the last one asked for is shown
    const request = ++latest
    loading.value = true
    error.value = null
    try {
      const url = `/api/pools/slug/${encodeURIComponent(slug)}/seasons/${encodeURIComponent(season)}/games?date=${encodeURIComponent(date)}`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: TodayGamesResponse = await res.json()
      loadedDays.set(dayKey(slug, season, data.date ?? date), data)
      if (request === latest) setTodayGames(data)
    } catch (e: any) {
      console.error('Error fetching games:', e)
      if (request === latest) error.value = e?.message || 'Failed to fetch games'
    } finally {
      if (request === latest) loading.value = false
    }
  }

  function offsetDate(dateStr: string, days: number): string {
    const d = new Date(dateStr + 'T12:00:00')
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
  }

  async function goToPrevDay(slug: string, season: string) {
    if (!gamesDate.value) return
    await fetchGamesForDate(slug, season, offsetDate(gamesDate.value, -1))
  }

  async function goToNextDay(slug: string, season: string) {
    if (!gamesDate.value) return
    await fetchGamesForDate(slug, season, offsetDate(gamesDate.value, 1))
  }

  function isOnScoreboardDate(): boolean {
    return gamesDate.value === scoreboardDate.value
  }

  return {
    games,
    gamesDate,
    scoreboardDate,
    gameDates,
    error,
    loading,
    setTodayGames,
    showLoadedDay,
    fetchGamesForDate,
    goToPrevDay,
    goToNextDay,
    isOnScoreboardDate,
  }
}
