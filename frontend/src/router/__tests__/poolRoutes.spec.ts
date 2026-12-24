import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { poolRoutes } from '../poolRoutes'
import type { Design } from '@/v2/utils/prefs'

vi.mock('../../views/PoolSeasonOverview.vue', () => ({ default: {} }))
vi.mock('../../views/PoolHomeView.vue', () => ({ default: {} }))
vi.mock('../../views/ParticipantHistoryView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/PoolShell.vue', () => ({ default: {} }))
vi.mock('@/v2/views/OverviewView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/GamesView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/GameView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/StatsView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/PoolView.vue', () => ({ default: {} }))
vi.mock('@/v2/views/RosterView.vue', () => ({ default: {} }))

async function land(design: Design, to: string | object) {
  const router = createRouter({ history: createMemoryHistory(), routes: poolRoutes(design) })
  await router.push(to)
  const { name, query } = router.currentRoute.value
  return [name, query]
}

describe('pool routes', () => {
  it.each([
    ['/pools/sg', 'pool', {}],
    ['/pools/sg/season/2024-25', 'pool-season', {}],
    ['/pools/sg/participant/Ejnar', 'pool-participant-history', {}],
    ['/pools/sg/stats', 'pool', {}],
    ['/pools/sg/games/0022600384', 'pool', {}],
  ])('classic: %s opens %s', async (path, name, query) => {
    expect(await land('classic', path)).toEqual([name, query])
  })

  it.each([
    ['/pools/sg', 'v2-pool-overview', {}],
    ['/pools/sg/season/2024-25', 'v2-pool-overview', { season: '2024-25' }],
    ['/pools/sg/participant/Ejnar', 'v2-pool-roster', {}],
    ['/pools/sg/stats', 'v2-pool-stats', {}],
  ])('new: %s opens %s', async (path, name, query) => {
    expect(await land('new', path)).toEqual([name, query])
  })

  it('new: the classic names that shared pages link by open the redesign', async () => {
    expect(await land('new', { name: 'pool', params: { slug: 'sg' } })).toEqual([
      'v2-pool-overview',
      {},
    ])
    expect(
      await land('new', { name: 'pool-season', params: { slug: 'sg', season: '2024-25' } }),
    ).toEqual(['v2-pool-overview', { season: '2024-25' }])
  })
})
