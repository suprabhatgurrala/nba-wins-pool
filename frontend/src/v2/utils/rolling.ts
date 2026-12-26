/** The logic behind RollingText: how a line of text splits up, and which way each digit rolls. */

export interface RollingPart {
  /** Counted from the right, so 99 → 100 rolls the nines and adds a digit in front. */
  key: string
  text: string
  digit: boolean
  /** Part of a countdown, so it rolls backwards. */
  down: boolean
}

/** Each digit on its own, and the text between them whole. A clock ("4:21" in "Q3 4:21") counts down. */
export function rollingParts(text: string): RollingPart[] {
  const clock = /\d*:\d[\d.]*$/.exec(text)?.index ?? text.length
  return Array.from(text.matchAll(/\d|\D+/g), (m) => {
    const digit = /\d/.test(m[0])
    return {
      key: `${digit ? 'd' : 't'}${text.length - m.index - m[0].length}`,
      text: m[0],
      digit,
      down: m.index >= clock,
    }
  })
}

/** How many digits to roll through, negative for backwards. 9 → 0 is one step on, not nine back. */
export function rollSteps(from: number, to: number, down: boolean): number {
  return down ? -((from - to + 10) % 10) : (to - from + 10) % 10
}
