<script setup lang="ts">
/**
 * A short welcome to the new design: what's new, what to set up, how to go back to the classic one, and
 * that it is still changing. It opens in the new design until this browser has closed it once.
 */
import { computed } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import { useStarredPools } from '@/v2/composables/useStarredPools'
import { homePoolSlug, setting } from '@/v2/utils/prefs'
import { HOME } from '@/v2/utils/icons'
import AppIcon from './AppIcon.vue'

const dismissed = setting('welcomeDismissed')
const visible = computed({
  get: () => !dismissed.value,
  set: (open) => (dismissed.value = !open),
})

const { slug, page } = usePoolContext()
const { isStarred, isHome, toggleHome } = useStarredPools()
const poolName = computed(() => page.value?.overview?.name || page.value?.pool?.name || 'this pool')
/** Offer to make this pool home, unless it is starred or another pool is home already. */
const offerHome = computed(() => !isStarred(slug.value) && !homePoolSlug.value)

const TIPS = [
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
    aria-labelledby="welcome-title"
    class="w-[calc(100vw-2rem)] sm:w-[28rem]"
    :pt="{ header: '!pb-1' }"
  >
    <template #header>
      <p id="welcome-title" class="flex items-center gap-2 text-xl font-semibold">
        <i class="pi pi-sparkles text-primary" aria-hidden="true"></i>
        Welcome to the beta
      </p>
    </template>
    <p class="text-sm">Box scores, charts, insights, and more</p>
    <p class="mt-3 text-xs text-surface-400 sm:text-sm">
      Some tips to get you started, all in the
      <!-- The header's menu button, in miniature -->
      <span
        class="mx-0.5 inline-flex size-6 items-center justify-center rounded-md border border-surface-700 align-middle"
        role="img"
        aria-label="Menu"
        ><i class="pi pi-bars text-[11px]"></i
      ></span>
      menu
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
    <div
      class="mt-4 flex items-center gap-3 border-t border-[var(--p-content-border-color)] pt-3 text-xs text-surface-400 sm:text-sm"
    >
      <span class="flex w-9 shrink-0 justify-center">
        <i class="pi pi-wrench" aria-hidden="true"></i>
      </span>
      <p>
        The new design is still in active development, so expect things to change, move or break as
        we keep tweaking it.
      </p>
    </div>
    <template #footer>
      <div class="flex w-full min-w-0 flex-col gap-3">
        <p
          v-if="isHome(slug)"
          class="flex h-10 items-center justify-center gap-2 text-sm text-surface-400"
          role="status"
        >
          <AppIcon :icon="HOME" filled class="shrink-0 text-primary" />
          <span class="truncate">{{ poolName }} is your home pool</span>
        </p>
        <Button
          v-else-if="offerHome"
          variant="outlined"
          class="h-10 w-full min-w-0"
          @click="toggleHome(slug)"
        >
          <AppIcon :icon="HOME" class="shrink-0" />
          <!-- A long name shortens, never the words around it -->
          <span class="flex min-w-0 gap-1 text-sm">
            <span class="shrink-0">Make</span>
            <span class="truncate">{{ poolName }}</span>
            <span class="shrink-0">my home</span>
          </span>
        </Button>
        <Button label="Got it" class="h-10 w-full" autofocus @click="visible = false" />
      </div>
    </template>
  </Dialog>
</template>
