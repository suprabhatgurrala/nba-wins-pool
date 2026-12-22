import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useExperiment } from '@/v2/composables/useExperiment'
import { experiments } from '@/v2/utils/prefs'

const isPhone = ref(false)
vi.mock('@/v2/composables/useIsPhone', () => ({ useIsPhone: () => isPhone }))

describe('useExperiment', () => {
  beforeEach(() => {
    experiments.value = {}
    isPhone.value = false
  })

  it('has line labels on by default, except on phones', () => {
    const labels = useExperiment('winsRaceLabels')
    expect(labels.value).toBe(true)
    isPhone.value = true
    expect(labels.value).toBe(false)
  })

  it('keeps a choice whatever the screen, and stores only that one', () => {
    const labels = useExperiment('winsRaceLabels')
    labels.value = false
    expect(labels.value).toBe(false)
    isPhone.value = true
    labels.value = true
    isPhone.value = false
    expect(labels.value).toBe(true)
    expect(experiments.value).toEqual({ winsRaceLabels: true })
  })

  it('has the extra charts off by default', () => {
    expect(useExperiment('winProbabilityAreaChart').value).toBe(false)
    expect(useExperiment('winsRaceLastPlaceChart').value).toBe(false)
  })
})
