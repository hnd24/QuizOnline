import { describe, expect, it } from 'vitest'
import { normalizeMath } from '../../components/Markdown'

describe('normalizeMath', () => {
  it('turns a lone $$…$$ line into a display block', () => {
    expect(normalizeMath('Evaluate:\n\n$$\\sum_{k=1}^{\\infty} x$$')).toBe('Evaluate:\n\n$$\n\\sum_{k=1}^{\\infty} x\n$$')
  })
  it('keeps $$…$$ inside a sentence inline but full-size', () => {
    expect(normalizeMath('Compute $$\\frac{1}{2}$$ now')).toBe('Compute $\\displaystyle \\frac{1}{2}$ now')
  })
  it('converts \\( \\) and \\[ \\]', () => {
    expect(normalizeMath('a \\(x^2\\) b')).toBe('a $x^2$ b')
    expect(normalizeMath('\\[x\\]')).toBe('\n$$\nx\n$$\n')
  })
  it('leaves code untouched and keeps proper blocks', () => {
    const code = '```js\nconst s = "$$a$$"\n```'
    expect(normalizeMath(code)).toBe(code)
    expect(normalizeMath('`$$x$$`')).toBe('`$$x$$`')
    expect(normalizeMath('$$\nx\n$$')).toBe('$$\nx\n$$')
  })
})
