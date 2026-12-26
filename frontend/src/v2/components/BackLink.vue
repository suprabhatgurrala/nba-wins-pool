<script setup lang="ts">
/**
 * The back link at the top of a sub-page (a game, a roster). When the page was opened from another
 * page of the same pool, it names that page and goes back to it, keeping its scroll and filters;
 * opened directly, it goes to the parent page (`to`, `label`).
 */
import { computed } from 'vue'
import { linkClass } from '@/v2/utils/ui'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'

const props = defineProps<{ to: RouteLocationRaw; label: string }>()

const route = useRoute()
const router = useRouter()

const LABELS: Record<string, string> = {
  'v2-pool-overview': 'Overview',
  'v2-pool-games': 'All games',
  'v2-pool-game': 'Game',
  'v2-pool-stats': 'Stats',
  'v2-pool-pool': 'Pool',
}

/** The page before this one in the tab's history, when it's another page of this pool. */
const previous = computed(() => {
  void route.fullPath // re-read history.state on every navigation
  const back = window.history.state?.back
  if (typeof back !== 'string') return null
  const prev = router.resolve(back)
  const name = String(prev.name ?? '')
  if (!name.startsWith('v2-pool-') || name === route.name) return null
  if (prev.params.slug !== route.params.slug) return null
  const label = name === 'v2-pool-roster' ? String(prev.params.name) : LABELS[name]
  return label ? { href: back, label } : null
})

function goBack(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  router.back()
}
</script>

<template>
  <RouterLink v-slot="{ href, navigate }" :to="previous?.href ?? props.to" custom>
    <a
      :href="href"
      class="inline-flex items-center gap-1"
      :class="linkClass"
      @click="previous ? goBack($event) : navigate($event)"
    >
      <i class="pi pi-chevron-left text-xs"></i>{{ previous?.label ?? props.label }}
    </a>
  </RouterLink>
</template>
