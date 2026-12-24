import { onUnmounted, ref, shallowRef } from 'vue'
import {
  isNavigationFailure,
  NavigationFailureType,
  useRouter,
  type RouteLocationNormalized,
} from 'vue-router'

/** A page that opens sooner than this shows no spinner, so quick changes don't flash. */
const SPINNER_DELAY_MS = 150

/**
 * The page being opened while its code downloads (the router stays on the old page until then), and
 * whether that has taken long enough to show a spinner.
 */
export function usePendingRoute() {
  const router = useRouter()
  const pending = shallowRef<RouteLocationNormalized | null>(null)
  const slow = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function clear() {
    clearTimeout(timer)
    pending.value = null
    slow.value = false
  }

  const stop = [
    router.beforeEach((to) => {
      clearTimeout(timer)
      pending.value = to
      timer = setTimeout(() => (slow.value = true), SPINNER_DELAY_MS)
    }),
    router.afterEach((to, _from, failure) => {
      // An earlier tap ending mustn't hide the latest one. Tapping the page still open cancels both.
      if (to === pending.value || isNavigationFailure(failure, NavigationFailureType.duplicated))
        clear()
    }),
    router.onError((_err, to) => {
      if (to === pending.value) clear()
    }),
  ]
  onUnmounted(() => {
    clearTimeout(timer)
    stop.forEach((off) => off())
  })

  return { pending, slow }
}
