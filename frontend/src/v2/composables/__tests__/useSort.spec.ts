import { describe, expect, it } from 'vitest'
import { useSort } from '../useSort'

describe('useSort', () => {
  it('cycles a column high to low, low to high, then off', () => {
    const s = useSort<'a' | 'b'>()
    expect(s.sort.value).toBeNull()
    s.toggle('a')
    expect(s.dirOf('a')).toBe('desc')
    s.toggle('a')
    expect(s.dirOf('a')).toBe('asc')
    s.toggle('a')
    expect(s.sort.value).toBeNull()
  })

  it('starts a new column on its own first direction', () => {
    const s = useSort<'a' | 'b'>({ firstDir: (k) => (k === 'b' ? 'asc' : 'desc') })
    s.toggle('a')
    s.toggle('b')
    expect(s.dirOf('a')).toBeNull()
    expect(s.dirOf('b')).toBe('asc')
    s.toggle('b')
    expect(s.dirOf('b')).toBe('desc')
    s.toggle('b')
    expect(s.sort.value).toBeNull()
  })

  it('goes back to the initial sort, which counts as the column sorted', () => {
    const s = useSort<'a' | 'b'>({ initial: { key: 'a', dir: 'desc' } })
    expect(s.dirOf('a')).toBe('desc')
    s.toggle('b')
    s.toggle('b')
    s.toggle('b')
    expect(s.dirOf('a')).toBe('desc')
    // The initial column reverses, then returns to the initial order
    s.toggle('a')
    expect(s.dirOf('a')).toBe('asc')
    s.toggle('a')
    expect(s.dirOf('a')).toBe('desc')
  })

  it('resets to the initial sort', () => {
    const s = useSort<'a' | 'b'>()
    s.toggle('b')
    s.reset()
    expect(s.sort.value).toBeNull()
  })
})
