<script setup lang="ts">
/**
 * A labelled group of MenuRows in one rounded box, as in a settings list. Without `label`, just the box.
 * `icon` goes before the label and `note` follows it in plain grey text. With `v-model:open`, the label
 * is a button that folds the box.
 */
import { labelClass } from '@/v2/utils/ui'
import AppIcon from './AppIcon.vue'

defineProps<{ label?: string; icon?: string; note?: string }>()
/** Undefined when the group doesn't fold (said outright, or Vue reads a missing boolean as false). */
const open = defineModel<boolean | undefined>('open', { default: undefined })
</script>

<template>
  <section class="flex flex-col gap-2">
    <component
      :is="open === undefined ? 'p' : 'button'"
      v-if="label"
      :type="open === undefined ? undefined : 'button'"
      :aria-expanded="open"
      :class="[
        labelClass,
        'flex items-center gap-1.5 px-1 text-left',
        { 'hover:text-surface-0': open !== undefined },
      ]"
      @click="open !== undefined && (open = !open)"
    >
      <AppIcon v-if="icon" :icon="icon" class="text-[13px]" />
      <span>
        {{ label }}
        <span v-if="note" class="font-normal normal-case tracking-normal text-surface-500">{{
          note
        }}</span>
      </span>
      <i
        v-if="open !== undefined"
        class="pi pi-chevron-down ml-auto text-xs text-surface-500 transition-transform"
        :class="{ 'rotate-180': open }"
      ></i>
    </component>
    <div
      v-if="open !== false"
      class="overflow-hidden rounded-xl border border-surface-700 bg-surface-900/50"
    >
      <slot />
    </div>
    <slot name="after" />
  </section>
</template>
