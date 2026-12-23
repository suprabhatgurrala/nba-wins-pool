<script setup lang="ts">
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import Drawer from 'primevue/drawer'
import { switchDesign } from '@/v2/utils/prefs'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { RouterLink } from 'vue-router'
import Panel from 'primevue/panel'
import Card from 'primevue/card'
import LeaderboardTable from '@/components/pool/LeaderboardTable.vue'
import TimeAgo from '@/components/common/TimeAgo.vue'
import ProjectionsTable from '@/components/pool/ProjectionsTable.vue'
import TodayGames from '@/components/pool/TodayGames.vue'
import GameDatePicker from '@/components/pool/GameDatePicker.vue'
import WinsRaceChart from '@/components/pool/WinsRaceChart.vue'
import WinProbabilityChart from '@/components/pool/WinProbabilityChart.vue'
import { useWinProbabilityHistory } from '@/composables/useWinProbabilityHistory'
import PlayerAvatar from '@/components/common/PlayerAvatar.vue'
import { useLeaderboard } from '@/composables/useLeaderboard'
import { useTodayGames } from '@/composables/useTodayGames'
import DesignBanner from '@/components/common/DesignBanner.vue'
import TopBanner from '@/components/common/TopBanner.vue'
import SiteHeader from '@/components/common/SiteHeader.vue'
import { useWinsRaceData } from '@/composables/useWinsRaceData'
import { useAuctions } from '@/composables/useAuctions'
import { useLiveRefresh } from '@/composables/useLiveRefresh'
import { useSeasonLive, useSeasonPage } from '@/composables/useSeasonPage'
import { usePools } from '@/composables/usePools'
import { usePool } from '@/composables/usePool'
import { usePoolSeasons } from '@/composables/usePoolSeasons'
import PoolForm from '@/components/pool/PoolForm.vue'
import ManageRostersDialog from '@/components/pool/ManageRostersDialog.vue'
import SeasonSetupChecklist from '@/components/pool/setup/SeasonSetupChecklist.vue'
import AuctionForm from '@/components/pool/AuctionForm.vue'
import SeasonForm, { type SeasonFormData } from '@/components/pool/SeasonForm.vue'
import { getCurrentSeason } from '@/utils/season'
import type { TodayGame } from '@/types/leaderboard'
import type { AuctionCreate, AuctionUpdate, PoolUpdate } from '@/types/pool'
import { isUuid } from '@/utils/ids'
import Message from 'primevue/message'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const {
  roster,
  team,
  lastUpdated: leaderboardLastUpdated,
  simLastUpdated,
  setLeaderboard,
} = useLeaderboard()
const { error: liveError, loading: liveLoading, fetchSeasonLive } = useSeasonLive()

const now = ref(new Date())
const nowInterval = setInterval(() => {
  now.value = new Date()
}, 10_000)

const gameDateLabel = computed(() => {
  if (!todayGamesDate.value) return null
  const d = new Date(todayGamesDate.value + 'T12:00:00') // noon avoids timezone date shifts
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' })
})
onUnmounted(() => clearInterval(nowInterval))

const { winsRaceData, setWinsRaceData } = useWinsRaceData()

const {
  games: todayGames,
  gamesDate: todayGamesDate,
  scoreboardDate: todayScoreboardDate,
  gameDates: todayGameDates,
  error: todayGamesError,
  loading: todayGamesLoading,
  setTodayGames,
  fetchGamesForDate,
  goToPrevDay,
  goToNextDay,
  isOnScoreboardDate,
} = useTodayGames()

const slug = computed(() => (route.params.slug as string) || '')
const { pool: poolById, error: poolError, fetchPoolById } = usePool()
const { createAuction } = useAuctions()

// Everything the page reads from the database for the selected season
const { page, error: pageError, loading: pageLoading, fetchSeasonPage } = useSeasonPage()
const pool = computed(() => page.value?.pool ?? null)
const overview = computed(() => page.value?.overview ?? null)
const rosters = computed(() => page.value?.rosters ?? [])
const auctions = computed(() => page.value?.auctions ?? [])
const poolSeasons = computed(() => page.value?.seasons ?? [])
const season = computed(() => (route.params.season as string) || getCurrentSeason())

