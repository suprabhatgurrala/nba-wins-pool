<script setup lang="ts">
/**
 * Layout for every v2 pool page: site header, pool name and season picker, and the tab bar.
 * Loads the season once and provides it to the tab views (see usePoolContext).
 */
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import SiteHeader from '@/components/common/SiteHeader.vue'
import TopBanner from '@/components/common/TopBanner.vue'
import { usePool } from '@/composables/usePool'
import { usePoolSeasons } from '@/composables/usePoolSeasons'
import { providePoolContext } from '@/v2/composables/usePoolContext'
import { useKnownPools } from '@/v2/composables/useKnownPools'
import { usePendingRoute } from '@/v2/composables/usePendingRoute'
import LoadingSpinner from '@/v2/components/LoadingSpinner.vue'
import PoolMenu from '@/v2/components/PoolMenu.vue'
import PoolPicker from '@/v2/components/PoolPicker.vue'
import WelcomeDialog from '@/v2/components/WelcomeDialog.vue'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const ctx = providePoolContext()
const { slug, season, page, pageError, activeAuction, setQuery } = ctx

const { summary, remember } = useKnownPools(slug, page)
const seasons = computed(() =>
  [...(summary.value?.seasons ?? [])].map((s) => s.season).sort((a, b) => b.localeCompare(a)),
)

const { pool, fetchPoolBySlug } = usePool()
const { fetchPoolSeasons } = usePoolSeasons()
/** The pool's latest season, or undefined when there's no such pool or it has no seasons. */
async function latestSeason(poolSlug: string) {
  await fetchPoolBySlug(poolSlug)
  if (!pool.value) return undefined
  const all = await fetchPoolSeasons(pool.value.id).catch(() => [])
  return all.map((s) => s.season).sort((a, b) => b.localeCompare(a))[0]
}

const missing = computed(() => !!pageError.value?.includes('HTTP 404'))
watch(missing, async (isMissing) => {
  if (!isMissing) return
  const missingPool = slug.value
  // A bare link means the current season; before a pool has one (each fall), open its latest instead
  if (!route.query.season) {
    const latest = await latestSeason(missingPool)
    // Another pool or season was opened meanwhile
    if (slug.value !== missingPool || route.query.season) return
    if (latest) return setQuery({ season: latest })
  }
  router.replace({ name: 'not-found', state: { missingPool } })
})

const TABS = [
  { name: 'v2-pool-overview', label: 'Overview', icon: 'pi pi-th-large' },
  { name: 'v2-pool-games', label: 'Games', icon: 'pi pi-calendar' },
  { name: 'v2-pool-stats', label: 'Stats', icon: 'pi pi-chart-line' },
  { name: 'v2-pool-pool', label: 'Pool', icon: 'pi pi-users' },
] as const

/** Pages under a tab (a game, a roster) keep their tab lit. */
const SUBPAGE_TAB: Record<string, string> = {
  'v2-pool-game': 'v2-pool-games',
  'v2-pool-roster': 'v2-pool-pool',
}
const tabOf = (name: unknown) => SUBPAGE_TAB[String(name)] ?? String(name ?? '')
/** The tab lights up as soon as it's tapped, even if its page is still downloading. */
const { pending, slow } = usePendingRoute()
const activeTab = computed(() => {
  const next = tabOf(pending.value?.name)
  return TABS.some((t) => t.name === next) ? next : tabOf(route.name)
})

/** Tab links keep the season and range, so switching tabs stays on the same view of the pool. */
function tabTarget(name: string) {
  const { season: s, range: r } = route.query
  return { name, params: { slug: slug.value }, query: { season: s, range: r } }
}

// Season picker
const seasonMenu = ref<InstanceType<typeof Menu>>()
const seasonItems = computed(() =>
  seasons.value.map((s) => ({
    label: s,
    icon: s === season.value ? 'pi pi-check' : 'pi pi-fw',
    command: () => setQuery({ season: s }),
  })),
)
function toggleSeasonMenu(event: Event) {
  seasonMenu.value?.toggle(event)
}

