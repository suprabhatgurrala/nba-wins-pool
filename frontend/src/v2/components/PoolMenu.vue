<script setup lang="ts">
/**
 * The pool's Menu drawer: the classic season page's menu, minus what the v2 shell already does
 * (Share is in the header, seasons are in the season picker, rosters are on the leaderboard).
 * Keeps editing the pool, the rules, creating a season, the auction and managing rosters.
 */
import { autoPinRosters, resetSettings, switchDesign } from '@/v2/utils/prefs'
import { useConfirm } from 'primevue/useconfirm'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import Message from 'primevue/message'
import Panel from 'primevue/panel'
import Select from 'primevue/select'
import PoolForm from '@/components/pool/PoolForm.vue'
import AuctionForm from '@/components/pool/AuctionForm.vue'
import ManageRostersDialog from '@/components/pool/ManageRostersDialog.vue'
import SeasonForm, { type SeasonFormData } from '@/components/pool/SeasonForm.vue'
import { useAuctions } from '@/composables/useAuctions'
import { usePools } from '@/composables/usePools'
import { usePoolSeasons } from '@/composables/usePoolSeasons'
import type { AuctionCreate, AuctionUpdate, PoolUpdate } from '@/types/pool'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const visible = defineModel<boolean>('visible', { required: true })

const router = useRouter()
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
const { updatePoolSeason, createPoolSeason } = usePoolSeasons()
const { createAuction } = useAuctions()

const pool = computed(() => page.value?.pool ?? null)
const overview = computed(() => page.value?.overview ?? null)
const poolSeasons = computed(() => page.value?.seasons ?? [])
const currentPoolSeason = computed(() => poolSeasons.value.find((s) => s.season === season.value))
const auction = computed(() => page.value?.auctions.find((a) => a.season === season.value) ?? null)
const rules = computed(() => pool.value?.rules || overview.value?.rules)

/** This season's rosters, for auto-pin; a roster kept from an earlier season stays listed. */
const rosterNames = computed(() => {
  const names = (page.value?.rosters ?? []).map((r) => r.name)
  const chosen = autoPinRoster.value
  return chosen && !names.includes(chosen) ? [...names, chosen] : names
})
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
  <Drawer v-model:visible="visible" dismissable position="right">
    <template #header>
      <Button
        icon="pi pi-pencil"
        label="Edit"
        size="small"
        variant="outlined"
        :disabled="!pool"
        @click="showEdit = true"
      />
    </template>
    <div class="flex min-h-full flex-col gap-4">
      <div>
        <p class="font-extrabold text-2xl text-primary">{{ pool?.name || overview?.name }}</p>
        <p class="italic">{{ season }}</p>
        <p class="text-surface-400">{{ pool?.description || overview?.description }}</p>
      </div>

      <Panel toggleable>
        <template #header>
          <p class="font-semibold text-lg text-surface-400"><i class="pi pi-clipboard" /> Rules</p>
        </template>
        <p v-if="rules" class="whitespace-pre-line max-h-24 md:max-h-none overflow-y-auto">
          {{ rules }}
        </p>
        <p v-else class="italic">No rules!</p>
      </Panel>

      <Panel toggleable>
        <template #header>
          <p class="font-semibold text-lg text-surface-400">
            <i class="pi pi-hammer" /> Auction Draft
          </p>
        </template>
        <div class="flex flex-col gap-2">
          <Button
            v-if="auction"
            class="w-full"
            icon="pi pi-arrow-right"
            icon-pos="right"
            :label="`View ${season} Auction`"
            variant="outlined"
            @click="router.push({ name: 'auction-overview', params: { auctionId: auction.id } })"
          />
          <Button
            v-else
            class="w-full"
            icon="pi pi-plus"
            icon-pos="right"
            label="Create Auction"
            variant="outlined"
            severity="contrast"
            :disabled="!pool"
            @click="showCreateAuction = true"
          />
          <Button
            v-if="auction?.status === 'completed'"
            class="w-full"
            icon="pi pi-download"
            icon-pos="right"
            label="Load Rosters from Auction"
            variant="outlined"
            severity="contrast"
            :loading="importing"
            :disabled="importing"
            @click="importAuctionRosters"
          />
          <Message v-if="importError" severity="error" size="small">{{ importError }}</Message>
          <Message v-if="importMessage" severity="success" size="small">
            {{ importMessage }}
          </Message>
        </div>
      </Panel>

      <Panel toggleable>
        <template #header>
          <p class="font-semibold text-lg text-surface-400"><i class="pi pi-cog" /> Setup</p>
        </template>
        <div class="flex flex-col gap-2">
          <Button
            v-if="auction?.status !== 'active'"
            class="w-full"
            icon="pi pi-user-edit"
            icon-pos="right"
            label="Manage Rosters"
            variant="outlined"
            severity="contrast"
            :disabled="!pool"
            @click="openRosters"
          />
          <Button
            class="w-full"
            icon="pi pi-plus"
            icon-pos="right"
            label="Create Season"
            variant="outlined"
            severity="contrast"
            :disabled="!pool"
            @click="showCreateSeason = true"
          />
        </div>
      </Panel>

      <Panel toggleable>
        <template #header>
          <p class="font-semibold text-lg text-surface-400">
            <i class="pi pi-sliders-h" /> Settings
          </p>
        </template>
        <div class="flex flex-col gap-2">
          <label for="auto-pin" class="text-sm text-surface-400">Auto-pin games for</label>
          <Select
            v-model="autoPinRoster"
            input-id="auto-pin"
            :options="rosterNames"
            placeholder="No one"
            show-clear
            class="w-full !bg-transparent"
          />
          <Button
            class="mt-2 w-full"
            icon="pi pi-eraser"
            icon-pos="right"
            label="Reset Site Settings"
            variant="outlined"
            severity="contrast"
            @click="confirmReset"
          />
        </div>
      </Panel>

      <button
        type="button"
        class="mt-auto self-start pt-2 text-sm text-surface-400 hover:text-surface-0"
        @click="switchDesign('classic', `/pools/${slug}/season/${season}`)"
      >
        <i class="pi pi-replay mr-1 text-xs"></i>Switch to the classic design
      </button>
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