const currentSeasonAuction = computed(
  () => auctions.value.find((a) => a.season === season.value) ?? null,
)
const setupDataLoaded = ref(false)
async function loadSeason(sl: string, s: string) {
  setupDataLoaded.value = false
  await Promise.all([
    fetchSeasonPage(sl, s).then(() => {
      // Ignore results from a stale pool/season if the user navigated while loading
      if (slug.value === sl && season.value === s) setupDataLoaded.value = true
    }),
    loadLive(sl, s),
  ])
}
const liveHadNoStandings = ref(false)
/** The live day's games, kept apart from `todayGames`, which may show another date. */
const liveGames = ref<TodayGame[] | null>(null)
let liveDate: string | null = null
async function loadLive(sl: string, s: string, { background = false } = {}) {
  const data = await fetchSeasonLive(sl, s, { background })
  if (!data || slug.value !== sl || season.value !== s) return false
  liveHadNoStandings.value = data.leaderboard === null
  setLeaderboard(data.leaderboard)
  setWinsRaceData(data.wins_race)
  // A background refresh leaves the Games tab on the date being viewed
  if (!background || todayGamesDate.value === liveDate) setTodayGames(data.today_games)
  else todayScoreboardDate.value = data.today_games.scoreboard_date
  liveGames.value = data.today_games.games
  liveDate = data.today_games.date
  markLoaded()
  return true
}
const { markLoaded } = useLiveRefresh({
  games: liveGames,
  enabled: computed(
    () => !!slug.value && !isUuid(slug.value) && season.value === getCurrentSeason(),
  ),
  refresh: () => loadLive(slug.value, season.value, { background: true }),
})
const hasDraftedTeams = computed(() => !!overview.value?.rosters.some((r) => r.slots.length > 0))
const isSettingUp = computed(() => setupDataLoaded.value && !!pool.value && !hasDraftedTeams.value)

async function refreshPage() {
  if (slug.value) await fetchSeasonPage(slug.value, season.value)
}

// Standings are only served once a team is drafted, so fetch them when setup finishes
watch(hasDraftedTeams, (drafted) => {
  if (drafted && liveHadNoStandings.value && slug.value) loadLive(slug.value, season.value)
})

const activeAuction = computed(() =>
  currentSeasonAuction.value?.status === 'active' ? currentSeasonAuction.value : null,
)

async function sharePool() {
  // Append a fresh timestamp so services that cache embeds by the shared URL
  // (Discord in particular) see a "new" URL on each share and re-scrape the
  // preview. Backend ignores the query param.
  const base = `${window.location.origin}${route.fullPath}`
  const sep = base.includes('?') ? '&' : '?'
  const url = `${base}${sep}t=${Date.now()}`
  const title = pool.value?.name || overview.value?.name || 'NBA Wins Pool'

  // Use the native share sheet only on touch devices — on desktop the browser's
  // share popup buries the URL a click deeper than a straight clipboard copy.
  const isTouchDevice = navigator.maxTouchPoints > 0
  if (isTouchDevice && navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch (err: unknown) {
      if ((err as DOMException)?.name === 'AbortError') return
      // fall through to clipboard fallback
    }
  }

  try {
    await navigator.clipboard.writeText(url)
    toast.add({ severity: 'success', summary: 'Link copied', life: 2000 })
  } catch {
    toast.add({ severity: 'error', summary: 'Failed to copy link', life: 3000 })
  }
}

// The new design (beta), offered in the top banner (unless a live draft has it) and in the menu
const newDesignPath = computed(() => `/pools/${route.params.slug}/season/${season.value}`)
const tryNewDesign = () => switchDesign('new', newDesignPath.value)

// Drawer & modals
const showDrawer = ref(false)
const showEditDialog = ref(false)
const editSubmitting = ref(false)
const editError = ref<string | null>(null)
const showCreateAuctionDialog = ref(false)
const createSubmitting = ref(false)
const createError = ref<string | null>(null)
const showCreateSeasonDialog = ref(false)
const createSeasonSubmitting = ref(false)
const createSeasonError = ref<string | null>(null)
const showRosterDialog = ref(false)
// Active tab — synced with ?tab= query param for linkability and refresh persistence
const TAB_VALUES = ['standings', 'projections', 'games'] as const
type Tab = (typeof TAB_VALUES)[number]
const routeTab = route.query.tab
const activeTab = ref<Tab>(TAB_VALUES.includes(routeTab as Tab) ? (routeTab as Tab) : 'standings')
function buildQuery(overrides: Record<string, string | undefined>) {
  const { tab: _t, ...rest } = route.query as Record<string, string>
  const { tab } = { tab: _t, ...overrides }
  return { ...rest, ...(tab ? { tab } : {}) }
}

