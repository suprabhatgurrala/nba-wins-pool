<script setup lang="ts">
/**
 * A game's points by quarter (and overtime) with the totals. While they load, one spinner stands in
 * for the quarters; the totals are known from the game itself.
 */
import { computed } from 'vue'
import type { BoxScoreTeam } from '@/types/boxScore'
import LoadingSpinner from '@/v2/components/LoadingSpinner.vue'
import { labelClass } from '@/v2/utils/ui'

const props = defineProps<{
  /** The away team, then the home team. */
  sides: {
    side: string
    tricode: string
    score: number | null
    lost: boolean
    box: Pick<BoxScoreTeam, 'periods'> | null
  }[]
  /** How many periods to show: the scheduled ones and any overtime. */
  periodCount: number
  loading: boolean
}>()

/** Every scheduled period, with dashes for ones not played yet. */
const periodLabels = computed(() =>
  Array.from({ length: props.periodCount }, (_, i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`)),
)
</script>

<template>
  <!-- Loading: fixed columns, the team's and the total's equally wide, center the spinner on the card -->
  <table class="w-full text-sm tabular-nums" :class="{ 'table-fixed': loading }">
    <thead>
      <tr :class="labelClass">
        <th class="py-1 text-left font-semibold" :class="{ 'w-12': loading }"></th>
        <th v-if="loading"></th>
        <template v-else>
          <th v-for="p in periodLabels" :key="p" class="w-10 py-1 text-right font-semibold">
            {{ p }}
          </th>
        </template>
        <th class="w-12 py-1 text-right font-semibold">T</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(s, row) in sides" :key="s.side" :class="{ 'text-surface-500': s.lost }">
        <td class="py-1">
          <span class="font-bold">{{ s.tricode }}</span>
        </td>
        <template v-if="loading">
          <td v-if="row === 0" rowspan="2" class="leading-none">
            <LoadingSpinner size="sm" label="Loading quarter scores" />
          </td>
        </template>
        <template v-else>
          <td v-for="(p, i) in periodLabels" :key="p" class="py-1 text-right text-surface-400">
            {{ s.box?.periods[i]?.score ?? '—' }}
          </td>
        </template>
        <td class="py-1 text-right font-bold">{{ s.score }}</td>
      </tr>
    </tbody>
  </table>
</template>
