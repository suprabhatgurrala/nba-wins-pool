import { describe, expect, it } from 'vitest'
import { rollingParts, rollSteps } from '../rolling'

describe('rollingParts', () => {
  it('splits digits out and keeps the text between them whole', () => {
    expect(rollingParts('Final/2OT').map((p) => p.text)).toEqual(['Final/', '2', 'OT'])
  })

  it('counts the clock down, but not the quarter', () => {
    const down = rollingParts('Q3 4:21').filter((p) => p.digit)
    expect(down.map((p) => [p.text, p.down])).toEqual([
      ['3', false],
      ['4', true],
      ['2', true],
      ['1', true],
    ])
  })

  it('keeps the ones digit the same wheel when a score gains a digit', () => {
    const last = (text: string) => rollingParts(text).at(-1)!.key
    expect(last('99')).toBe(last('100'))
  })
})

describe('rollSteps', () => {
  it('rolls a score on past 9', () => {
    expect(rollSteps(9, 1, false)).toBe(2)
  })

  it('rolls a clock back past 0', () => {
    expect(rollSteps(1, 8, true)).toBe(-3)
  })

  it('stays put when the digit is the same', () => {
    expect(Math.abs(rollSteps(4, 4, true))).toBe(0)
  })
})
