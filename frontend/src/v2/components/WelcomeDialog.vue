<script setup lang="ts">
/**
 * A short welcome to the new design: what to set up, how to go back to the classic one, and
 * that it is still changing. It opens in the new design until this browser has closed it once.
 */
import { computed } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { setting } from '@/v2/utils/prefs'
import { HOME } from '@/v2/utils/icons'
import AppIcon from './AppIcon.vue'

const dismissed = setting('welcomeDismissed')
const visible = computed({
  get: () => !dismissed.value,
  set: (open) => (dismissed.value = !open),
})

const TIPS = [
  {
    icon: 'pi pi-star',
    title: 'Star your pools',
    text: 'They come first when you tap the pool’s name to switch.',
  },
  {
    icon: HOME,
    title: 'Pick a home pool',
    text: 'Opening the site takes you straight to it.',
  },
  {
    icon: 'pi pi-thumbtack',
    title: 'Pin your roster’s games',
    text: 'Set “Auto-pin games” to see them first on the Overview.',
  },
  {
    icon: 'pi pi-replay',
    title: 'Go back anytime',
    text: 'Choose “Switch to the classic design”.',
  },
]
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :draggable="false"
    header="Welcome to the beta"
    class="w-[calc(100vw-2rem)] sm:w-[28rem]"
  >
    <p class="text-xs text-surface-400 sm:text-sm">
      Find these in the menu (<i class="pi pi-bars text-xs" aria-label="☰"></i>) at the top right.
    </p>
    <ul class="mt-4 flex flex-col gap-4">
      <li v-for="tip in TIPS" :key="tip.title" class="flex gap-3">
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <AppIcon :icon="tip.icon" />
        </span>
        <div class="min-w-0">
          <p class="text-sm font-semibold">{{ tip.title }}</p>
          <p class="text-xs text-surface-400 sm:text-sm">{{ tip.text }}</p>
        </div>
      </li>
    </ul>
    <p
      class="mt-4 border-t border-[var(--p-content-border-color)] pt-3 text-xs text-surface-400 sm:text-sm"
    >
      The new design is still in active development, so expect things to change, move or break as we
      keep tweaking it.
    </p>
    <template #footer>
      <Button label="Got it" class="w-full" autofocus @click="visible = false" />
    </template>
  </Dialog>
</template>
