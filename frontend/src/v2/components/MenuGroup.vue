<script setup lang="ts">
/**
 * A labelled group of MenuRows in one rounded box, as in a settings list. Without `label`, just the box.
 * `note` follows the label in plain grey text.
 */
import { labelClass } from '@/v2/utils/ui'

defineProps<{ label?: string; note?: string }>()
</script>

<template>
  <section class="flex flex-col gap-2">
    <p v-if="label" :class="[labelClass, 'px-1']">
      {{ label }}
      <span v-if="note" class="font-normal normal-case tracking-normal text-surface-500">{{
        note
      }}</span>
    </p>
    <div class="overflow-hidden rounded-xl border border-surface-700 bg-surface-900/50">
      <slot />
    </div>
    <slot name="after" />
  </section>
</template>
