<script setup lang="ts">
/**
 * The pool's Menu drawer, as grouped rows: the rules (open to start), the season's auction, managing
 * the pool (edit, rosters, a new season) and this browser's site settings. The Stats tab adds its
 * chart settings. Share is in the header,
 * seasons are in the season picker and rosters are on the leaderboard, so they aren't here.
 */
import {
  autoPinRosters,
  extraCharts,
  phoneLabels,
  resetSettings,
  switchDesign,
  type LabelledChart,
} from '@/v2/utils/prefs'
import { useMediaQuery } from '@vueuse/core'
import { useConfirm } from 'primevue/useconfirm'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import Message from 'primevue/message'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import PoolForm from '@/components/pool/PoolForm.vue'
import AuctionForm from '@/components/pool/AuctionForm.vue'
import ManageRostersDialog from '@/components/pool/ManageRostersDialog.vue'
import SeasonForm, { type SeasonFormData } from '@/components/pool/SeasonForm.vue'
import { useAuctions } from '@/composables/useAuctions'
import { usePools } from '@/composables/usePools'
import { usePoolSeasons } from '@/composables/usePoolSeasons'
import type { AuctionCreate, AuctionUpdate, PoolUpdate } from '@/types/pool'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import { useStarredPools } from '@/v2/composables/useStarredPools'
import { HOME } from '@/v2/utils/icons'
import { chipClass } from '@/v2/utils/ui'
import AppIcon from './AppIcon.vue'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

const visible = defineModel<boolean>('visible', { required: true })

const route = useRoute()
const router = useRouter()
/** The chart settings show only where they apply: the Stats tab, and the labels one only on phones. */
const onStats = computed(() => route.name === 'v2-pool-stats')
const isPhone = useMediaQuery('(max-width: 639px)')
const LABELLED_CHARTS: { value: LabelledChart; label: string }[] = [
  { value: 'winProbability', label: 'Win Probability' },
  { value: 'winsRace', label: 'Wins Race' },
]
/** Line labels: on for every chart at first, then for the ones picked; picking none turns it off. */
const lineLabels = computed<boolean>({
  get: () => phoneLabels.value.length > 0,
  set: (on) => (phoneLabels.value = on ? LABELLED_CHARTS.map((c) => c.value) : []),
})
function toggleLabels(chart: LabelledChart) {
  phoneLabels.value = phoneLabels.value.includes(chart)
    ? phoneLabels.value.filter((c) => c !== chart)
    : [...phoneLabels.value, chart]
}
const confirm = useConfirm()

function confirmReset() {
  confirm.require({
    header: 'Reset site settings',
    message:
      'Forget your starred pools, home pool, pinned games and display settings in this browser? Pools and their data are not affected.',
    icon: 'pi pi-eraser',
    rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Reset' },
    accept: resetSettings,
  })
}
const { slug, season, page, pageError, pageLoading, setQuery, reload } = usePoolContext()
const { updatePool } = usePools()
const { isStarred, toggleStar, isHome, toggleHome } = useStarredPools()
const { updatePoolSeason, createPoolSeason } = usePoolSeasons()
const { createAuction } = useAuctions()

const pool = computed(() => page.value?.pool ?? null)
const overview = computed(() => page.value?.overview ?? null)
const poolSeasons = computed(() => page.value?.seasons ?? [])
const currentPoolSeason = computed(() => poolSeasons.value.find((s) => s.season === season.value))
const auction = computed(() => page.value?.auctions.find((a) => a.season === season.value) ?? null)
/** The auction's state and its day: "Completed Oct 18, 2026", "Live · started Oct 18, 2026". */
const auctionStatus = computed(() => {
  const a = auction.value
  const day = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : null
  if (a?.status === 'completed') return ['Completed', day(a.completed_at)].filter(Boolean).join(' ')
  if (a?.status === 'active') {
    const started = day(a.started_at)
    return started ? `Live · started ${started}` : 'Live'
  }
  return 'Not started'
})
const rules = computed(() => pool.value?.rules || overview.value?.rules)
const description = computed(() => pool.value?.description || overview.value?.description)

