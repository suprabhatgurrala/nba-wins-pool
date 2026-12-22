<script setup lang="ts">
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import DesignBanner from '@/components/common/DesignBanner.vue'
import SiteHeader from '@/components/common/SiteHeader.vue'
import PoolHistory from '@/components/pool/PoolHistory.vue'
import { usePool } from '@/composables/usePool'
import { usePoolHistory } from '@/composables/usePoolHistory'
import { usePoolSeasons } from '@/composables/usePoolSeasons'
import { isUuid } from '@/utils/ids'

const route = useRoute()
const router = useRouter()

const { pool, error: poolError, loading: poolLoading, fetchPoolById, fetchPoolBySlug } = usePool()
const { history, error: historyError, loading: historyLoading, fetchPoolHistory } = usePoolHistory()
const { createPoolSeason } = usePoolSeasons()

const creatingSeason = ref(false)

async function handleCreateSeason(season: string) {
  if (!pool.value?.id) return
  creatingSeason.value = true
  try {
    await createPoolSeason(pool.value.id, { pool_id: pool.value.id, season })
    await fetchPoolHistory(pool.value.slug)
  } catch (e) {
    console.error('Failed to create season:', e)
  } finally {
    creatingSeason.value = false
  }
}

const seasonsPlayed = computed(() => history.value?.seasons.length ?? 0)
const earliestSeason = computed(() => {
  const seasons = history.value?.seasons
  return seasons && seasons.length ? seasons[seasons.length - 1].season : null
})

async function resolvePoolAndSlug() {
  const idOrSlug = (route.params.slug as string) || ''
  if (!idOrSlug) return
  if (!isUuid(idOrSlug)) {
    await Promise.all([fetchPoolBySlug(idOrSlug), fetchPoolHistory(idOrSlug)])
    return
  }

  // Canonicalize a UUID in the URL to the pool's slug
  await fetchPoolById(idOrSlug)
  const p = pool.value
  if (!p) return
  await router.replace({ name: 'pool', params: { slug: p.slug } })
  await fetchPoolHistory(p.slug)
}

watch(poolError, (err) => {
  if (err && String(err).includes('HTTP 404')) {
    router.replace({ name: 'not-found' })
  }
})

onMounted(() => {
  resolvePoolAndSlug()
})
</script>

<template>
  <SiteHeader>
    <template #top>
      <DesignBanner
        :path="`/pools/${route.params.slug}`"
        closed-detail="You can still try the new design (beta) from the menu (☰) on any season's page."
      />
    </template>
    <template #left>
      <Button
        icon="pi pi-home"
        variant="outlined"
        severity="secondary"
        @click="router.push({ name: 'pools' })"
        aria-label="Browse pools"
      />
    </template>
  </SiteHeader>
  <main>
    <div class="flex flex-col items-center pb-2 pt-2">
      <p v-if="!poolLoading" class="text-3xl font-extrabold text-center">{{ pool?.name }}</p>
      <p v-else-if="poolError">{{ poolError }}</p>
      <p v-else>Loading pool...</p>
      <p v-if="seasonsPlayed" class="text-sm font-medium text-surface-400 text-center">
        {{ seasonsPlayed }} season{{ seasonsPlayed === 1 ? '' : 's'
        }}<span v-if="earliestSeason"> · est. {{ earliestSeason }}</span>
      </p>
    </div>

    <AdaptiveWidth max="48rem" class="flex flex-col px-4 gap-4 pb-8">
      <PoolHistory
        :pool-slug="pool?.slug ?? (route.params.slug as string)"
        :history="history"
        :loading="historyLoading || poolLoading"
        :error="historyError || poolError"
        :creating-season="creatingSeason"
        @create-season="handleCreateSeason"
      />
    </AdaptiveWidth>
  </main>
</template>
