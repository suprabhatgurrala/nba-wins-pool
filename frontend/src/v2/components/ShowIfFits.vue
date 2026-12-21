<script setup lang="ts">
/**
 * One line of text that shows only when it fits whole in the space it's given: hidden rather than
 * cut off with an ellipsis. It takes the free width of a flex row (flex-1), so it re-checks on resize.
 */
import { useResizeObserver } from '@vueuse/core'
import { nextTick, onMounted, onUpdated, ref } from 'vue'

const el = ref<HTMLElement | null>(null)
const fits = ref(true)

function check() {
  const e = el.value
  if (e) fits.value = e.scrollWidth <= e.clientWidth
}

onMounted(() => nextTick(check))
onUpdated(check)
useResizeObserver(el, check)
</script>

<template>
  <span
    ref="el"
    class="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-center"
    :class="{ invisible: !fits }"
    ><slot
  /></span>
</template>
