<script setup lang="ts">
/**
 * A spinner in place of content while it loads. `lg` is for a whole page, `md` for a card or list,
 * and `sm` goes inline, adding no height. `label` is what screen readers hear; `text` also shows
 * under the spinner, for the big views.
 */
withDefaults(defineProps<{ label: string; size?: 'sm' | 'md' | 'lg'; text?: string }>(), {
  size: 'md',
  text: undefined,
})

const boxClass = { sm: '', md: 'py-10', lg: 'py-10' }
const iconClass = { sm: 'text-xl', md: 'text-2xl', lg: 'text-3xl' }
</script>

<template>
  <div
    class="text-center text-surface-400"
    :class="boxClass[size]"
    role="status"
    :aria-label="label"
  >
    <i class="pi pi-spinner pi-spin" :class="iconClass[size]" aria-hidden="true"></i>
    <p v-if="text" class="mt-2 text-sm" aria-hidden="true">{{ text }}</p>
  </div>
</template>
