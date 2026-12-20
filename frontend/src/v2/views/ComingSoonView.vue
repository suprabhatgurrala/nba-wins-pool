<script setup lang="ts">
/** Placeholder for v2 tabs that aren't built yet; links to where the content lives today. */
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const route = useRoute()
const { slug, season } = usePoolContext()

const classic = computed(() => {
  switch (route.name) {
    case 'v2-pool-games':
      return {
        label: 'Games on the classic page',
        to: {
          name: 'pool-season',
          params: { slug: slug.value, season: season.value },
          query: { tab: 'games' },
        },
      }
    case 'v2-pool-pool':
      return {
        label: 'Rosters and history on the classic page',
        to: { name: 'pool', params: { slug: slug.value } },
      }
    case 'v2-pool-stats':
      return {
        label: 'Charts on the classic page',
        to: { name: 'pool-season', params: { slug: slug.value, season: season.value } },
      }
    default:
      return {
        label: 'Standings on the classic page',
        to: { name: 'pool-season', params: { slug: slug.value, season: season.value } },
      }
  }
})
</script>

<template>
  <AdaptiveWidth max="72rem" class="px-4 pb-8">
    <Card
      class="border-2 rounded-xl overflow-hidden border-[var(--p-content-border-color)]"
      :pt="{ body: 'p-0' }"
    >
      <template #content>
        <div class="flex flex-col items-center gap-2 p-8 text-center text-surface-400">
          <i class="pi pi-wrench text-3xl"></i>
          <p class="text-sm">This tab is part of the redesign and isn't built yet.</p>
          <RouterLink :to="classic.to" class="text-sm text-primary hover:underline">
            {{ classic.label }} →
          </RouterLink>
        </div>
      </template>
    </Card>
  </AdaptiveWidth>
</template>
