import { createRouter, createWebHistory } from 'vue-router'
import AuctionOverview from '../views/AuctionOverview.vue'
import PoolsList from '../views/PoolsList.vue'
import NotFound from '../views/NotFound.vue'
import HomeView from '../views/HomeView.vue'
import DocsIndexView from '../views/DocsIndexView.vue'
import DocsArticleView from '../views/DocsArticleView.vue'
import { docsArticles } from '@/docs/registry'
import { homePoolSlug, readDesign } from '@/v2/utils/prefs'
import { poolRoutes, preloadPoolPages } from './poolRoutes'

// The pool pages answer the same addresses in both designs; this browser's choice picks which
const design = readDesign()

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from) {
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    // v2 keeps the page where it is when only the query changes (range, season)
    if (to.meta.keepScrollOnQuery && to.path === from.path) return false
    return { top: 0 }
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      // Opening the site lands on the home pool, if this browser uses the redesign and has one.
      // Links to the home page from inside the app (the logo) still reach it.
      beforeEnter: (_to, from) => {
        if (design !== 'new' || from.matched.length || !homePoolSlug.value) return true
        return { name: 'v2-pool-overview', params: { slug: homePoolSlug.value } }
      },
    },
    {
      path: '/docs',
      name: 'docs-index',
      component: DocsIndexView,
      meta: {
        title: 'Docs',
      },
    },
    ...docsArticles.map((article) => ({
      path: article.path,
      name: article.name,
      component: DocsArticleView,
      meta: {
        title: article.title,
        description: article.description,
      },
    })),
    ...poolRoutes(design),
    {
      path: '/pools',
      name: 'pools',
      component: PoolsList,
    },
    {
      path: '/auctions/:auctionId',
      name: 'auction-overview',
      component: AuctionOverview,
    },
    {
      path: '/404',
      name: 'not-found',
      component: NotFound,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'not-found' },
    },
  ],
})

router.afterEach((to) => {
  const title = to.meta.title
  document.title = typeof title === 'string' ? `${title} | NBA Wins Pool` : 'NBA Wins Pool'
})

const RELOADED_AT_KEY = 'wp.staleTabReloadedAt'
const RELOAD_RETRY_MS = 10_000
const failedDownloads = new WeakSet<Error>()
window.addEventListener('vite:preloadError', (event) => failedDownloads.add(event.payload))

/** Load `path` from the server, as a deploy deletes the page files an open tab still asks for; false if that was just tried. */
function reloadInto(path: string): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < RELOAD_RETRY_MS) return false
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.assign(path)
  return true
}

// Global error handler: reload into the page if its download failed, else redirect to 404
router.onError((err, to) => {
  if (failedDownloads.has(err) && reloadInto(to.fullPath)) return
  if (router.currentRoute.value.name !== 'not-found') {
    console.error('Router error:', err)
    router.replace({ name: 'not-found' }).catch(() => {})
  }
})

// Once the first page is up and its data has had a head start, fetch the rest of the redesign
const PRELOAD_DELAY_MS = 1000
if (design === 'new')
  router.isReady().then(
    () => setTimeout(preloadPoolPages, PRELOAD_DELAY_MS),
    () => {},
  )

export default router
