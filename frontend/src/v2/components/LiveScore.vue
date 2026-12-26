<script setup lang="ts">
/** A team's score: its digits roll when it changes, and it flashes green when the team scores. */
import { ref, watch } from 'vue'
import RollingText from './RollingText.vue'

const props = defineProps<{ score: number }>()

const FLASH_MS = 2000
const GREEN = 'var(--p-green-400)'

const el = ref<HTMLElement | null>(null)
let flash: Animation | undefined
watch(
  () => props.score,
  (score, old) => {
    // A correction can take points away: that rolls back without the flash
    if (score <= old) return
    flash?.cancel()
    // Green at once, held while the digits roll, then back to the text's own colour
    flash = el.value?.animate?.([{ color: GREEN }, { color: GREEN, offset: 0.6 }, {}], FLASH_MS)
  },
  { flush: 'post' },
)
</script>

<template>
  <span ref="el"><RollingText :text="score" /></span>
</template>
