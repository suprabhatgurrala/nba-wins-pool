<script setup lang="ts">
/**
 * "Pools": switch to another pool, star pools to keep them at the top, make a starred pool home
 * (where opening the site lands), or find one by name or pasted link. Switching keeps your place:
 * the same tab, and the same season when the other pool has it. Each pool's seasons are chips that
 * open that season directly. A bottom sheet on phones, a centered modal on wider screens.
 */
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import CreatePoolDialog from '@/components/pool/CreatePoolDialog.vue'
import { getCurrentSeason } from '@/utils/season'
import { useIsPhone } from '@/v2/composables/useIsPhone'
import { useStarredPools } from '@/v2/composables/useStarredPools'
import { shortSeason } from '@/v2/utils/format'
import { HOME } from '@/v2/utils/icons'
import LoadingSpinner from './LoadingSpinner.vue'
import { chipOn } from '@/v2/utils/ui'
import AppIcon from './AppIcon.vue'

interface PoolSummary {
  id: string
  slug: string
  name: string
  seasons?: { season: string }[]
}

const props = defineProps<{
  currentSlug: string
  /** The pool being viewed, once it has loaded. */
  current?: PoolSummary | null
  /** The season being viewed. */
  season?: string
  /** The tab being viewed (its route name); switching pools stays on it. */
  tab?: string
  range?: string
}>()
const visible = defineModel<boolean>('visible', { required: true })
/** The pool being switched to, so the header can name it before it loads. */
const emit = defineEmits<{ open: [pool: PoolSummary] }>()

const router = useRouter()
const isPhone = useIsPhone()
const { isStarred, toggleStar, isHome, toggleHome } = useStarredPools()

