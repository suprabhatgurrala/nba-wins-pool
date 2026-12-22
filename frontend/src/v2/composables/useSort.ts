/**
 * Column sorting for a table with SortHeader: a column's first tap sorts it its natural way (high to
 * low, unless `firstDir` says a column reads best low to high), the second reverses it, and the third
 * goes back to the table's own order: `initial`, or none (the rows as given).
 */
import { computed, ref, type Ref } from 'vue'

export type SortDir = 'desc' | 'asc'
export interface Sort<K extends string> {
  key: K
  dir: SortDir
}

export function useSort<K extends string>(
  options: { initial?: Sort<K>; firstDir?: (key: K) => SortDir } = {},
) {
  const chosen = ref(null) as Ref<Sort<K> | null>
  /** The sort in force: the one picked, else the table's own. */
  const sort = computed<Sort<K> | null>(() => chosen.value ?? options.initial ?? null)
  const first = (key: K): SortDir => options.firstDir?.(key) ?? 'desc'

  function toggle(key: K) {
    const s = sort.value
    if (s?.key !== key) chosen.value = { key, dir: first(key) }
    else if (s.dir === first(key)) chosen.value = { key, dir: s.dir === 'desc' ? 'asc' : 'desc' }
    else chosen.value = null
  }
  /** A column's direction for its SortHeader, or null when the table isn't sorted by it. */
  const dirOf = (key: K): SortDir | null => (sort.value?.key === key ? sort.value.dir : null)
  /** Back to the table's own order, e.g. when the sorted column is hidden. */
  const reset = () => (chosen.value = null)

  return { sort, toggle, dirOf, reset }
}