/** This season's rosters, for auto-pin; a roster kept from an earlier season stays listed. */
const rosterNames = computed(() => {
  const names = (page.value?.rosters ?? []).map((r) => r.name)
  const chosen = autoPinRoster.value
  return chosen && !names.includes(chosen) ? [...names, chosen] : names
})
/** Auto-pin's choices: no one, or one of this season's rosters. */
const autoPinOptions = computed(() => [
  { label: 'No one', value: null },
  ...rosterNames.value.map((n) => ({ label: n, value: n })),
])
/** The roster whose games this pool pins by itself, in this browser. */
const autoPinRoster = computed<string | null>({
  get: () => autoPinRosters.value[slug.value] ?? null,
  set: (name) => {
    const next = { ...autoPinRosters.value }
    if (name) next[slug.value] = name
    else delete next[slug.value]
    autoPinRosters.value = next
  },
})

const rulesOpen = ref(true)

// Edit pool and season
const showEdit = ref(false)
const editSubmitting = ref(false)
const editError = ref<string | null>(null)
async function submitEdit(payload: { pool: PoolUpdate; rules?: string | null }) {
  if (!pool.value?.id) return
  editSubmitting.value = true
  editError.value = null
  try {
    await updatePool(pool.value.id, payload.pool)
    if (payload.rules !== undefined) {
      try {
        await updatePoolSeason(pool.value.id, season.value, { rules: payload.rules })
      } catch (e: any) {
        // No pool season yet: create it with the rules
        const msg = e?.message?.toLowerCase() || ''
        if (!msg.includes('404') && !msg.includes('not found')) throw e
        await createPoolSeason(pool.value.id, {
          pool_id: pool.value.id,
          season: season.value,
          rules: payload.rules,
        })
      }
    }
    await reload()
    showEdit.value = false
  } catch (e: any) {
    editError.value = e?.message || 'Failed to update pool'
  } finally {
    editSubmitting.value = false
  }
}

// Create a season
const showCreateSeason = ref(false)
const seasonSubmitting = ref(false)
const seasonError = ref<string | null>(null)
async function submitSeason(payload: SeasonFormData) {
  if (!pool.value?.id) return
  seasonSubmitting.value = true
  seasonError.value = null
  try {
    await createPoolSeason(pool.value.id, {
      pool_id: pool.value.id,
      season: payload.season,
      rules: payload.rules || null,
    })
    showCreateSeason.value = false
    visible.value = false
    // Switching season reloads the page, which picks up the new season
    setQuery({ season: payload.season })
  } catch (e: any) {
    seasonError.value = e?.message || 'Failed to create season'
  } finally {
    seasonSubmitting.value = false
  }
}

// Auction
const showCreateAuction = ref(false)
const auctionSubmitting = ref(false)
const auctionError = ref<string | null>(null)
async function submitAuction(payload: AuctionCreate | AuctionUpdate) {
  if (!pool.value?.id) return
  auctionSubmitting.value = true
  auctionError.value = null
  try {
    const p = payload as AuctionCreate
    if (!p.pool_id) p.pool_id = pool.value.id
    await createAuction(p)
    await reload()
    showCreateAuction.value = false
  } catch (e: any) {
    auctionError.value = e?.message || 'Failed to create auction'
  } finally {
    auctionSubmitting.value = false
  }
}

const importing = ref(false)
const importError = ref<string | null>(null)
const importMessage = ref<string | null>(null)
async function importAuctionRosters() {
  if (!auction.value?.id) return
  importing.value = true
  importError.value = null
  importMessage.value = null
  try {
    const res = await fetch('/api/roster-slots/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'auction', source_id: auction.value.id }),
    })
    if (!res.ok) {
      let message = `Failed to import rosters (HTTP ${res.status})`
      try {
        message = (await res.json())?.detail || message
      } catch {}
      throw new Error(message)
    }
    const imported = await res.json()
    const count = Array.isArray(imported) ? imported.length : null
    importMessage.value =
      count == null
        ? 'Imported roster slots from auction.'
        : count
          ? `Imported ${count} roster slot${count === 1 ? '' : 's'} from auction.`
          : 'No new roster slots were added.'
    await reload()
  } catch (e: any) {
    importError.value = e?.message || 'Failed to import rosters from auction'
  } finally {
    importing.value = false
  }
}

