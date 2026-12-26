import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reloadIfStale } from '../staleTab'

function failedDownload() {
  const err = new TypeError('Importing a module script failed.')
  window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: err }))
  return err
}

describe('reloadIfStale', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('loads the requested page when its download failed', () => {
    const load = vi.fn()
    expect(reloadIfStale(failedDownload(), '/pools/sg/stats?range=7d', load)).toBe(true)
    expect(load).toHaveBeenCalledExactlyOnceWith('/pools/sg/stats?range=7d')
  })

  it('leaves other errors alone', () => {
    const load = vi.fn()
    expect(reloadIfStale(new Error('bug in a guard'), '/pools/sg', load)).toBe(false)
    expect(load).not.toHaveBeenCalled()
  })

  it('gives up when a reload just failed to help, then recovers from a later deploy', () => {
    const load = vi.fn()
    reloadIfStale(failedDownload(), '/pools/sg/stats', load)
    expect(reloadIfStale(failedDownload(), '/pools/sg/stats', load)).toBe(false)
    vi.advanceTimersByTime(60_000)
    expect(reloadIfStale(failedDownload(), '/pools/sg/stats', load)).toBe(true)
    expect(load).toHaveBeenCalledTimes(2)
  })
})
