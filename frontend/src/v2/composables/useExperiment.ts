/**
 * Whether one of the menu's experiments is on: this browser's choice, or its default until one is made.
 *
 * To add an experiment: name it in `Experiment` (prefs.ts), give it a default here, and a switch in
 * MenuExperiments.
 */
import { computed } from 'vue'
import { experiments, type Experiment } from '@/v2/utils/prefs'
import { useIsPhone } from './useIsPhone'

/** `exceptPhones` is on, but off on phones: line labels take width the lines need there. */
const DEFAULTS: Record<Experiment, boolean | 'exceptPhones'> = {
  winProbabilityLabels: 'exceptPhones',
  winProbabilityAreaChart: false,
  winsRaceLabels: 'exceptPhones',
  winsRaceLastPlaceChart: false,
}

export function useExperiment(name: Experiment) {
  const isPhone = useIsPhone()
  return computed<boolean>({
    get: () => {
      const byDefault = DEFAULTS[name]
      return experiments.value[name] ?? (byDefault === 'exceptPhones' ? !isPhone.value : byDefault)
    },
    set: (on) => (experiments.value = { ...experiments.value, [name]: on }),
  })
}
