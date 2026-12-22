<script setup lang="ts">
/**
 * The redesign's gold, silver and bronze trophies. With `year`, the year trophy: the season on a plaque on the brown stand.
 */
import { computed } from 'vue'
import bronze from '@/assets/trophies/bronze.svg'
import bronzeYear from '@/assets/trophies/bronze-year.svg?raw'
import gold from '@/assets/trophies/gold.svg'
import goldYear from '@/assets/trophies/gold-year.svg?raw'
import silver from '@/assets/trophies/silver.svg'
import silverYear from '@/assets/trophies/silver-year.svg?raw'

const props = withDefaults(defineProps<{ place: 1 | 2 | 3; size?: string; year?: string }>(), {
  size: '1em',
  year: undefined,
})
const SRC = { 1: gold, 2: silver, 3: bronze } as const
const YEAR_SVG = { 1: goldYear, 2: silverYear, 3: bronzeYear } as const
const LABEL = { 1: 'Champion', 2: 'Second', 3: 'Third' } as const

/** The year trophy's markup, with this season on the plaque and sized to `size`. */
const yearSvg = computed(() =>
  props.year
    ? YEAR_SVG[props.place]
        .replace('>22-23<', `>${props.year.replace(/[^0-9-]/g, '')}<`)
        .replace('width="96" height="96"', 'width="100%" height="100%"')
        // The asset names Inter, which the app doesn't load: use the system sans instead
        .replace('font-family="Inter"', 'font-family="ui-sans-serif, system-ui, sans-serif"')
    : '',
)
</script>

<template>
  <!-- The markup is our own asset; the year is reduced to digits and dashes -->
  <!-- eslint-disable vue/no-v-html -->
  <span
    v-if="props.year"
    class="inline-block shrink-0 select-none"
    role="img"
    :aria-label="`${LABEL[props.place]} ${props.year}`"
    :title="`${LABEL[props.place]} ${props.year}`"
    :style="{ width: props.size, height: props.size }"
    v-html="yearSvg"
  ></span>
  <!-- eslint-enable vue/no-v-html -->
  <img
    v-else
    :src="SRC[props.place]"
    :alt="LABEL[props.place]"
    :title="LABEL[props.place]"
    draggable="false"
    class="shrink-0 select-none"
    :style="{ width: props.size, height: props.size }"
  />
</template>