// Rosters
const showRosters = ref(false)
async function openRosters() {
  showRosters.value = true
  await reload()
}
</script>

<template>
  <Drawer
    v-model:visible="visible"
    dismissable
    position="right"
    :pt="{ header: { class: '!pb-2' } }"
  >
    <!-- The top row: the pool's star and home (as in the pool picker), then the close button -->
    <template #header>
      <div class="flex gap-2">
        <button
          type="button"
          class="flex items-center gap-1.5"
          :class="chipClass(isStarred(slug))"
          :aria-pressed="isStarred(slug)"
          @click="toggleStar(slug)"
        >
          <i :class="isStarred(slug) ? 'pi pi-star-fill' : 'pi pi-star'" class="text-[11px]"></i>
          {{ isStarred(slug) ? 'Starred' : 'Star' }}
        </button>
        <!-- Making a pool home stars it too -->
        <button
          type="button"
          class="flex items-center gap-1.5"
          :class="chipClass(isHome(slug))"
          :aria-pressed="isHome(slug)"
          :title="isHome(slug) ? 'Opening the site lands here' : undefined"
          @click="toggleHome(slug)"
        >
          <AppIcon :icon="HOME" :filled="isHome(slug)" :stroke="2.1" class="text-[13px]" />
          {{ isHome(slug) ? 'Home pool' : 'Make home' }}
        </button>
      </div>
    </template>
    <div class="flex min-h-full flex-col gap-5">
      <div>
        <p class="text-2xl font-extrabold leading-tight text-primary">
          {{ pool?.name || overview?.name }}
        </p>
        <p class="italic">{{ season }}</p>
        <p v-if="description" class="text-sm text-surface-400">{{ description }}</p>
      </div>
      <MenuGroup>
        <MenuRow
          icon="pi pi-clipboard"
          title="Rules"
          :aria-expanded="rulesOpen"
          @click="rulesOpen = !rulesOpen"
        >
          <i
            class="pi pi-chevron-down text-xs text-surface-500 transition-transform"
            :class="{ 'rotate-180': rulesOpen }"
          ></i>
        </MenuRow>
        <p
          v-if="rulesOpen"
          class="max-h-60 overflow-y-auto whitespace-pre-line border-t border-[var(--p-content-border-color)] px-3 py-2.5 text-sm text-surface-400"
        >
          {{ rules || 'No rules yet.' }}
        </p>
      </MenuGroup>

      <MenuGroup v-if="onStats" label="Charts" note="(this browser only)">
        <MenuRow v-if="isPhone" as="div" icon="pi pi-tag" title="Line labels">
          <template #title><label for="chart-labels">Line labels</label></template>
          <ToggleSwitch v-model="lineLabels" input-id="chart-labels" class="shrink-0" />
        </MenuRow>
        <!-- Lined up under the row's title -->
        <div
          v-if="isPhone && lineLabels"
          class="flex flex-wrap gap-2 pr-3 pb-3 pl-[52px]"
          role="group"
          aria-label="Charts with line labels"
        >
          <button
            v-for="c in LABELLED_CHARTS"
            :key="c.value"
            type="button"
            :class="chipClass(phoneLabels.includes(c.value))"
            :aria-pressed="phoneLabels.includes(c.value)"
            @click="toggleLabels(c.value)"
          >
            {{ c.label }}
          </button>
        </div>
        <MenuRow
          as="div"
          icon="pi pi-chart-line"
          title="Extra charts"
          sub="Win % area and last place"
        >
          <template #title><label for="extra-charts">Extra charts</label></template>
          <ToggleSwitch v-model="extraCharts" input-id="extra-charts" class="shrink-0" />
        </MenuRow>
      </MenuGroup>

      <MenuGroup :label="`${season} auction`">
        <MenuRow
          v-if="auction"
          icon="pi pi-hammer"
          title="View auction"
          :sub="auctionStatus"
          trailing="chevron"
          @click="router.push({ name: 'auction-overview', params: { auctionId: auction.id } })"
        />
        <MenuRow
          v-else
          icon="pi pi-hammer"
          title="Create auction"
          :sub="`None for ${season} yet`"
          trailing="plus"
          :disabled="!pool"
          @click="showCreateAuction = true"
        />
        <MenuRow
          v-if="auction?.status === 'completed'"
          icon="pi pi-download"
          title="Load rosters from auction"
          :trailing="importing ? 'spinner' : undefined"
          :disabled="importing"
          @click="importAuctionRosters"
        />
        <template #after>
          <Message v-if="importError" severity="error" size="small">{{ importError }}</Message>
          <Message v-if="importMessage" severity="success" size="small">{{
            importMessage
          }}</Message>
        </template>
      </MenuGroup>

      <MenuGroup label="Manage">
        <MenuRow
          icon="pi pi-pencil"
          title="Edit pool"
          sub="Name, description and rules"
          trailing="chevron"
          :disabled="!pool"
          @click="showEdit = true"
        />
        <MenuRow
          v-if="auction?.status !== 'active'"
          icon="pi pi-users"
          title="Manage rosters"
          :sub="`${page?.rosters?.length ?? 0} in ${season}`"
          trailing="chevron"
          :disabled="!pool"
          @click="openRosters"
        />
        <MenuRow
          icon="pi pi-calendar-plus"
          title="Create season"
          :sub="`${poolSeasons.length} season${poolSeasons.length === 1 ? '' : 's'} so far`"
          trailing="plus"
          :disabled="!pool"
          @click="showCreateSeason = true"
        />
      </MenuGroup>

      <MenuGroup label="Site settings" note="(this browser only)" class="mt-auto">
        <MenuRow as="div" icon="pi pi-thumbtack" title="Auto-pin games">
          <template #title>
            <label for="auto-pin" class="whitespace-nowrap">Auto-pin games</label>
          </template>
          <!-- The choice reads like the other rows' grey state text; "No one" clears it -->
          <Select
            v-model="autoPinRoster"
            input-id="auto-pin"
            :options="autoPinOptions"
            option-label="label"
            option-value="value"
            placeholder="No one"
            size="small"
            class="shrink-0 !border-0 !bg-transparent !shadow-none"
            :pt="{
              label: { class: '!pr-1 text-right text-sm text-surface-400' },
              dropdown: { class: '!w-auto text-surface-500' },
            }"
          />
        </MenuRow>
        <MenuRow
          icon="pi pi-eraser"
          title="Reset site settings"
          sub="Stars, home, pins, etc."
          @click="confirmReset"
        />
        <MenuRow
          icon="pi pi-replay"
          title="Switch to the classic design"
          sub="You can come back from its banner"
          @click="switchDesign('classic', `/pools/${slug}/season/${season}`)"
        />
      </MenuGroup>
    </div>
  </Drawer>

  <Dialog v-model:visible="showEdit" modal :draggable="false" dismissable-mask class="dialog-lg">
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
      @submit="submitEdit"
    />
  </Dialog>

  <Dialog
    v-model:visible="showCreateAuction"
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
      :initial="{ pool_id: pool?.id || '', season }"
      :submitting="auctionSubmitting"
      :error="auctionError"
      @submit="submitAuction"
    />
  </Dialog>

  <Dialog
    v-model:visible="showCreateSeason"
    modal
    :draggable="false"
    dismissable-mask
    class="dialog-md"
  >
    <template #header>
      <p class="text-2xl font-semibold">Create Season</p>
    </template>
    <SeasonForm
      :existing-seasons="poolSeasons.map((s) => s.season)"
      :submitting="seasonSubmitting"
      :error="seasonError"
      @submit="submitSeason"
      @cancel="showCreateSeason = false"
    />
  </Dialog>

  <ManageRostersDialog
    v-if="pool"
    v-model:visible="showRosters"
    :pool="pool"
    :season="season"
    :pool-season="currentPoolSeason ?? null"
    :previous-seasons="poolSeasons.filter((s) => s.season !== season)"
    :rosters="page?.rosters ?? []"
    :loading="pageLoading"
    :error="pageError"
    :auction-will-reset="auction?.status === 'not_started'"
    @changed="reload"
  />
</template>