const loaded = ref<PoolSummary[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const query = ref('')
const showCreate = ref(false)

/**
 * Until the list loads, the home pool alone if it's the one on screen: its name and seasons are known
 * already, and home comes first in the list, so it stays put when the rest arrive.
 */
const pools = computed(() => {
  const { current, currentSlug } = props
  if (loaded.value.length) return loaded.value
  return current?.slug === currentSlug && isHome(currentSlug) ? [current] : []
})

async function load() {
  loading.value = true
  error.value = null
  try {
    const res = await fetch('/api/pools?include_seasons=true')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    loaded.value = await res.json()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Unknown error'
  } finally {
    loading.value = false
  }
}

watch(visible, (open) => {
  if (!open) return
  query.value = ''
  expanded.value = new Set()
  if (!loaded.value.length) load()
})

/** A chip's label: 2024-25 as 24-25. */

/** A pool's seasons, newest first. */
function seasonsOf(p: PoolSummary) {
  return [...new Set((p.seasons ?? []).map((s) => s.season))].sort((a, b) => b.localeCompare(a))
}

/**
 * Collapsed, the chips and "N more" fill one line: three chips on phones, four wider. Expanding adds
 * lines below. One season too many shows itself rather than a "1 more" chip of the same width.
 */
const chipLimit = computed(() => (isPhone.value ? 3 : 4))
const expanded = ref(new Set<string>())
const shownSeasons = (p: PoolSummary) => {
  const all = seasonsOf(p)
  if (expanded.value.has(p.slug) || all.length <= chipLimit.value + 1) return all
  return all.slice(0, chipLimit.value)
}
const hiddenCount = (p: PoolSummary) => seasonsOf(p).length - shownSeasons(p).length
function expand(p: PoolSummary) {
  expanded.value = new Set([...expanded.value, p.slug])
}

/** A pasted link like …/pools/sg/season/2025-26 searches by its slug. */
const needle = computed(() => {
  const q = query.value.trim().toLowerCase()
  const fromLink = q.match(/\/pools\/([^/?#]+)/)
  return fromLink ? decodeURIComponent(fromLink[1]) : q
})

const byName = (a: PoolSummary, b: PoolSummary) => a.name.trim().localeCompare(b.name.trim())

const matches = computed(() => {
  const n = needle.value
  if (!n) return []
  return pools.value
    .filter((p) => p.name.toLowerCase().includes(n) || p.slug.toLowerCase() === n)
    .sort(byName)
})
/** Starred pools, home first. */
const starredPools = computed(() =>
  pools.value
    .filter((p) => isStarred(p.slug))
    .sort((a, b) => Number(isHome(b.slug)) - Number(isHome(a.slug)) || byName(a, b)),
)
const otherPools = computed(() => pools.value.filter((p) => !isStarred(p.slug)).sort(byName))

const sections = computed(() =>
  needle.value
    ? [{ label: 'Results', items: matches.value }]
    : [
        { label: 'Starred', items: starredPools.value },
        { label: starredPools.value.length ? 'Other pools' : 'Pools', items: otherPools.value },
      ].filter((s) => s.items.length),
)

const TABS = ['v2-pool-overview', 'v2-pool-games', 'v2-pool-stats', 'v2-pool-pool']
const currentSeason = getCurrentSeason()

/**
 * Open a pool: at `season` when given (a chip), else at the season being viewed if that pool has
 * it, else its current season. The tab and range carry over.
 */
function open(p: PoolSummary, season?: string) {
  visible.value = false
  const target =
    season ?? (props.season && seasonsOf(p).includes(props.season) ? props.season : undefined)
  if (p.slug === props.currentSlug && (target ?? currentSeason) === (props.season ?? currentSeason))
    return
  emit('open', p)
  const query: Record<string, string> = {}
  if (target && target !== currentSeason) query.season = target
  if (props.range) query.range = props.range
  router.push({
    name: props.tab && TABS.includes(props.tab) ? props.tab : 'v2-pool-overview',
    params: { slug: p.slug },
    query,
  })
}

/** The chip for the pool and season on screen. */
const isViewing = (p: PoolSummary, s: string) =>
  p.slug === props.currentSlug && s === (props.season ?? currentSeason)
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :draggable="false"
    :position="isPhone ? 'bottom' : 'center'"
    header="Pools"
    class="w-[calc(100vw-1rem)] sm:w-[28rem]"
    :pt="{ content: 'flex flex-col gap-3 pb-4' }"
  >
    <InputText v-model="query" placeholder="Find a pool by name or link" class="w-full" />

    <div class="flex max-h-[50vh] flex-col gap-3 overflow-y-auto">
      <section v-for="s in sections" :key="s.label" class="flex flex-col gap-1">
        <h3 class="px-1 text-[11px] font-semibold uppercase tracking-wide text-surface-400">
          {{ s.label }}
        </h3>
        <div
          v-for="p in s.items"
          :key="p.id"
          role="button"
          tabindex="0"
          class="flex cursor-pointer flex-col gap-2 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-800"
          :class="{ 'bg-surface-800': p.slug === currentSlug }"
          @click="open(p)"
          @keydown.enter="open(p)"
        >
          <!-- The pool: star, name, home, and where a tap goes -->
          <div class="flex items-center gap-3">
            <button
              type="button"
              class="-m-1 p-1 transition-colors"
              :class="isStarred(p.slug) ? 'text-primary' : 'text-surface-500 hover:text-surface-0'"
              :aria-label="isStarred(p.slug) ? `Unstar ${p.name}` : `Star ${p.name}`"
              :aria-pressed="isStarred(p.slug)"
              @click.stop="toggleStar(p.slug)"
            >
              <i :class="isStarred(p.slug) ? 'pi pi-star-fill' : 'pi pi-star'"></i>
            </button>
            <p class="min-w-0 flex-1 truncate">{{ p.name }}</p>
            <!-- Home: offered once a pool is starred; tap again to clear -->
            <button
              v-if="isStarred(p.slug)"
              type="button"
              class="-m-1 flex size-8 items-center justify-center rounded-lg transition-colors"
              :class="isHome(p.slug) ? 'text-primary' : 'text-surface-500 hover:text-surface-0'"
              :aria-label="isHome(p.slug) ? `Remove ${p.name} as home` : `Make ${p.name} home`"
              :title="isHome(p.slug) ? 'Home pool: opening the site lands here' : 'Make home'"
              :aria-pressed="isHome(p.slug)"
              @click.stop="toggleHome(p.slug)"
            >
              <!-- Filled when home, outlined otherwise -->
              <AppIcon :icon="HOME" :filled="isHome(p.slug)" :stroke="2.1" class="text-[16px]" />
            </button>
            <span v-if="p.slug === currentSlug" class="text-sm text-primary">Viewing</span>
            <span v-else class="text-sm text-surface-400"
              >Open <i class="pi pi-angle-right text-xs"></i
            ></span>
          </div>
          <!-- Its seasons, newest first, across the whole row: each opens that season -->
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              v-for="s in shownSeasons(p)"
              :key="s"
              type="button"
              class="rounded-lg border px-2 py-1 tabular-nums transition-colors"
              :class="
                isViewing(p, s)
                  ? chipOn
                  : 'border-surface-700 text-surface-400 hover:border-surface-500 hover:text-surface-0'
              "
              :aria-label="`${p.name} ${s}`"
              :aria-current="isViewing(p, s) ? 'page' : undefined"
              @click.stop="open(p, s)"
              @keydown.enter.stop
            >
              {{ shortSeason(s) }}
            </button>
            <!-- A chip too, with a chevron, so it reads as something to tap -->
            <button
              v-if="hiddenCount(p) > 0"
              type="button"
              class="flex items-center gap-1 rounded-lg border border-dashed border-surface-700 px-2 py-1 text-surface-400 transition-colors hover:border-surface-500 hover:text-surface-0"
              :aria-label="`Show ${hiddenCount(p)} more seasons of ${p.name}`"
              @click.stop="expand(p)"
              @keydown.enter.stop
            >
              {{ hiddenCount(p) }} more <i class="pi pi-chevron-down text-[9px]"></i>
            </button>
          </div>
        </div>
      </section>
      <LoadingSpinner v-if="loading" label="Loading pools" />
      <p v-else-if="error" class="py-4 text-center text-sm text-red-400">
        Couldn't load pools ({{ error }})
      </p>
      <p v-else-if="!sections.length" class="py-4 text-center text-sm text-surface-400">
        No pools match “{{ query }}”
      </p>
    </div>

    <div
      class="flex items-center justify-between border-t border-[var(--p-content-border-color)] pt-3 text-sm"
    >
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-lg border border-surface-700 px-2.5 py-1 text-primary transition-colors hover:bg-surface-800"
        @click="showCreate = true"
      >
        <i class="pi pi-plus text-xs"></i> Create a pool
      </button>
      <RouterLink
        :to="{ name: 'pools' }"
        class="flex items-center gap-1.5 rounded-lg border border-surface-700 px-2.5 py-1 text-surface-400 transition-colors hover:bg-surface-800 hover:text-surface-0"
      >
        <i class="pi pi-th-large text-xs"></i> All pools <i class="pi pi-angle-right text-xs"></i>
      </RouterLink>
    </div>
  </Dialog>
  <CreatePoolDialog v-model:visible="showCreate" />
</template>
