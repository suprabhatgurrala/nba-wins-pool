/**
 * The pool pages. Both designs answer the same addresses, so links, bookmarks and link previews are the
 * same for everyone; each browser shows the design it has chosen (`readDesign` in v2/utils/prefs.ts).
 */
import type { RouteRecordRaw } from 'vue-router'
import PoolSeasonOverview from '../views/PoolSeasonOverview.vue'
import PoolHomeView from '../views/PoolHomeView.vue'
import ParticipantHistoryView from '../views/ParticipantHistoryView.vue'
import type { Design } from '@/v2/utils/prefs'

/** The redesign's pages, each downloaded on its own. */
const pages = {
  OverviewView: () => import('@/v2/views/OverviewView.vue'),
  GamesView: () => import('@/v2/views/GamesView.vue'),
  GameView: () => import('@/v2/views/GameView.vue'),
  StatsView: () => import('@/v2/views/StatsView.vue'),
  PoolView: () => import('@/v2/views/PoolView.vue'),
  RosterView: () => import('@/v2/views/RosterView.vue'),
}
/** The game page downloads with the shell, so on a slow connection a tapped game still opens at once. */
const PoolShell = () =>
  Promise.all([import('@/v2/views/PoolShell.vue'), pages.GameView()]).then(([shell]) => shell)

/** Download the redesign's pages ahead of time, so its tabs open at once. */
export function preloadPoolPages() {
  // One that fails is downloaded again when it's opened
  for (const load of [PoolShell, ...Object.values(pages)]) load().catch(() => {})
}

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
      component: PoolShell,
      children: [
        {
          path: '',
          name: 'v2-pool-overview',
          component: pages.OverviewView,
        },
        {
          path: 'games',
          name: 'v2-pool-games',
          component: pages.GamesView,
        },
        {
          path: 'games/:gameId',
          name: 'v2-pool-game',
          component: pages.GameView,
        },
        {
          path: 'stats',
          name: 'v2-pool-stats',
          component: pages.StatsView,
        },
        // Pool brings together the rosters and the pool's history across seasons
        {
          path: 'pool',
          name: 'v2-pool-pool',
          component: pages.PoolView,
        },
        {
          path: 'participant/:name',
          name: 'v2-pool-roster',
          component: pages.RosterView,
        },
      ],
    },
  ]
}