watch(activeTab, (tab) => {
  router.replace({ query: buildQuery({ tab }) })
})

const {
  history: winProbHistory,
  error: winProbError,
  loading: winProbLoading,
  fetchHistory: fetchWinProbHistory,
} = useWinProbabilityHistory()
// Loaded when the Projections tab opens, and again when a refresh brings in a newer simulation
let winProbFor = ''
let winProbSim: number | null = null
watch(
  [activeTab, slug, season, simLastUpdated],
  ([tab, sl, s, sim]) => {
    if (tab !== 'projections' || !sl || isUuid(sl)) return
    const simAt = sim?.getTime() ?? null
    const sameSeason = winProbFor === `${sl}/${s}`
    const refresh = sameSeason && winProbSim !== null && simAt !== null && simAt !== winProbSim
    winProbFor = `${sl}/${s}`
    winProbSim = sameSeason ? simAt : null
    fetchWinProbHistory(sl, s, { refresh })
  },
  { immediate: true },
)

// Table density state controls internal table scaling (default to 'M' on all devices)
const tableScale = ref<'S' | 'M' | 'L'>('M')
const projTableScale = ref<'S' | 'M' | 'L'>('M')
const importAuctionSubmitting = ref(false)
const importAuctionError = ref<string | null>(null)
const importAuctionMessage = ref<string | null>(null)

// Pools API for update/delete
const { updatePool, deletePool } = usePools()
const { updatePoolSeason, createPoolSeason } = usePoolSeasons()

// Current pool season
const currentPoolSeason = computed(() => poolSeasons.value.find((s) => s.season === season.value))

// Available seasons for import (excluding current season)
const availableSourceSeasons = computed(() =>
  poolSeasons.value.filter((s) => s.season !== season.value),
)

async function handleEditSubmit(payload: { pool: PoolUpdate; rules?: string | null }) {
  if (!pool.value?.id) return
  editSubmitting.value = true
  editError.value = null
  try {
    // Update pool (name, description)
    await updatePool(pool.value.id, payload.pool)

    // Update or create pool season rules if provided
    if (payload.rules !== undefined) {
      try {
        await updatePoolSeason(pool.value.id, season.value, { rules: payload.rules })
      } catch (e: any) {
        // If pool season doesn't exist (404), create it
        const errorMsg = e?.message?.toLowerCase() || ''
        if (errorMsg.includes('404') || errorMsg.includes('not found')) {
          await createPoolSeason(pool.value.id, {
            pool_id: pool.value.id,
            season: season.value,
            rules: payload.rules,
          })
        } else {
          throw e
        }
      }
    }

    await refreshPage()
    showEditDialog.value = false
  } catch (e: any) {
    editError.value = e?.message || 'Failed to update pool'
  } finally {
    editSubmitting.value = false
  }
}

async function handleCreateAuction(payload: AuctionCreate | AuctionUpdate) {
  if (!pool.value?.id) return
  createSubmitting.value = true
  createError.value = null
  try {
    const p = payload as AuctionCreate
    if (!p.pool_id) p.pool_id = pool.value.id
    await createAuction(p)
    await refreshPage()
    showCreateAuctionDialog.value = false
  } catch (e: any) {
    createError.value = e?.message || 'Failed to create auction'
  } finally {
    createSubmitting.value = false
  }
}

async function handleCreateSeason(payload: SeasonFormData) {
  if (!pool.value?.id) return
  createSeasonSubmitting.value = true
  createSeasonError.value = null
  try {
    await createPoolSeason(pool.value.id, {
      pool_id: pool.value.id,
      season: payload.season,
      rules: payload.rules || null,
    })
    // Navigate to the newly created season, which loads it with the updated seasons list
    await router.push({
      name: 'pool-season',
      params: { slug: pool.value.slug, season: payload.season },
    })
    showCreateSeasonDialog.value = false
  } catch (e: any) {
    createSeasonError.value = e?.message || 'Failed to create season'
  } finally {
    createSeasonSubmitting.value = false
  }
}

