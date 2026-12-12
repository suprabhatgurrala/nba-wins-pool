<script setup lang="ts">
import { useCompactTable } from '@/composables/useCompactTable'
import ColumnHeader from '@/components/common/ColumnHeader.vue'
import BrandIcon from '@/components/common/BrandIcon.vue'
import { computed, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import Card from 'primevue/card'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { RouterLink, useRouter } from 'vue-router'
import { getCurrentSeason } from '@/utils/season'
import type { PoolHistory, PoolHistoryParticipant } from '@/types/poolHistory'

const router = useRouter()

function goToParticipant(participant: PoolHistoryParticipant) {
  router.push({
    name: 'pool-participant-history',
    params: { slug: props.poolSlug, name: participant.name },
  })
}

const props = defineProps<{
  poolSlug: string
  history: PoolHistory | null
  loading: boolean
  error: string | null
  creatingSeason?: boolean
}>()

const emit = defineEmits<{
  'create-season': [season: string]
}>()

// The popover is teleported to <body> (not rendered inline) because its trigger sits inside a
// Card with overflow-hidden (for rounded corners), which would otherwise clip it.
const showWinsTip = ref(false)
const winsTipBtn = ref<HTMLElement>()
const winsTipBubble = ref<HTMLElement>()
const winsTipStyle = ref({ top: '0px', left: '0px' })
onClickOutside(winsTipBubble, () => (showWinsTip.value = false), { ignore: [winsTipBtn] })

function toggleWinsTip() {
  if (!showWinsTip.value && winsTipBtn.value) {
    const rect = winsTipBtn.value.getBoundingClientRect()
    winsTipStyle.value = {
      top: `${rect.top - 8}px`,
      left: `${rect.left + rect.width / 2}px`,
    }
  }
  showWinsTip.value = !showWinsTip.value
}

// The season the "Season not created yet" row offers to create.
const reigningSeason = getCurrentSeason()

const hasReigningSeason = computed(() =>
  (props.history?.seasons ?? []).some((s) => s.season === reigningSeason),
)

const statsEl = ref<HTMLElement>()
const statsCompact = useCompactTable(statsEl)

// Titles column: one trophy per title up to this many; beyond it, or when the
// table is compact, a single trophy with a count ("x4").
const MAX_STACKED_TROPHIES = 3
const showsStack = (titles: number) => titles > 1 && titles <= MAX_STACKED_TROPHIES
const titlesLabel = (titles: number) => `${titles} championship${titles === 1 ? '' : 's'}`
</script>

<template>
  <div v-if="loading" class="py-8 text-center text-surface-400">
    <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
    <p class="text-sm">Loading history...</p>
  </div>
  <div v-else-if="error" class="text-sm text-red-500 p-4">⚠️ {{ error }}</div>
  <div v-else class="flex flex-col gap-3">
    <Card
      class="border-2 rounded-xl overflow-hidden border-content"
      :pt="{ body: 'p-0', header: 'px-3 py-2 sm:px-4 sm:py-2.5' }"
    >
      <template #header>
        <div class="flex items-center gap-2">
          <i class="pi pi-calendar"></i>
          <p class="text-sm font-semibold">Seasons</p>
        </div>
      </template>
      <template #content>
        <div
          v-if="!history?.seasons.length && hasReigningSeason"
          class="p-3 text-sm text-surface-400"
        >
          No seasons recorded yet.
        </div>
        <div v-else class="divide-y divide-[var(--p-content-border-color)]">
          <div v-if="!hasReigningSeason" class="flex items-baseline gap-2.5 px-3 py-2 sm:px-4">
            <span
              class="flex-shrink-0 self-center whitespace-nowrap text-sm font-bold text-surface-500"
              >{{ reigningSeason }}</span
            >
            <span class="flex-1 self-center text-sm italic text-surface-500"
              >Season not created yet</span
            >
            <button
              type="button"
              class="flex-shrink-0 self-center rounded-full border border-surface-500 px-2 py-0.5 text-xs font-semibold text-surface-300 transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-50"
              :disabled="creatingSeason"
              @click="emit('create-season', reigningSeason)"
            >
              <i v-if="creatingSeason" class="pi pi-spinner pi-spin"></i>
              <template v-else>+ Create</template>
            </button>
          </div>
          <RouterLink
            v-for="s in history?.seasons ?? []"
            :key="s.season"
            :to="{ name: 'pool-season', params: { slug: poolSlug, season: s.season } }"
            class="grid grid-cols-[6rem_1fr_auto] items-stretch transition-colors hover:bg-primary/5"
          >
            <div
              class="flex items-center justify-center border-r border-content bg-surface-800/40 px-2 py-3 text-center text-sm font-semibold text-surface-400"
            >
              {{ s.season }}
            </div>
            <div class="flex flex-col justify-center py-1.5">
              <template v-if="s.champions.length">
                <div
                  v-for="champion in s.champions"
                  :key="champion.name"
                  class="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-2 px-3 py-1 sm:px-4"
                >
                  <span class="whitespace-nowrap text-xs text-surface-400">{{
                    s.champions.length > 1 ? 'T1.' : '1.'
                  }}</span>
                  <span
                    class="truncate text-sm font-medium"
                    :class="{ 'text-primary': s.in_progress }"
                    :title="champion.name"
                    >{{ champion.name }}</span
                  >
                  <span
                    class="text-right tabular-nums text-sm font-semibold"
                    :class="s.in_progress ? 'text-primary' : 'text-amber-400'"
                    >{{ champion.wins }}-{{ champion.losses }}</span
                  >
                </div>
                <div
                  v-if="s.runner_up"
                  class="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-2 px-3 py-1 sm:px-4"
                >
                  <span class="text-xs text-surface-400">2.</span>
                  <span class="truncate text-sm text-surface-400" :title="s.runner_up.name">{{
                    s.runner_up.name
                  }}</span>
                  <span class="text-right tabular-nums text-sm font-medium text-surface-400"
                    >{{ s.runner_up.wins }}-{{ s.runner_up.losses }}</span
                  >
                </div>
              </template>
              <div v-else class="flex items-center justify-between gap-2 px-3 sm:px-4">
                <span class="text-sm text-surface-400">{{
                  s.auction_status ? 'Draft not yet held' : 'Draft not configured'
                }}</span>
                <span
                  v-if="!s.auction_status"
                  class="flex-shrink-0 rounded-full border border-primary px-2 py-0.5 text-xs font-semibold text-primary"
                  >Set up →</span
                >
              </div>
            </div>
            <i class="pi pi-angle-right self-center px-3 text-xs text-surface-400 sm:px-4"></i>
          </RouterLink>
        </div>
      </template>
    </Card>

    <Card
      class="border-2 rounded-xl overflow-hidden border-content"
      :pt="{ body: 'p-0', header: 'px-3 py-2 sm:px-4 sm:py-2.5' }"
    >
      <template #header>
        <div class="flex items-center gap-2">
          <i class="pi pi-trophy text-amber-400"></i>
          <p class="text-sm font-semibold">Participant Stats</p>
        </div>
      </template>
      <template #content>
        <div v-if="!history?.participants.length" class="p-3 text-sm text-surface-400">
          No seasons drafted yet.
        </div>
        <div v-else ref="statsEl" class="overflow-x-auto" :data-compact="statsCompact || undefined">
          <DataTable
            data-scroll-x
            :value="history.participants"
            size="small"
            class="w-full text-sm compact-history-table cursor-pointer"
            removableSort
            @row-click="({ data }) => goToParticipant(data)"
          >
            <Column field="name">
              <template #body="{ data }">
                <span class="inline-flex items-center gap-1 font-semibold">
                  {{ data.name }}
                  <i class="pi pi-angle-right text-xs text-surface-400"></i>
                </span>
              </template>
            </Column>
            <Column field="seasons_played" sortable>
              <template #header><ColumnHeader full="Seasons" /></template>
            </Column>
            <Column field="championships" sortable>
              <template #header><ColumnHeader full="Titles" /></template>
              <template #body="{ data }">
                <span
                  v-if="data.championships > 0"
                  role="img"
                  :aria-label="titlesLabel(data.championships)"
                  class="whitespace-nowrap font-semibold text-amber-400"
                >
                  <span v-if="showsStack(data.championships)" class="compact:hidden"
                    ><BrandIcon v-for="i in data.championships" :key="i" name="trophy"
                  /></span>
                  <span :class="{ 'hidden compact:inline': showsStack(data.championships) }"
                    ><BrandIcon name="trophy" /><span
                      v-if="data.championships > 1"
                      class="tabular-nums"
                      >x{{ data.championships }}</span
                    ></span
                  >
                </span>
                <span v-else class="tabular-nums text-surface-400">0</span>
              </template>
            </Column>
            <Column field="average_finish" sortable>
              <template #header><ColumnHeader full="Avg Finish" short="Avg Fin" /></template>
              <template #body="{ data }">
                <span v-if="data.average_finish != null" class="tabular-nums">{{
                  data.average_finish.toFixed(2)
                }}</span>
                <span v-else class="tabular-nums text-surface-400">—</span>
              </template>
            </Column>
            <Column field="average_wins" sortable>
              <template #header>
                <button
                  v-if="history?.wins_normalized"
                  ref="winsTipBtn"
                  type="button"
                  class="pi pi-info-circle mr-0.5 align-middle text-xs text-surface-400 hover:text-surface-200 transition-colors"
                  aria-label="Why Avg Wins is adjusted"
                  @click.stop="toggleWinsTip"
                />
                <ColumnHeader full="Avg Wins" short="Avg W" />
              </template>
              <template #body="{ data }">
                <span v-if="data.average_wins != null" class="tabular-nums">{{
                  data.average_wins.toFixed(1)
                }}</span>
                <span v-else class="tabular-nums text-surface-400">—</span>
              </template>
            </Column>
            <Column field="average_projected_wins" sortable>
              <template #header><ColumnHeader full="Avg Projected" short="Avg Proj" /></template>
              <template #body="{ data }">
                <span v-if="data.average_projected_wins != null" class="tabular-nums">{{
                  data.average_projected_wins.toFixed(1)
                }}</span>
                <span v-else class="tabular-nums text-surface-400">—</span>
              </template>
            </Column>
          </DataTable>
        </div>

        <Teleport to="body">
          <div
            v-if="showWinsTip"
            ref="winsTipBubble"
            :style="{ ...winsTipStyle, transform: 'translate(-50%, -100%)' }"
            class="fixed z-50 w-max max-w-48 rounded-md border border-content bg-surface-800 px-2 py-1.5 text-xs whitespace-normal text-surface-100 shadow-lg"
          >
            Adjusted to {{ history?.baseline_team_count }} teams per roster
          </div>
        </Teleport>
      </template>
    </Card>
  </div>
</template>

<style scoped>
.compact-history-table :deep(.p-datatable-tbody > tr > td) {
  padding-block: 0.4rem;
  padding-inline: 0.375rem;
}

.compact-history-table :deep(.p-datatable-thead > tr > th) {
  padding-block: 0.4rem;
  padding-inline: 0.375rem;
}
</style>
