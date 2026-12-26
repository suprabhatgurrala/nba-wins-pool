/**
 * The pool shell loads the season once and shares it with every tab through provide/inject.
 * Season and range live in the URL (`?season=`, `?range=`), so links reproduce the view.
 */
import { computed, inject, onUnmounted, provide, ref, watch, type InjectionKey } from 'vue'
import { useDocumentVisibility } from '@vueuse/core'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import { useLiveRefresh } from '@/composables/useLiveRefresh'
import { useSeasonLive, useSeasonPage } from '@/composables/useSeasonPage'
import { useLeaderboard } from '@/composables/useLeaderboard'
import { useWinsRaceData } from '@/composables/useWinsRaceData'
import { useTodayGames } from '@/composables/useTodayGames'
import { useWinProbabilityHistory } from '@/composables/useWinProbabilityHistory'
import { getCurrentSeason } from '@/utils/season'
import { DEFAULT_CHART_RANGE, DEFAULT_RANGE, parseRange, type Range } from '@/v2/utils/range'
import { rankedRosters, rosterColors } from '@/v2/utils/insights'
import { NEUTRAL_COLOR } from '@/v2/utils/ui'

/** The simulation runs hourly, so Win % history older than this is refetched when the tab is shown again. */
const WIN_PROBABILITY_MAX_AGE_MS = 60 * 60 * 1000

