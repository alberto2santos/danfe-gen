import { describe, expect, it } from 'vitest'
import { calcBarcodeWidth, encodeCode128C } from './code128'

const SYMBOL_PATTERNS = new Map<string, string>([
  ['2,1,1,2,3,2', 'START_C'],
  ['1,1,2,2,3,2', '12'],
  ['1,2,2,2,3,1', 'CHECK_14'],
])

function decodeEncodedBars(widths: number[]): string {
  const dataWidths = widths.slice(1, -8)
  const symbols: string[] = []

  for (let index = 0; index < dataWidths.length; index += 6) {
    const pattern = dataWidths.slice(index, index + 6).join(',')
    const symbol = SYMBOL_PATTERNS.get(pattern)
    if (!symbol) throw new Error(`Unsupported CODE-128 symbol pattern: ${pattern}`)
    symbols.push(symbol)
  }

  expect(widths.slice(0, 1)).toEqual([10])
  expect(widths.slice(-8)).toEqual([2, 3, 3, 1, 1, 1, 2, 10])
  expect(symbols).toEqual(['START_C', '12', 'CHECK_14'])
  return '12'
}

describe('encodeCode128C', () => {
  it('encodes paired digits and produces a readable CODE-128C sequence', () => {
    const bars = encodeCode128C('12')
    expect(bars.length).toBeGreaterThan(0)
    expect(bars.reduce((sum, bar) => sum + bar.width, 0)).toBe(calcBarcodeWidth(bars))
    expect(decodeEncodedBars(bars.map(bar => bar.width))).toBe('12')
  })

  it.each(['', '1', '123', '12a4'])('returns no bars for invalid input %j', value => {
    expect(encodeCode128C(value)).toEqual([])
  })

  it('normalizes non-digit separators before encoding', () => {
    expect(encodeCode128C('1-2')).toEqual(encodeCode128C('12'))
  })
})
