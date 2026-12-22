<script setup lang="ts">
/**
 * The game page's side list on desktop: the same day's games as a compact scoreboard, each linking
 * to its own game page, with dividers between games and the open game marked by a green edge.
 */
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import LiveDot from '@/components/common/LiveDot.vue'
import type { TodayGame } from '@/types/leaderboard'
import { statusLabel, winnerSide } from '@/v2/utils/gameCards'
import { teamLogo } from '@/v2/utils/teamLogo'

defineProps<{
  games: TodayGame[]
  currentId: string
  to: (game: TodayGame) => RouteLocationRaw
}>()

const SIDES = ['away', 'home'] as const
</script>

<template>
  <nav
    class="flex flex-col divide-y divide-[var(--p-content-border-color)]"
    aria-label="Games this day"
  >
    <RouterLink
      v-for="g in games"
      :key="g.game_id"
      :to="to(g)"
      class="flex flex-col gap-1 px-4 py-2.5 transition-colors"
      :class="
        g.game_id === currentId
          ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--p-primary-color)]'
          : 'hover:bg-surface-800/50'
      "
      :aria-current="g.game_id === currentId ? 'page' : undefined"
    >
      <span
        class="flex items-center gap-1 text-[11px] font-semibold tabular-nums"
        :class="g.status === 2 ? 'text-green-400' : 'text-surface-400'"
      >
        <LiveDot v-if="g.status === 2" :size="5" color="var(--p-green-400)" />
        {{ statusLabel(g) }}
      </span>
      <span
        v-for="side in SIDES"
        :key="side"
        class="flex items-center gap-2 text-sm"
        :class="{
          'text-surface-500': winnerSide(g) && winnerSide(g) !== side,
        }"
      >
        <img :src="teamLogo(g[`${side}_team_logo_url`])" alt="" class="size-5 object-contain" />
        <span class="w-9 font-semibold">{{ g[`${side}_team_tricode`] }}</span>
        <span class="min-w-0 flex-1 truncate text-xs text-surface-400">{{
          g[`${side}_owner`] ?? '—'
        }}</span>
        <span v-if="g.status !== 1" class="font-bold tabular-nums">{{ g[`${side}_score`] }}</span>
      </span>
    </RouterLink>
  </nav>
</template>
