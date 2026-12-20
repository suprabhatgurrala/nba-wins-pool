<script setup lang="ts">
/** A clickable column header: high to low, low to high, then off (back to rank order). */
import ColumnHeader from '@/components/common/ColumnHeader.vue'

export type SortDir = 'desc' | 'asc' | null

/** `tag`: a small grey note after the label, e.g. the range. */
defineProps<{ full: string; short?: string; tag?: string; dir: SortDir }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="flex items-center gap-1"
    :class="{ 'text-primary': dir }"
    :aria-sort="dir === 'desc' ? 'descending' : dir === 'asc' ? 'ascending' : 'none'"
    @click.stop="emit('toggle')"
  >
    <ColumnHeader :full="full" :short="short" />
    <span v-if="tag" class="text-[0.7em] text-surface-400">{{ tag }}</span>
    <i
      class="pi text-[0.6rem]! opacity-80"
      :class="
        dir === 'desc'
          ? 'pi-sort-amount-down'
          : dir === 'asc'
            ? 'pi-sort-amount-up-alt'
            : 'pi-sort-alt text-surface-500'
      "
      aria-hidden="true"
    ></i>
  </button>
</template>
