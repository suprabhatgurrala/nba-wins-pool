/** Starred pools and the home pool, by slug, remembered in this browser (see prefs.ts). */
import { computed } from 'vue'
import { homePoolSlug, starredSlugs } from '@/v2/utils/prefs'

export function useStarredPools() {
  const starred = computed(() => new Set(starredSlugs.value))

  function isStarred(slug: string) {
    return starred.value.has(slug)
  }

  function toggleStar(slug: string) {
    if (isStarred(slug)) {
      starredSlugs.value = starredSlugs.value.filter((s) => s !== slug)
      // Home lives among the starred pools, so unstarring it clears home too
      if (homePoolSlug.value === slug) homePoolSlug.value = null
    } else {
      starredSlugs.value = [...starredSlugs.value, slug]
    }
  }

  function isHome(slug: string) {
    return homePoolSlug.value === slug
  }

  /** Make a pool home (starring it if needed), or clear home if it already is. */
  function toggleHome(slug: string) {
    if (isHome(slug)) {
      homePoolSlug.value = null
      return
    }
    if (!isStarred(slug)) starredSlugs.value = [...starredSlugs.value, slug]
    homePoolSlug.value = slug
  }

  return { starred, isStarred, toggleStar, isHome, toggleHome }
}
