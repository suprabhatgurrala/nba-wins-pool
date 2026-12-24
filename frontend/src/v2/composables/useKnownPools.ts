import { computed, ref, watch, type Ref } from 'vue'
import type { PoolSummary, SeasonPage } from '@/types/pool'

/**
 * Names and seasons of the pools opened in this visit or picked from the list, so switching pools
 * shows the header before the new one loads. `summary` is the pool at `slug`, once known.
 */
export function useKnownPools(slug: Ref<string>, page: Ref<SeasonPage | null>) {
  const known = ref(new Map<string, PoolSummary>())
  const remember = (pool: PoolSummary) => known.value.set(pool.slug, pool)

  watch(page, (p) => {
    if (!p) return
    const { id, name } = p.pool
    remember({ id, slug: slug.value, name: p.overview?.name || name, seasons: p.seasons })
  })

  return { summary: computed(() => known.value.get(slug.value) ?? null), remember }
}
