/**
 * The pool pages. Both designs answer the same addresses, so links, bookmarks and link previews are the
 * same for everyone; each browser shows the design it has chosen (`readDesign` in v2/utils/prefs.ts).
 */
import type { RouteRecordRaw } from 'vue-router'
import PoolSeasonOverview from '../views/PoolSeasonOverview.vue'
import PoolHomeView from '../views/PoolHomeView.vue'
import ParticipantHistoryView from '../views/ParticipantHistoryView.vue'
import type { Design } from '@/v2/utils/prefs'

export function poolRoutes(design: Design): RouteRecordRaw[] {
  if (design === 'classic') {
    return [
      { path: '/pools/:slug/season/:season', name: 'pool-season', component: PoolSeasonOverview },
      {
        path: '/pools/:slug/participant/:name',
        name: 'pool-participant-history',
        component: ParticipantHistoryView,
      },
      { path: '/pools/:slug', name: 'pool', component: PoolHomeView },
      // The redesign's own addresses (games, stats, …) open the pool's page
      {
        path: '/pools/:slug/:rest(.*)',
        redirect: (to) => ({ name: 'pool', params: { slug: to.params.slug } }),
      },
    ]
  }
  return [
    // Shared pages (the pools list, auctions) link by the classic names, which open the redesign
    {
      path: '/pools/:slug',
      name: 'pool',
      redirect: (to) => ({
        name: 'v2-pool-overview',
        params: { slug: to.params.slug },
        query: to.query,
      }),
    },
    {
      path: '/pools/:slug/season/:season',
      name: 'pool-season',
      redirect: (to) => ({
        name: 'v2-pool-overview',
        params: { slug: to.params.slug },
        query: { ...to.query, season: to.params.season },
      }),
    },
    // The redesign
    {
      path: '/pools/:slug',
      meta: { keepScrollOnQuery: true },
      component: () => import('@/v2/views/PoolShell.vue'),
      children: [
        {
          path: '',
          name: 'v2-pool-overview',
          component: () => import('@/v2/views/OverviewView.vue'),
        },
        {
          path: 'games',
          name: 'v2-pool-games',
          component: () => import('@/v2/views/GamesView.vue'),
        },
        {
          path: 'games/:gameId',
          name: 'v2-pool-game',
          component: () => import('@/v2/views/GameView.vue'),
        },
        {
          path: 'stats',
          name: 'v2-pool-stats',
          component: () => import('@/v2/views/ComingSoonView.vue'),
        },
        // Pool brings together the rosters and the pool's history across seasons
        {
          path: 'pool',
          name: 'v2-pool-pool',
          component: () => import('@/v2/views/ComingSoonView.vue'),
        },
        // A roster's address opens the Pool tab
        {
          path: 'participant/:name',
          redirect: (to) => ({
            name: 'v2-pool-pool',
            params: { slug: to.params.slug },
            query: to.query,
          }),
        },
      ],
    },
  ]
}
