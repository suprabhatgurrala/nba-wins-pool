/**
 * Whether an experiment (the menu's "Experiments") is on: this browser's choice, or its default until
 * one is made. To add one, add it to `Experiment` in prefs.ts, its default here and its switch to the menu.
 */
import { computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { experiments, type Experiment } from '@/v2/utils/prefs'

/** Line labels start off on phones, where the lines need the width. */
const DEFAULTS: Record<Experiment, boolean | 'exceptPhones'> = {
  winProbabilityLabels: 'exceptPhones',
  winProbabilityArea: false,
  winsRaceLabels: 'exceptPhones',
  winsRaceLast: false,
}

export function useExperiment(name: Experiment) {
  const isPhone = useMediaQuery('(max-width: 639px)')
  return computed<boolean>({
    get: () => {
      const byDefault = DEFAULTS[name]
      return experiments.value[name] ?? (byDefault === 'exceptPhones' ? !isPhone.value : byDefault)
    },
    set: (on) => (experiments.value = { ...experiments.value, [name]: on }),
  })
}
