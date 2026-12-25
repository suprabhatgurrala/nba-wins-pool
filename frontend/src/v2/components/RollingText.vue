<script setup lang="ts">
/**
 * Text whose digits roll to their new values when it changes, e.g. a score or a game clock. Give it
 * a `key` of what it's about (the game), so another game's numbers replace these without rolling.
 */
import { computed } from 'vue'
import { rollingParts } from '@/v2/utils/rolling'
import RollingDigit from './RollingDigit.vue'

const props = defineProps<{ text: string | number }>()

const parts = computed(() => rollingParts(String(props.text)))
</script>

<template>
  <span class="relative inline-flex whitespace-pre tabular-nums">
    <span class="sr-only">{{ text }}</span>
    <span aria-hidden="true" class="inline-flex">
      <template v-for="part in parts" :key="part.key">
        <RollingDigit v-if="part.digit" :value="Number(part.text)" :down="part.down" />
        <span v-else>{{ part.text }}</span>
      </template>
    </span>
  </span>
</template>