const showDrawer = ref(false)
const showPoolPicker = ref(false)
/** Switching pools keeps the tab, the range, and the season when the other pool has it. */
const rangeQuery = computed(() =>
  typeof route.query.range === 'string' ? route.query.range : undefined,
)

async function share() {
  // A fresh timestamp makes services that cache embeds by URL (Discord) re-scrape the preview.
  const base = `${window.location.origin}${route.fullPath}`
  const url = `${base}${base.includes('?') ? '&' : '?'}t=${Date.now()}`
  const title = summary.value?.name || 'NBA Wins Pool'
  if (navigator.maxTouchPoints > 0 && navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch (err: unknown) {
      if ((err as DOMException)?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.add({ severity: 'success', summary: 'Link copied', life: 2000 })
  } catch {
    toast.add({ severity: 'error', summary: 'Failed to copy link', life: 3000 })
  }
}
</script>

<template>
  <SiteHeader>
    <template v-if="activeAuction" #top>
      <TopBanner :to="`/auctions/${activeAuction.id}`" />
    </template>
    <template #left>
      <Button
        icon="pi pi-share-alt"
        variant="outlined"
        severity="secondary"
        aria-label="Share"
        class="rounded-lg!"
        @click="share"
      />
    </template>
    <template #right>
      <Button
        icon="pi pi-bars"
        variant="outlined"
        severity="secondary"
        aria-label="Menu"
        class="rounded-lg!"
        @click="showDrawer = true"
      />
    </template>
  </SiteHeader>

  <main>
    <div class="flex flex-col items-center pb-2">
      <button
        v-if="summary"
        type="button"
        class="flex items-center gap-2 text-3xl font-extrabold text-center hover:text-primary transition-colors"
        aria-haspopup="dialog"
        @click="showPoolPicker = true"
      >
        {{ summary.name }}
        <i class="pi pi-chevron-down text-sm text-surface-400"></i>
      </button>
      <p v-else-if="pageError && !missing">{{ pageError }}</p>
      <p v-else class="text-3xl font-extrabold text-surface-500">&nbsp;</p>
      <button
        type="button"
        class="flex items-center gap-1.5 text-xl font-medium text-surface-400 italic hover:text-surface-0 transition-colors disabled:hover:text-surface-400"
        :disabled="seasons.length < 2"
        aria-haspopup="true"
        aria-controls="v2-season-menu"
        @click="toggleSeasonMenu"
      >
        {{ season }}
        <i v-if="seasons.length > 1" class="pi pi-chevron-down text-xs not-italic"></i>
      </button>
      <Menu id="v2-season-menu" ref="seasonMenu" :model="seasonItems" popup />
      <PoolPicker
        v-model:visible="showPoolPicker"
        :current-slug="slug"
        :current="summary"
        @open="remember"
        :season="season"
        :tab="activeTab"
        :range="rangeQuery"
      />
    </div>

    <nav
      class="mx-auto mb-4 flex max-w-[72rem] border-b border-[var(--p-content-border-color)] px-4"
      aria-label="Pool sections"
    >
      <RouterLink
        v-for="tab in TABS"
        :key="tab.name"
        :to="tabTarget(tab.name)"
        class="flex-1 sm:flex-none px-2 sm:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors text-center"
        :class="
          activeTab === tab.name
            ? 'border-primary text-primary'
            : 'border-transparent text-surface-400 hover:text-surface-0'
        "
      >
        <i :class="[tab.icon, 'mr-1.5 max-[359px]:hidden!']"></i>{{ tab.label }}
      </RouterLink>
    </nav>

    <LoadingSpinner v-if="slow" size="lg" label="Loading page" text="Loading…" />
    <RouterView v-else />

    <PoolMenu v-model:visible="showDrawer" />
    <WelcomeDialog />
  </main>
</template>
