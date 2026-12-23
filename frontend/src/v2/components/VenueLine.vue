<script setup lang="ts">
/**
 * "Spectrum Center · Charlotte, NC" on one line. The location drops out whole when it doesn't fit: it
 * wraps to a second line, which the one-line height hides. Only a too-long arena name is cut off.
 */
import { computed } from 'vue'
import type { TodayGame } from '@/types/leaderboard'

const props = defineProps<{
  game: TodayGame
  /** Leave the state out, where space is tight. */
  cityOnly?: boolean
}>()

const place = computed(() =>
  [props.game.arena_city, props.cityOnly ? null : props.game.arena_state]
    .filter(Boolean)
    .join(', '),
)
</script>

<template>
  <p class="flex h-[1lh] min-w-0 flex-wrap overflow-hidden">
    <span v-if="game.arena_name" class="max-w-full truncate">{{ game.arena_name }}</span>
    <span v-if="place" class="max-w-full truncate whitespace-pre"
      >{{ game.arena_name ? ' · ' : '' }}{{ place }}</span
    >
  </p>
</template>
