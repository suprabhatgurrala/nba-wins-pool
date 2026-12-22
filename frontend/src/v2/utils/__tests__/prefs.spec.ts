import { beforeEach, describe, expect, it, vi } from 'vitest'

/** A plain in-memory localStorage: the test environment may not have one. */
class MemoryStorage {
  [key: string]: unknown
  getItem(k: string) {
    return k in this && typeof this[k] === 'string' ? this[k] : null
  }
  setItem(k: string, v: string) {
    this[k] = String(v)
  }
  removeItem(k: string) {
    delete this[k]
  }
  clear() {
    for (const k of Object.keys(this)) delete this[k]
  }
}

/** prefs.ts moves the old keys when it loads, so each test loads a fresh copy. */
const loadPrefs = async () => {
  vi.resetModules()
  return import('@/v2/utils/prefs')
}

describe('storage keys', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemoryStorage())
    return () => vi.unstubAllGlobals()
  })

  it('moves the old nwp keys to wp', async () => {
    localStorage.setItem('nwp.design', 'new')
    localStorage.setItem('nwp.v2.starredPools', '["sg"]')
    localStorage.setItem('nwp.v2.homePool', 'sg')
    const prefs = await loadPrefs()
    expect(prefs.readDesign()).toBe('new')
    expect(prefs.starredSlugs.value).toEqual(['sg'])
    expect(prefs.homePoolSlug.value).toBe('sg')
    expect(Object.keys(localStorage).filter((k) => k.startsWith('nwp.'))).toEqual([])
  })

  it('keeps a wp value already set over an old one', async () => {
    localStorage.setItem('wp.design', 'classic')
    localStorage.setItem('nwp.design', 'new')
    const prefs = await loadPrefs()
    expect(prefs.readDesign()).toBe('classic')
    expect(localStorage.getItem('nwp.design')).toBeNull()
  })
})
