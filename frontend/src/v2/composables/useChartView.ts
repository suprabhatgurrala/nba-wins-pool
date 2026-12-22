/**
 * The view a chart card shows, out of `views`: the first until one is picked, and again when the picked
 * one is no longer offered (its experiment was switched off).
 */
import { computed, ref, type Ref } from 'vue'

export function useChartView<T extends string>(views: Readonly<Ref<{ value: T }[]>>) {
  const picked = ref<T | null>(null) as Ref<T | null>
  return computed<T>({
    get: () => (views.value.find((v) => v.value === picked.value) ?? views.value[0]!).value,
    set: (view) => (picked.value = view),
  })
}
