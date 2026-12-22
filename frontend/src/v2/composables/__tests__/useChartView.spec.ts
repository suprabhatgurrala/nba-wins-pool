import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useChartView } from '@/v2/composables/useChartView'

describe('useChartView', () => {
  it('shows the first view until one is picked, and again when the pick is no longer offered', () => {
    const views = ref([{ value: 'pie' }, { value: 'area' }, { value: 'lines' }])
    const view = useChartView(views)
    expect(view.value).toBe('pie')
    view.value = 'area'
    expect(view.value).toBe('area')
    views.value = [{ value: 'pie' }, { value: 'lines' }]
    expect(view.value).toBe('pie')
  })
})
