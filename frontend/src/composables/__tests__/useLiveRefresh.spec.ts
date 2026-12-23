import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, type EffectScope } from 'vue'
import {
  IDLE_REFRESH_MS,
  LIVE_REFRESH_MS,
  refreshInterval,
  useLiveRefresh,
} from '@/composables/useLiveRefresh'
import type { TodayGame } from '@/types/leaderboard'

const NOW = new Date('2026-12-23T00:00:00Z').getTime()
const MINUTE = 60_000
const TICK = 5_000

/** A game tipping off `minutes` from NOW, in the backend's format: UTC without a Z. */
const game = (status: 1 | 2 | 3, minutes = 0) =>
  ({
    status,
    game_time: new Date(NOW + minutes * MINUTE).toISOString().slice(0, 19),
  }) as TodayGame

describe('refreshInterval', () => {
  it('uses the live pace while a game is live', () => {
    expect(refreshInterval([game(3), game(2)], NOW)).toBe(LIVE_REFRESH_MS)
  })

  it('uses the live pace around tip-off, including late starts', () => {
    expect(refreshInterval([game(1, 4)], NOW)).toBe(LIVE_REFRESH_MS)
    expect(refreshInterval([game(1, -30)], NOW)).toBe(LIVE_REFRESH_MS)
  })

  it('is idle otherwise', () => {
    expect(refreshInterval(null, NOW)).toBe(IDLE_REFRESH_MS)
    expect(refreshInterval([game(3), game(1, 60)], NOW)).toBe(IDLE_REFRESH_MS)
    expect(refreshInterval([game(1, -4 * 60)], NOW)).toBe(IDLE_REFRESH_MS)
    expect(refreshInterval([{ ...game(1), game_time: null }], NOW)).toBe(IDLE_REFRESH_MS)
  })
})

describe('useLiveRefresh', () => {
  let scope: EffectScope
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  const refresh = vi.fn<() => Promise<boolean>>()
  const games = ref<TodayGame[] | null>(null)
  const enabled = ref(true)
  const start = () => scope.run(() => useLiveRefresh({ games, enabled, refresh }))!

  function show(state: DocumentVisibilityState) {
    visibility.mockReturnValue(state)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    scope = effectScope()
    visibility.mockReturnValue('visible')
    refresh.mockReset().mockResolvedValue(true)
    games.value = [game(2)]
    enabled.value = true
  })
  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
  })

  it('refreshes at the live pace during games', async () => {
    start()
    await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS - TICK)
    expect(refresh).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(TICK)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('picks up tip-off on a page opened before the game', async () => {
    games.value = [game(1, 20)]
    start()
    await vi.advanceTimersByTimeAsync(14 * MINUTE)
    const idle = refresh.mock.calls.length
    expect(idle).toBeLessThanOrEqual(3)
    await vi.advanceTimersByTimeAsync(6 * MINUTE)
    expect(refresh.mock.calls.length - idle).toBeGreaterThanOrEqual(9)
  })

  it('does nothing while hidden, then catches up as soon as it is shown', async () => {
    start()
    show('hidden')
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(refresh).not.toHaveBeenCalled()
    show('visible')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('does not refetch on a quick switch away and back', () => {
    start()
    show('hidden')
    vi.advanceTimersByTime(TICK)
    show('visible')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('counts other loads as fresh', async () => {
    const { markLoaded } = start()
    await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS - TICK)
    markLoaded()
    await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS - TICK)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('retries a failure at the live pace, even when no games are on', async () => {
    games.value = []
    refresh.mockResolvedValueOnce(false)
    start()
    await vi.advanceTimersByTimeAsync(IDLE_REFRESH_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS)
    expect(refresh).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('never overlaps refreshes', async () => {
    refresh.mockReturnValue(new Promise(() => {}))
    start()
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('stays off when disabled and after the page is left', async () => {
    enabled.value = false
    start()
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    enabled.value = true
    scope.stop()
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    show('visible')
    expect(refresh).not.toHaveBeenCalled()
  })
})
