<script setup lang="ts">
/**
 * The line under a strip card's win-probability bar: each team's chance with, between them, NBA's
 * label or a pool fact. A fact shows only when it fits whole; with nothing between them, the chances
 * are marked with their teams' tricodes.
 */
import { computed, nextTick, onMounted, onUpdated, ref } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import type { TodayGame } from '@/types/leaderboard'
import { formatChance as pct } from '@/v2/utils/format'
import { roundLabel, shortLabel } from '@/v2/utils/gameCards'

const props = defineProps<{ game: TodayGame; fact?: string | null }>()

const label = computed(() => shortLabel(props.game))

const row = ref<HTMLElement | null>(null)
const away = ref<HTMLElement | null>(null)
const home = ref<HTMLElement | null>(null)
const factEl = ref<HTMLElement | null>(null)
const factFits = ref(true)

/** Measured without the tricodes, so showing them can't change the answer. */
function check() {
  if (!row.value || !away.value || !home.value || !factEl.value) return
  const taken = away.value.offsetWidth + home.value.offsetWidth
  factFits.value = factEl.value.offsetWidth + taken <= row.value.clientWidth
}
onMounted(() => nextTick(check))
onUpdated(check)
useResizeObserver(row, check)

const showTricodes = computed(() => !label.value && !(props.fact && factFits.value))
</script>

<template>
  <div
    ref="row"
    class="relative flex justify-between overflow-hidden whitespace-nowrap text-[10px] tabular-nums text-surface-400"
  >
    <span class="flex shrink-0 gap-1">
      <span v-if="showTricodes" class="font-semibold">{{ game.away_team_tricode }}</span>
      <span ref="away">{{ pct(game.away_win_pct) }}</span>
    </span>
    <span v-if="label" class="min-w-0 truncate px-1 text-center" :title="roundLabel(game)">{{
      label
    }}</span>
    <!-- Out of the row while it doesn't fit, but still there to measure -->
    <span
      v-else-if="fact"
      ref="factEl"
      class="shrink-0 px-1"
      :class="{ 'invisible absolute': !factFits }"
      >{{ fact }}</span
    >
    <span class="flex shrink-0 gap-1">
      <span v-if="showTricodes" class="font-semibold">{{ game.home_team_tricode }}</span>
      <span ref="home">{{ pct(game.home_win_pct) }}</span>
    </span>
  </div>
</template>
