<script setup lang="ts">
/**
 * Layout for every v2 pool page: site header, pool name and season picker, and the tab bar.
 * Loads the season once and provides it to the tab views (see usePoolContext).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import SiteHeader from '@/components/common/SiteHeader.vue'
import TopBanner from '@/components/common/TopBanner.vue'
import { providePoolContext } from '@/v2/composables/usePoolContext'
import PoolMenu from '@/v2/components/PoolMenu.vue'
import PoolPicker from '@/v2/components/PoolPicker.vue'
import { setting } from '@/v2/utils/prefs'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const ctx = providePoolContext()
const { slug, season, page, pageError, activeAuction, setQuery } = ctx

// The first time this browser opens the new design, say how to get back to the classic one
const seenDesignTip = setting('seenDesignTip')
onMounted(() => {
  if (seenDesignTip.value) return
  seenDesignTip.value = true
  toast.add({
    group: 'design-tip',
    severity: 'info',
    summary: 'Welcome to the new design (beta)',
    detail:
      'You can switch back to the classic design anytime from the menu (☰) at the top right.',
    life: 10000,
  })
})

const pool = computed(() => page.value?.pool ?? null)
const overview = computed(() => page.value?.overview ?? null)
const seasons = computed(() =>
  [...(page.value?.seasons ?? [])].map((s) => s.season).sort((a, b) => b.localeCompare(a)),
)

watch(pageError, (err) => {
  if (err && String(err).includes('HTTP 404')) router.replace({ name: 'not-found' })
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
const activeTab = computed(() => {
  const name = String(route.name ?? '')
  return SUBPAGE_TAB[name] ?? name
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
  const title = pool.value?.name || 'NBA Wins Pool'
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
        @click="share"
      />
    </template>
    <template #right>
      <Button
        icon="pi pi-bars"
        variant="outlined"
        severity="secondary"
        aria-label="Menu"
        @click="showDrawer = true"
      />
    </template>
  </SiteHeader>

  <main>
    <div class="flex flex-col items-center pb-2">
      <button
        v-if="pool"
        type="button"
        class="flex items-center gap-2 text-3xl font-extrabold text-center hover:text-primary transition-colors"
        aria-haspopup="dialog"
        @click="showPoolPicker = true"
      >
        {{ overview?.name || pool.name }}
        <i class="pi pi-chevron-down text-sm text-surface-400"></i>
      </button>
      <p v-else-if="pageError">{{ pageError }}</p>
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

    <RouterView />

    <PoolMenu v-model:visible="showDrawer" />
  </main>
</template>