function createPoolContext() {
  const route = useRoute()
  const router = useRouter()

  const slug = computed(() => String(route.params.slug ?? ''))
  const currentSeason = getCurrentSeason()
  const season = computed(() => (route.query.season as string) || currentSeason)
  const isCurrentSeason = computed(() => season.value === currentSeason)
  /** A past season is over, so its views look back over all of it; the current one starts at 1D. */
  const defaultRange = computed<Range>(() => (isCurrentSeason.value ? DEFAULT_RANGE : 'all'))
  const range = computed<Range>(() => parseRange(route.query.range, defaultRange.value))

  /** Change query state without adding history entries; defaults are dropped to keep links short. */
  function setQuery(changes: { season?: string; range?: Range }) {
    const query = { ...route.query }
    if (changes.season !== undefined) {
      if (changes.season === currentSeason) delete query.season
      else query.season = changes.season
    }
    if (changes.range !== undefined) {
      if (changes.range === defaultRange.value) delete query.range
      else query.range = changes.range
    }
    router.replace({ query })
  }

  const { page, error: pageError, loading: pageLoading, fetchSeasonPage } = useSeasonPage()
  const { error: liveError, loading: liveLoading, fetchSeasonLive } = useSeasonLive()
  const leaderboard = useLeaderboard()
  const { winsRaceData, setWinsRaceData } = useWinsRaceData()
  const todayGames = useTodayGames()
  const winProbability = useWinProbabilityHistory()

  const liveLoaded = ref(false)
  async function loadLive(sl: string, s: string, { background = false } = {}) {
    const data = await fetchSeasonLive(sl, s, { background })
    if (!data || slug.value !== sl || season.value !== s) return false
    leaderboard.setLeaderboard(data.leaderboard)
    setWinsRaceData(data.wins_race)
    todayGames.setTodayGames(data.today_games)
    liveLoaded.value = true
    markLoaded()
    return true
  }
  const { markLoaded } = useLiveRefresh({
    games: todayGames.games,
    enabled: computed(() => !!slug.value && isCurrentSeason.value),
    refresh: async () => {
      loadWinProbability()
      return loadLive(slug.value, season.value, { background: true })
    },
  })

  watch(
    [slug, season],
    ([sl, s], [prevSlug]) => {
      if (!sl) return
      // Another pool's details mustn't stand in for this one's (the menu edits what's loaded)
      if (sl !== prevSlug) page.value = null
      liveLoaded.value = false
      fetchSeasonPage(sl, s)
      loadLive(sl, s)
    },
    { immediate: true },
  )

  /**
   * Win % history is the largest response and only some tabs chart it, so it loads while one of them
   * is open (see useWinProbability). A new simulation runs hourly, so history over an hour old is
   * refetched when such a tab opens, the browser tab is shown again, or the live data refreshes.
   */
  const winProbabilityUsers = ref(0)
  let winProbabilityFor = ''
  let winProbabilityAt = 0
  function loadWinProbability() {
    if (!slug.value || !winProbabilityUsers.value || document.visibilityState !== 'visible') return
    const key = `${slug.value}/${season.value}`
    const fresh = Date.now() - winProbabilityAt < WIN_PROBABILITY_MAX_AGE_MS
    if (key === winProbabilityFor && fresh) return
    const refresh = key === winProbabilityFor
    winProbabilityFor = key
    winProbabilityAt = Date.now()
    winProbability.fetchHistory(slug.value, season.value, { refresh })
  }
  watch([slug, season, winProbabilityUsers, useDocumentVisibility()], loadWinProbability, {
    immediate: true,
  })

  /** Reload the season page and standings, after an edit from the menu. */
  async function reload() {
    if (!slug.value) return
    await Promise.all([
      fetchSeasonPage(slug.value, season.value),
      loadLive(slug.value, season.value),
    ])
  }

  /**
   * Links within the pool, for this season unless another is given. The current season keeps a bare
   * URL; any other carries `?season=`, so the page opens on the same season.
   */
  const seasonQuery = (s: string): Record<string, string> =>
    s === currentSeason ? {} : { season: s }
  const links = {
    /** A tab: v2-pool-overview, -games, -stats or -pool. */
    tab: (name: string, s: string = season.value) => ({
      name,
      params: { slug: slug.value },
      query: seasonQuery(s),
    }),
    roster: (name: string, s: string = season.value) => ({
      name: 'v2-pool-roster',
      params: { slug: slug.value, name },
      query: seasonQuery(s),
    }),
    /** A game; `query` keeps a list's own filters (the Games tab's date and rosters). */
    game: (gameId: string, query: LocationQueryRaw = seasonQuery(season.value)) => ({
      name: 'v2-pool-game',
      params: { slug: slug.value, gameId },
      query,
    }),
  }

  /**
   * Every chart and card colours a roster the same: alphabetically among the season's rosters, those
   * in the standings and in the Win % history alike, so a roster keeps its colour from tab to tab.
   */
  const rosterNames = computed(() => [
    ...rankedRosters(leaderboard.roster.value ?? []).map((r) => r.name),
    ...(winProbability.history.value?.rosters ?? []).map((r) => r.name),
  ])
  const rosterColorMap = computed(() => rosterColors(rosterNames.value))
  const rosterColor = (name: string | null | undefined) =>
    (name && rosterColorMap.value.get(name)) || NEUTRAL_COLOR

  const activeAuction = computed(
    () =>
      page.value?.auctions.find((a) => a.season === season.value && a.status === 'active') ?? null,
  )

  return {
    slug,
    season,
    currentSeason,
    isCurrentSeason,
    defaultRange,
    range,
    setQuery,
    page,
    pageError,
    pageLoading,
    liveError,
    liveLoading,
    liveLoaded,
    leaderboard,
    winsRaceData,
    todayGames,
    winProbability,
    activeAuction,
    reload,
    winProbabilityUsers,
    links,
    rosterNames,
    rosterColor,
  }
}

type PoolContext = ReturnType<typeof createPoolContext>

const KEY: InjectionKey<PoolContext> = Symbol('v2-pool')

export function providePoolContext(): PoolContext {
  const ctx = createPoolContext()
  provide(KEY, ctx)
  return ctx
}

export function usePoolContext(): PoolContext {
  const ctx = inject(KEY)
  if (!ctx) throw new Error('usePoolContext must be used inside the v2 pool shell')
  return ctx
}

/**
 * A chart's own range picker: it starts on 30D, or on All for a finished season, and goes back to
 * that when the season switches between the two.
 */
export function useChartRange() {
  const { isCurrentSeason } = usePoolContext()
  const start = computed<Range>(() => (isCurrentSeason.value ? DEFAULT_CHART_RANGE : 'all'))
  const range = ref<Range>(start.value)
  watch(start, (r) => (range.value = r))
  return range
}

/** The pool's Win % history, loaded while the calling tab is open. */
export function useWinProbability() {
  const { winProbability, winProbabilityUsers } = usePoolContext()
  winProbabilityUsers.value++
  onUnmounted(() => winProbabilityUsers.value--)
  return winProbability
}
