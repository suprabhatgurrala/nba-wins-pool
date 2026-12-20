<script setup lang="ts">
/** 1D / 7D / 30D / All, or a subset of them. */
import SegmentedControl from './SegmentedControl.vue'
import { RANGES, type Range } from '@/v2/utils/range'

withDefaults(defineProps<{ options?: { value: Range; label: string }[] }>(), {
  options: () => RANGES,
})
const model = defineModel<Range>({ required: true })
</script>

<template>
  <SegmentedControl v-model="model" :options="options" aria-label="Time range" />
</template>
