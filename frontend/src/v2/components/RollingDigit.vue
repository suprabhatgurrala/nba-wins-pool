<script setup lang="ts">
/** One digit of a RollingText: rolls to its new value like an odometer wheel. */
import { ref, watch } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import { rollSteps } from '@/v2/utils/rolling'

const props = defineProps<{ value: number; down?: boolean }>()

const ROLL_MS = 700

const reel = ref<HTMLElement | null>(null)
const reducedMotion = usePreferredReducedMotion()

/** The reel holds 0–9 three times and rests on the middle set, so it can roll either way past 0. */
const at = (row: number) => `translateY(${(-row * 100) / 30}%)`

let rolling: Animation | undefined
watch(
  () => props.value,
  (value, old) => {
    rolling?.cancel()
    if (reducedMotion.value === 'reduce') return
    const end = 10 + value
    const start = end - rollSteps(old, value, props.down)
    rolling = reel.value?.animate?.([{ transform: at(start) }, { transform: at(end) }], {
      duration: ROLL_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
  },
  { flush: 'post' },
)
</script>

<template>
  <span class="digit">
    <!-- Holds the digit's width and baseline; the reel is what shows -->
    <span class="invisible">{{ value }}</span>
    <span ref="reel" class="reel" :style="{ transform: at(10 + value) }"></span>
  </span>
</template>

<style scoped>
.digit {
  position: relative;
  display: inline-block;
  /* Unlike clip-path, keeps the tall reel from making its surroundings scroll */
  overflow: clip;
}

.reel {
  position: absolute;
  top: 0;
  left: 0;
}

.reel::before {
  content: '0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9\A 0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9\A 0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9';
  display: block;
  white-space: pre;
}
</style>
