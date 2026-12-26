<script setup lang="ts">
/**
 * The season's rosters by name, each with its teams and linking to its roster page. Reads the live
 * season data rather than the cached history, so rosters added from the menu show up at once.
 */
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Card from 'primevue/card'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import { teamLogo } from '@/v2/utils/teamLogo'
import { cardClass, cardPt, tileArrow } from '@/v2/utils/ui'
import CardHeader from './CardHeader.vue'

const { page, leaderboard, links } = usePoolContext()

const rosters = computed(() =>
  (page.value?.rosters ?? [])
    .map(({ name }) => ({
      name,
      teams: (leaderboard.team.value ?? []).filter((t) => t.name === name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
</script>

<template>
  <Card v-if="page" :class="cardClass" :pt="cardPt">
    <template #header>
      <CardHeader icon="pi pi-users" title="Rosters" />
    </template>
    <template #content>
      <p v-if="!rosters.length" class="px-4 pt-1 pb-4 text-sm text-surface-400">No rosters yet.</p>
      <nav v-else class="mt-2 flex flex-col">
        <RouterLink
          v-for="r in rosters"
          :key="r.name"
          :to="links.roster(r.name)"
          class="group flex items-center gap-3 border-t border-[var(--p-content-border-color)] px-4 py-2.5 text-sm transition-colors hover:bg-surface-800/50"
        >
          <span class="flex min-w-0 flex-1 items-center gap-0.5 font-semibold">
            <span class="truncate">{{ r.name }}</span>
            <i class="pi pi-angle-right text-xs text-surface-500" :class="tileArrow"></i>
          </span>
          <span class="flex shrink-0 items-center gap-1.5">
            <img
              v-for="t in r.teams"
              :key="t.abbreviation"
              :src="teamLogo(t.logo_url)"
              :alt="t.abbreviation"
              :title="t.team"
              class="size-5 object-contain"
            />
          </span>
        </RouterLink>
      </nav>
    </template>
  </Card>
</template>
