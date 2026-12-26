/** Recovers a tab left open across a deploy, whose not-yet-downloaded pages are gone from the server. */
const RELOADED_AT_KEY = 'wp.staleTabReloadedAt'
const RETRY_AFTER_MS = 10_000

const failedDownloads = new WeakSet<Error>()
window.addEventListener('vite:preloadError', (event) => failedDownloads.add(event.payload))

/** Load `path` from the server if `err` is a failed page download; false if it isn't, or a reload just failed to help. */
export function reloadIfStale(
  err: unknown,
  path: string,
  load: (path: string) => void = (p) => window.location.assign(p),
): boolean {
  if (!(err instanceof Error) || !failedDownloads.has(err)) return false
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < RETRY_AFTER_MS) return false
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  } catch {
    return false
  }
  load(path)
  return true
}
