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

/** prefs.ts drops the old keys when it loads, so each test loads a fresh copy. */
const loadPrefs = async () => {
  vi.resetModules()
  return import('@/v2/utils/prefs')
}

describe('storage keys', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemoryStorage())
    return () => vi.unstubAllGlobals()
  })

  it('drops the old nwp keys and keeps the wp ones', async () => {
    localStorage.setItem('nwp.design', 'new')
    localStorage.setItem('nwp.v2.starredPools', '[]')
    localStorage.setItem('wp.design', 'new')
    const prefs = await loadPrefs()
    expect(prefs.readDesign()).toBe('new')
    expect(Object.keys(localStorage).filter((k) => k.startsWith('nwp.'))).toEqual([])
  })
})
