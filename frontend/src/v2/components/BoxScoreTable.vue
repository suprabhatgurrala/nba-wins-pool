<script setup lang="ts">
/**
 * One team's box score: starters (with positions) then the bench, a totals row, then who didn't play.
 * Phones scroll the table sideways with the name column pinned; the did-not-play lines don't move.
 */
import { computed } from 'vue'
import type { BoxScorePlayer, BoxScoreTeamStats } from '@/types/boxScore'
import { shortReason } from '@/v2/utils/injury'

const props = defineProps<{
  players: BoxScorePlayer[]
  /**
   * The team's official totals. Rebounds and turnovers include team ones no player is credited with,
   * so the totals row uses these rather than adding up the players (as NBA.com does).
   */
  teamStats?: BoxScoreTeamStats
}>()

const played = computed(() =>
  props.players.filter((p) => p.played).sort((a, b) => Number(b.starter) - Number(a.starter)),
)
/**
 * Inactive players with a short reason, those with one first. Coach's-decision DNPs aren't listed.
 */
const inactive = computed(() =>
  props.players
    .filter((p) => !p.played && p.inactive)
    .map((p) => ({ id: p.id, name: p.short_name, reason: shortReason(p.not_playing_reason) }))
    .sort((a, b) => Number(!a.reason) - Number(!b.reason)),
)

type Col = { label: string; title: string; value: (p: BoxScorePlayer) => string | number }
const made = (m: number, a: number) => `${m}-${a}`
const COLS: Col[] = [
  { label: 'Min', title: 'Minutes', value: (p) => p.min },
  { label: 'Pts', title: 'Points', value: (p) => p.pts },
  { label: 'Reb', title: 'Rebounds', value: (p) => p.reb },
  { label: 'Ast', title: 'Assists', value: (p) => p.ast },
  { label: 'Stl', title: 'Steals', value: (p) => p.stl },
  { label: 'Blk', title: 'Blocks', value: (p) => p.blk },
  { label: 'TO', title: 'Turnovers', value: (p) => p.tov },
  { label: 'FG', title: 'Field goals', value: (p) => made(p.fgm, p.fga) },
  { label: '3PT', title: 'Three-pointers', value: (p) => made(p.tpm, p.tpa) },
  { label: 'FT', title: 'Free throws', value: (p) => made(p.ftm, p.fta) },
  {
    label: '+/-',
    title: 'Plus-minus',
    value: (p) => (p.plus_minus > 0 ? `+${p.plus_minus}` : p.plus_minus),
  },
]

const totals = computed(() => {
  const sum = (k: keyof BoxScorePlayer) => played.value.reduce((a, p) => a + (p[k] as number), 0)
  return {
    min: '',
    pts: sum('pts'),
    reb: props.teamStats?.reb ?? sum('reb'),
    ast: sum('ast'),
    stl: sum('stl'),
    blk: sum('blk'),
    tov: props.teamStats?.tov ?? sum('tov'),
    fg: made(sum('fgm'), sum('fga')),
    tp: made(sum('tpm'), sum('tpa')),
    ft: made(sum('ftm'), sum('fta')),
    pm: '',
  }
})
</script>

<template>
  <div>
    <!-- Only the table scrolls sideways; the did-not-play lines below stay put -->
    <div class="overflow-x-auto [scrollbar-width:thin]">
      <!-- Dividers sit on the cells, not the rows, with separate borders: a pinned cell's background
           would otherwise paint over a collapsed row border (Safari draws it thinner there) -->
      <table
        class="w-full border-separate border-spacing-0 whitespace-nowrap [&_tbody_tr+tr>td]:border-t [&_td]:border-[var(--p-content-border-color)] text-xs leading-4 tabular-nums sm:text-[13px] sm:leading-5"
      >
        <thead>
          <tr class="text-[10px] font-semibold uppercase tracking-wide text-surface-400">
            <th
              class="sticky left-0 z-10 bg-[var(--p-card-background)] px-3 py-1 text-left font-semibold sm:px-4"
            >
              Player
            </th>
            <th
              v-for="c in COLS"
              :key="c.label"
              class="px-1.5 py-1 text-right font-semibold last:pr-3 sm:last:pr-4"
              :title="c.title"
            >
              {{ c.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in played" :key="p.id">
            <td class="sticky left-0 bg-[var(--p-card-background)] px-3 py-1 sm:px-4">
              <span class="flex h-4 items-center gap-1 sm:h-5">
                <span :title="p.name">{{ p.short_name }}</span>
                <span v-if="p.position" class="text-[10px] text-surface-400">{{ p.position }}</span>
              </span>
            </td>
            <td
              v-for="c in COLS"
              :key="c.label"
              class="px-1.5 py-1 text-right last:pr-3 sm:last:pr-4"
            >
              {{ c.value(p) }}
            </td>
          </tr>
          <tr class="font-semibold">
            <td class="sticky left-0 bg-[var(--p-card-background)] px-3 py-1 sm:px-4">Totals</td>
            <td
              v-for="(v, k) in totals"
              :key="k"
              class="px-1.5 py-1 text-right last:pr-3 sm:last:pr-4"
            >
              {{ v }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="inactive.length"
      class="flex flex-col gap-1 border-t border-[var(--p-content-border-color)] px-3 py-2 text-xs leading-5 sm:px-4"
    >
      <p class="text-[10px] font-semibold uppercase tracking-wide text-surface-400">Inactive</p>
      <ul class="flex flex-wrap gap-x-3">
        <li v-for="p in inactive" :key="p.id" class="whitespace-nowrap">
          {{ p.name }} <span class="text-surface-400">{{ p.reason ?? 'No reason' }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
