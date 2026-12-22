<script setup lang="ts">
/**
 * A short welcome to the new design: how to go back to the classic one, and what to set up. It opens
 * the first time a browser uses the new design, and not again once closed.
 */
import { computed } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { setting } from '@/v2/utils/prefs'
import { HOME } from '@/v2/utils/icons'
import AppIcon from './AppIcon.vue'

const seen = setting('seenDesignTip')
const visible = computed({
  get: () => !seen.value,
  set: (open) => (seen.value = !open),
})

const TIPS = [
  {
    icon: 'pi pi-replay',
    title: 'Go back anytime',
    text: 'Choose “Switch to the classic design” at the bottom of the menu.',
  },
  {
    icon: 'pi pi-star',
    title: 'Star your pools',
    text: 'Starred pools come first when you tap the pool’s name to switch.',
  },
  {
    icon: HOME,
    title: 'Pick a home pool',
    text: 'Opening the site takes you straight to it.',
  },
  {
    icon: 'pi pi-thumbtack',
    title: 'Pin your roster’s games',
    text: 'Choose your roster under “Auto-pin games” in the menu to see its games first.',
  },
]
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :draggable="false"
    header="Welcome to the new design (beta)"
    class="w-[calc(100vw-2rem)] sm:w-[28rem]"
  >
    <p class="text-sm text-surface-400">
      Everything here is in the menu (<i class="pi pi-bars text-xs" aria-label="☰"></i>) at the top
      right.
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
          <p class="text-sm text-surface-400">{{ tip.text }}</p>
        </div>
      </li>
    </ul>
    <template #footer>
      <Button label="Got it" class="w-full" autofocus @click="visible = false" />
    </template>
  </Dialog>
</template>