async function handleImportAuctionRosters() {
  if (!currentSeasonAuction.value?.id) return
  importAuctionSubmitting.value = true
  importAuctionError.value = null
  importAuctionMessage.value = null
  try {
    const res = await fetch('/api/roster-slots/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'auction',
        source_id: currentSeasonAuction.value.id,
      }),
    })
    if (!res.ok) {
      let message = `Failed to import rosters (HTTP ${res.status})`
      try {
        const data = await res.json()
        message = data?.detail || message
      } catch (_) {}
      throw new Error(message)
    }
    const imported = await res.json()
    if (Array.isArray(imported)) {
      const count = imported.length
      importAuctionMessage.value = count
        ? `Imported ${count} roster slot${count === 1 ? '' : 's'} from auction.`
        : 'No new roster slots were added.'
    } else {
      importAuctionMessage.value = 'Imported roster slots from auction.'
    }
    // Refresh rosters and the standings, which depend on roster slots
    if (slug.value) await Promise.all([refreshPage(), loadLive(slug.value, season.value)])
  } catch (e: any) {
    importAuctionError.value = e?.message || 'Failed to import rosters from auction'
  } finally {
    importAuctionSubmitting.value = false
  }
}

async function openRosterDialog() {
  showRosterDialog.value = true
  await refreshPage()
}

// Canonicalize a pool id in the URL to the pool's slug; the season then loads by slug
async function redirectIdToSlug() {
  if (!isUuid(slug.value)) return
  await fetchPoolById(slug.value)
  if (!poolById.value) return
  await router.replace({
    name: 'pool-season',
    params: { slug: poolById.value.slug, season: route.params.season },
  })
}

// Redirect to NotFound when backend signals missing resources
watch([poolError, pageError], (errors) => {
  if (errors.some((err) => err && String(err).includes('HTTP 404'))) {
    router.replace({ name: 'not-found' })
  }
})

onMounted(() => {
  redirectIdToSlug()
})

watch(
  [slug, season],
  ([sl, s]) => {
    if (sl && !isUuid(sl)) loadSeason(sl, s)
  },
  { immediate: true },
)
</script>

