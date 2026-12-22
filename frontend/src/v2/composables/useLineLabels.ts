/**
 * Whether a chart names its lines at their right end. On by default, except on phones, where the lines
 * need the width; the menu's switch overrides that in this browser, whatever the screen.
 */
import { computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { lineLabels, type LabelledChart } from '@/v2/utils/prefs'

export function useLineLabels(chart: LabelledChart) {
  const isPhone = useMediaQuery('(max-width: 639px)')
  return computed<boolean>({
    get: () => lineLabels.value[chart] ?? !isPhone.value,
    set: (on) => (lineLabels.value = { ...lineLabels.value, [chart]: on }),
  })
}
