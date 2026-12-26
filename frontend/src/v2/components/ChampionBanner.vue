<script setup lang="ts">
/**
 * A champion's banner, as in the redesign's assets: a gold pennant with a trophy, the name and the
 * season. Every banner is the same gold; rosters have no colors of their own outside charts.
 * Drawn here rather than shipped as one SVG per name. Without a name it's a season still to be won: a
 * dashed outline and a faded trophy.
 */
import TrophyIcon from './TrophyIcon.vue'

withDefaults(defineProps<{ name?: string; season: string; width?: number }>(), {
  name: undefined,
  width: 66,
})

/** Championship gold (Tailwind amber-500), as the Champions card's trophy and border. */
const color = '#f59e0b'
</script>

<template>
  <div
    class="relative flex shrink-0 flex-col items-center gap-1 px-1 pt-2 text-center"
    :style="{ width: `${width}px`, height: `${Math.round(width * 1.55)}px` }"
  >
    <svg
      class="absolute inset-0 size-full"
      :viewBox="`0 0 66 102`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`banner-${name}-${season}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" :stop-color="color" stop-opacity=".28" />
          <stop offset="1" :stop-color="color" stop-opacity=".08" />
        </linearGradient>
      </defs>
      <polygon points="0,0 66,0 66,102 33,86 0,102" fill="#18181b" />
      <polygon points="0,0 66,0 66,102 33,86 0,102" :fill="`url(#banner-${name}-${season})`" />
      <path
        d="M.75 102V.75H65.25V102"
        fill="none"
        :stroke="color"
        stroke-width="1.5"
        :stroke-dasharray="name ? undefined : '4 3'"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <TrophyIcon
      :place="1"
      :size="`${Math.round(width * 0.38)}px`"
      class="relative"
      :class="{ 'opacity-40 grayscale': !name }"
    />
    <p class="relative w-full truncate text-[11px] leading-tight font-bold text-surface-0">
      {{ name ?? 'TBD' }}
    </p>
    <p class="relative text-[10px] leading-tight font-semibold text-surface-0 tabular-nums">
      {{ season }}
    </p>
  </div>
</template>
