<script setup lang="ts">
/**
 * One row of a menu group: an icon tile, a title with an optional grey line under it, and a trailing
 * mark (`chevron` for somewhere to go, `plus` for something to create). A button by default; `as="div"`
 * for a row that holds its own control (in the default slot, on the right), or `as="label"` to make the
 * whole row work a switch. Without an icon, the title still lines up with the rows above.
 */
withDefaults(
  defineProps<{
    icon?: string
    title: string
    sub?: string
    trailing?: 'chevron' | 'plus' | 'spinner'
    as?: 'button' | 'div' | 'label'
    disabled?: boolean
  }>(),
  { icon: undefined, sub: undefined, trailing: undefined, as: 'button', disabled: false },
)
</script>

<template>
  <component
    :is="as"
    :type="as === 'button' ? 'button' : undefined"
    :disabled="as === 'button' ? disabled : undefined"
    class="flex w-full items-center gap-3 border-t border-[var(--p-content-border-color)] px-3 py-2.5 text-left text-sm transition-colors first:border-t-0 disabled:opacity-40"
    :class="{
      'hover:bg-surface-800/50 disabled:hover:bg-transparent': as !== 'div',
      'cursor-pointer': as === 'label',
    }"
  >
    <span v-if="!icon" class="w-7 shrink-0"></span>
    <span
      v-else
      class="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-800 text-[13px] text-surface-400"
    >
      <i :class="icon"></i>
    </span>
    <span class="flex min-w-0 flex-1 flex-col leading-tight">
      <slot name="title">{{ title }}</slot>
      <span v-if="sub" class="text-xs text-surface-400">{{ sub }}</span>
    </span>
    <slot />
    <i
      v-if="trailing"
      class="pi text-xs text-surface-500"
      :class="{
        'pi-chevron-right': trailing === 'chevron',
        'pi-plus': trailing === 'plus',
        'pi-spinner pi-spin': trailing === 'spinner',
      }"
    ></i>
  </component>
</template>