<template>
  <SiteHeader>
    <template v-if="activeAuction" #top>
      <TopBanner :to="`/auctions/${activeAuction.id}`" />
    </template>
    <template v-else #top>
      <DesignBanner
        :path="newDesignPath"
        closed-detail="You can still try the new design (beta) from the menu (☰) at the top right."
      />
    </template>
    <template #left>
      <Button
        icon="pi pi-home"
        variant="outlined"
        severity="secondary"
        @click="router.push({ name: 'pools' })"
        aria-label="Browse pools"
      />
    </template>
    <template #right>
      <Button
        icon="pi pi-bars"
        variant="outlined"
        severity="secondary"
        @click="showDrawer = true"
        aria-label="Menu"
      />
    </template>
  </SiteHeader>
  <main>
    <!-- Pool name and season -->
    <div class="flex flex-col items-center pb-2">
      <RouterLink
        v-if="pool"
        :to="{ name: 'pool', params: { slug: pool.slug } }"
        class="text-3xl font-extrabold text-center hover:text-primary transition-colors"
      >
        {{ overview?.name || pool?.name }}
      </RouterLink>
      <p v-else-if="pageError">{{ pageError }}</p>
      <p v-else>Loading pool overview...</p>
      <p class="text-xl font-medium text-surface-400 italic text-center">{{ season }}</p>
    </div>

    <!-- Main content -->
    <AdaptiveWidth max="64rem" class="flex flex-col px-4 gap-4">
      <SeasonSetupChecklist
        v-if="isSettingUp && pool"
        :key="season"
        :pool="pool"
        :season="season"
        :pool-season="currentPoolSeason ?? null"
        :previous-seasons="availableSourceSeasons"
        :rosters="rosters"
        :auction="currentSeasonAuction"
        :importing-rosters="importAuctionSubmitting"
        @changed="refreshPage"
        @import-rosters="handleImportAuctionRosters"
      />
      <p v-else-if="!setupDataLoaded && !pageError" class="py-8 text-center text-surface-400">
        Loading...
      </p>
      <template v-else>
        <!-- Tab switcher -->
        <div class="flex border-b border-[var(--p-content-border-color)]">
          <button
            class="px-2 sm:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors sm:flex-none flex-1"
            :class="
              activeTab === 'standings'
                ? 'border-primary text-primary'
                : 'border-transparent text-surface-400 hover:text-surface-200'
            "
            @click="activeTab = 'standings'"
          >
            <i class="pi pi-trophy mr-1.5 max-[359px]:hidden!"></i>Standings
          </button>
          <button
            class="px-2 sm:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors sm:flex-none flex-1"
            :class="
              activeTab === 'projections'
                ? 'border-primary text-primary'
                : 'border-transparent text-surface-400 hover:text-surface-200'
            "
            @click="activeTab = 'projections'"
          >
            <i class="pi pi-chart-bar mr-1.5 max-[359px]:hidden!"></i>Projections
          </button>
          <button
            class="px-2 sm:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors flex items-center justify-center gap-1.5 sm:flex-none flex-1"
            :class="
              activeTab === 'games'
                ? 'border-primary text-primary'
                : 'border-transparent text-surface-400 hover:text-surface-200'
            "
            @click="activeTab = 'games'"
          >
            <i class="pi pi-calendar max-[359px]:hidden!"></i>Games
            <span
              v-if="todayGames && todayGames.length > 0"
              class="text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-full"
              >{{ todayGames.length }}</span
            >
          </button>
        </div>

        <!-- Standings tab -->
        <template v-if="activeTab === 'standings'">
          <!-- Leaderboard -->
          <Card
            class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
            :pt="{ body: 'p-0', header: 'px-4 pt-3' }"
          >
            <template #header>
              <div class="flex items-center justify-between">
                <div class="flex flex-col gap-0.5">
                  <div class="flex items-center gap-2">
                    <i class="pi pi-trophy"></i>
                    <p class="text-sm font-semibold">Leaderboard</p>
                  </div>
                  <p v-if="leaderboardLastUpdated" class="flex gap-1 text-xs text-surface-400">
                    <span class="shrink-0">Updated</span>
                    <TimeAgo :date="leaderboardLastUpdated" :now="now" />
                  </p>
                </div>
                <div v-if="roster && team && roster.length > 0" class="flex gap-1">
                  <Button
                    label="S"
                    size="small"
                    variant="outlined"
                    :severity="tableScale === 'S' ? 'primary' : 'secondary'"
                    @click="tableScale = 'S'"
                    class="w-8 h-8 p-0"
                  />
                  <Button
                    label="M"
                    size="small"
                    variant="outlined"
                    :severity="tableScale === 'M' ? 'primary' : 'secondary'"
                    @click="tableScale = 'M'"
                    class="w-8 h-8 p-0"
                  />
                  <Button
                    label="L"
                    size="small"
                    variant="outlined"
                    :severity="tableScale === 'L' ? 'primary' : 'secondary'"
                    @click="tableScale = 'L'"
                    class="w-8 h-8 p-0"
                  />
                </div>
              </div>
            </template>
            <template #content>
              <div v-if="liveError" class="text-sm text-red-500 p-4">⚠️ {{ liveError }}</div>
              <div v-else-if="liveLoading" class="py-8 text-center text-surface-400">
                <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
                <p class="text-sm">Loading leaderboard...</p>
              </div>
              <div v-else-if="roster && team">
                <LeaderboardTable
                  :roster="roster"
                  :team="team"
                  :density="tableScale"
                  maxHeight="calc(50vh - 4rem)"
                />
              </div>
              <div v-else class="p-4 text-surface-400">
                <p class="text-sm">No data available</p>
              </div>
            </template>
          </Card>

          <!-- Wins race chart -->
          <Card
            class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
            :pt="{ body: 'p-0', header: 'px-4 pt-3' }"
          >
            <template #header>
              <div class="flex items-center gap-2">
                <i class="pi pi-chart-line"></i>
                <p class="text-sm font-semibold">Wins Race</p>
              </div>
            </template>
            <template #content>
              <div v-if="liveError" class="text-sm text-red-500 p-4">⚠️ {{ liveError }}</div>
              <div v-else-if="liveLoading" class="py-8 text-center text-surface-400">
                <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
                <p class="text-sm">Loading chart data...</p>
              </div>
              <div v-else-if="winsRaceData" class="p-4">
                <WinsRaceChart :wins-race-data="winsRaceData" />
              </div>
              <div v-else class="p-4 text-surface-400">
                <p class="text-sm">No data available</p>
              </div>
            </template>
          </Card>
        </template>

        <!-- Projections tab -->
        <Card
          v-if="activeTab === 'projections'"
          class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
          :pt="{ body: 'p-0', header: 'px-4 pt-3' }"
        >
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-2">
                  <i class="pi pi-chart-bar"></i>
                  <p class="text-sm font-semibold">Projections</p>
                  <RouterLink
                    :to="{ name: 'simulation' }"
                    target="_blank"
                    class="inline-flex text-surface-400 hover:text-primary"
                    aria-label="How the simulation works"
                  >
                    <i class="pi pi-question-circle text-sm"></i>
                  </RouterLink>
                </div>
                <p v-if="simLastUpdated" class="flex gap-1 text-xs text-surface-400">
                  <span class="shrink-0">Simulation last run</span>
                  <TimeAgo :date="simLastUpdated" :now="now" />
                </p>
                <p v-else-if="!liveLoading" class="text-xs text-surface-400">
                  No simulation run yet
                </p>
              </div>
              <div v-if="roster && team && roster.length > 0" class="flex gap-1">
                <Button
                  label="S"
                  size="small"
                  variant="outlined"
                  :severity="projTableScale === 'S' ? 'primary' : 'secondary'"
                  @click="projTableScale = 'S'"
                  class="w-8 h-8 p-0"
                />
                <Button
                  label="M"
                  size="small"
                  variant="outlined"
                  :severity="projTableScale === 'M' ? 'primary' : 'secondary'"
                  @click="projTableScale = 'M'"
                  class="w-8 h-8 p-0"
                />
                <Button
                  label="L"
                  size="small"
                  variant="outlined"
                  :severity="projTableScale === 'L' ? 'primary' : 'secondary'"
                  @click="projTableScale = 'L'"
                  class="w-8 h-8 p-0"
                />
              </div>
            </div>
          </template>
          <template #content>
            <div v-if="liveError" class="text-sm text-red-500 p-4">⚠️ {{ liveError }}</div>
            <div v-else-if="liveLoading" class="py-8 text-center text-surface-400">
              <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
              <p class="text-sm">Loading projections…</p>
            </div>
            <ProjectionsTable
              v-else-if="roster && team"
              :roster="roster"
              :team="team"
              :density="projTableScale"
            />
            <div v-else class="p-4 text-surface-400">
              <p class="text-sm">No data available</p>
            </div>
          </template>
        </Card>

        <Card
          v-if="
            activeTab === 'projections' &&
            (winProbLoading || winProbError || winProbHistory?.timestamps.length)
          "
          class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
          :pt="{ body: 'p-0', header: 'px-4 pt-3' }"
        >
          <template #header>
            <div class="flex items-center gap-2">
              <i class="pi pi-chart-line"></i>
              <p class="text-sm font-semibold">Win Probability</p>
            </div>
          </template>
          <template #content>
            <div v-if="winProbError" class="text-sm text-red-500 p-4">⚠️ {{ winProbError }}</div>
            <div
              v-else-if="winProbLoading && !winProbHistory"
              class="py-8 text-center text-surface-400"
            >
              <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
              <p class="text-sm">Loading chart data...</p>
            </div>
            <div v-else-if="winProbHistory" class="p-4">
              <WinProbabilityChart :history="winProbHistory" />
            </div>
          </template>
        </Card>

        <!-- Today's Games tab -->
        <Card
          v-if="activeTab === 'games'"
          class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
          :pt="{ body: 'p-0', header: 'px-4 pt-3' }"
        >
          <template #header>
            <div class="flex items-center justify-between gap-2 w-full">
              <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-2">
                  <i class="pi pi-calendar"></i>
                  <p class="text-sm font-semibold">Games</p>
                </div>
                <p v-if="leaderboardLastUpdated" class="flex gap-1 text-xs text-surface-400">
                  <span class="shrink-0">Updated</span>
                  <TimeAgo :date="leaderboardLastUpdated" :now="now" />
                </p>
              </div>
              <div v-if="todayGamesDate && pool" class="flex shrink-0 items-center gap-1">
                <button
                  @click="goToPrevDay(pool.slug, season)"
                  :disabled="todayGamesLoading || liveLoading"
                  class="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-700 text-surface-400 hover:text-surface-100 transition-colors disabled:opacity-40"
                >
                  <i class="pi pi-chevron-left text-xs"></i>
                </button>
                <GameDatePicker
                  :model-value="todayGamesDate"
                  :scoreboard-date="todayScoreboardDate"
                  :game-dates="todayGameDates"
                  :disabled="todayGamesLoading || liveLoading"
                  @update:model-value="fetchGamesForDate(pool.slug, season, $event)"
                />
                <button
                  @click="goToNextDay(pool.slug, season)"
                  :disabled="todayGamesLoading || liveLoading"
                  class="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-700 text-surface-400 hover:text-surface-100 transition-colors disabled:opacity-40"
                >
                  <i class="pi pi-chevron-right text-xs"></i>
                </button>
              </div>
            </div>
          </template>
          <template #content>
            <div v-if="todayGamesError || liveError" class="text-sm text-red-500 p-4">
              ⚠️ {{ todayGamesError || liveError }}
            </div>
            <div
              v-else-if="todayGamesLoading || liveLoading"
              class="py-8 text-center text-surface-400"
            >
              <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
              <p class="text-sm">Loading games...</p>
            </div>
            <TodayGames v-else :games="todayGames ?? []" />
          </template>
        </Card>
      </template>
    </AdaptiveWidth>

    <!-- Right Drawer -->
    <Drawer v-model:visible="showDrawer" dismissable position="right">
      <template #header>
        <div class="flex gap-2">
          <Button
            icon="pi pi-pencil"
            label="Edit"
            size="small"
            variant="outlined"
            @click="
              () => {
                showEditDialog = true
              }
            "
          />
          <Button
            icon="pi pi-share-alt"
            label="Share"
            size="small"
            variant="outlined"
            @click="sharePool"
          />
        </div>
      </template>
      <div class="flex flex-col gap-4">
        <Button
          class="w-full"
          icon="pi pi-sparkles"
          label="Try the new design (beta)"
          variant="outlined"
          @click="tryNewDesign"
        />
        <div>
          <p class="font-extrabold text-2xl text-primary">{{ pool?.name || overview?.name }}</p>
          <p class="italic">{{ season }}</p>
          <p class="text-surface-400">{{ pool?.description || overview?.description }}</p>
        </div>

        <Panel toggleable>
          <template #header>
            <p class="font-semibold text-lg text-surface-400">
              <i class="pi pi-clipboard" /> Rules
            </p>
          </template>
          <p
            v-if="pool?.rules || overview?.rules"
            class="whitespace-pre-line max-h-24 md:max-h-none overflow-y-auto"
          >
            {{ pool?.rules || overview?.rules }}
          </p>
          <p v-else class="italic">No rules!</p>
        </Panel>

        <Panel toggleable>
          <template #header>
            <p class="font-semibold text-lg text-surface-400">
              <i class="pi pi-calendar" /> Seasons
            </p>
          </template>
          <ul v-if="poolSeasons.length">
            <li v-for="s in poolSeasons" :key="s.id">
              <RouterLink
                v-if="s.season !== season"
                :to="{
                  name: 'pool-season',
                  params: { slug: pool?.slug, season: s.season },
                  query: { tab: route.query.tab },
                }"
                class="flex items-center gap-2 hover:opacity-75"
              >
                <p>{{ s.season }}</p>
                <i class="pi pi-arrow-right"></i>
              </RouterLink>
              <div v-else class="flex items-center gap-2">
                <p class="font-semibold text-surface-400">{{ s.season }}</p>
              </div>
            </li>
          </ul>
          <p v-else class="italic">No seasons</p>
          <Button
            class="w-full mt-2"
            iconPos="right"
            icon="pi pi-plus"
            label="Create Season"
            variant="outlined"
            severity="contrast"
            @click="showCreateSeasonDialog = true"
          />
        </Panel>

        <Panel toggleable>
          <template #header>
            <p class="font-semibold text-lg text-surface-400">
              <i class="pi pi-hammer" /> Auction Draft
            </p>
          </template>
          <div class="flex flex-col gap-2">
            <Button
              v-if="currentSeasonAuction"
              class="w-full"
              icon="pi pi-arrow-right"
              iconPos="right"
              :label="`View ${season} Auction`"
              variant="outlined"
              @click="
                router.push({
                  name: 'auction-overview',
                  params: { auctionId: currentSeasonAuction.id },
                })
              "
            />
            <Button
              v-else
              class="w-full"
              iconPos="right"
              icon="pi pi-plus"
              label="Create Auction"
              variant="outlined"
              severity="contrast"
              @click="showCreateAuctionDialog = true"
            />
            <Button
              v-if="currentSeasonAuction?.status === 'completed'"
              class="w-full"
              icon="pi pi-download"
              iconPos="right"
              label="Load Rosters from Auction"
              variant="outlined"
              severity="contrast"
              :loading="importAuctionSubmitting"
              :disabled="importAuctionSubmitting"
              @click="handleImportAuctionRosters"
            />
            <Message v-if="importAuctionError" severity="error" size="small">{{
              importAuctionError
            }}</Message>
            <Message v-if="importAuctionMessage" severity="success" size="small">{{
              importAuctionMessage
            }}</Message>
          </div>
        </Panel>
        <Panel toggleable>
          <template #header>
            <p class="font-semibold text-lg text-surface-400 items-center">
              <i class="pi pi-users"></i> Rosters
            </p>
          </template>
          <ul v-if="overview?.rosters.length" class="flex flex-col gap-2">
            <li
              v-for="roster in overview?.rosters"
              :key="roster.id"
              class="flex items-center gap-2"
            >
              <PlayerAvatar :name="roster.name" size="small" />
              <p class="text-sm font-medium">{{ roster.name }}</p>
            </li>
          </ul>
          <p v-else class="italic text-surface-400">No rosters</p>
          <div class="flex flex-col gap-2 mt-2">
            <Button
              v-if="currentSeasonAuction?.status !== 'active'"
              class="w-full"
              icon="pi pi-user-edit"
              iconPos="right"
              label="Manage Rosters"
              variant="outlined"
              severity="contrast"
              @click="openRosterDialog"
            />
          </div>
        </Panel>
      </div>
    </Drawer>

    <!-- Edit Dialog -->
    <Dialog
      v-model:visible="showEditDialog"
      modal
      :draggable="false"
      dismissableMask
      class="dialog-lg"
    >
      <template #header>
        <p class="text-2xl font-semibold">Edit Pool & Season</p>
      </template>
      <PoolForm
        mode="edit"
        :initial="{
          name: pool?.name,
          description: pool?.description ?? undefined,
          rules: overview?.rules ?? undefined,
        }"
        :season="season"
        :submitting="editSubmitting"
        :error="editError"
        @submit="handleEditSubmit"
      />
    </Dialog>

    <!-- Create Auction Dialog -->
    <Dialog
      v-model:visible="showCreateAuctionDialog"
      modal
      :draggable="false"
      dismissable
      class="dialog-md"
    >
      <template #header>
        <p class="text-2xl font-semibold">Create Auction</p>
      </template>
      <AuctionForm
        mode="create"
        :initial="{ pool_id: pool?.id || '', season: season }"
        :submitting="createSubmitting"
        :error="createError"
        @submit="handleCreateAuction"
      />
    </Dialog>

    <!-- Create Season Dialog -->
    <Dialog
      v-model:visible="showCreateSeasonDialog"
      modal
      :draggable="false"
      dismissableMask
      class="dialog-md"
    >
      <template #header>
        <p class="text-2xl font-semibold">Create Season</p>
      </template>
      <SeasonForm
        :existing-seasons="poolSeasons.map((s) => s.season)"
        :submitting="createSeasonSubmitting"
        :error="createSeasonError"
        @submit="handleCreateSeason"
        @cancel="showCreateSeasonDialog = false"
      />
    </Dialog>

    <!-- Manage Rosters Dialog -->
    <ManageRostersDialog
      v-if="pool"
      v-model:visible="showRosterDialog"
      :pool="pool"
      :season="season"
      :pool-season="currentPoolSeason ?? null"
      :previous-seasons="availableSourceSeasons"
      :rosters="rosters"
      :loading="pageLoading"
      :error="pageError"
      :auction-will-reset="currentSeasonAuction?.status === 'not_started'"
      @changed="refreshPage"
    />
  </main>
</template>
