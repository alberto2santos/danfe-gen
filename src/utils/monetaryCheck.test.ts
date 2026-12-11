import { describe, expect, it } from 'vitest'
import { checkProductTotal } from './monetaryCheck'

describe('checkProductTotal', () => {
  it('adds decimal item values without floating-point drift', () => {
    expect(checkProductTotal(
      [{ vProd: '0.10' }, { vProd: '0.20' }],
      '0.30',
    )).toEqual({
      calculated: '0.3000',
      declared: '0.3000',
      differs: false,
    })
  })

  it('reports a mismatch without blocking document processing', () => {
    expect(checkProductTotal([{ vProd: '10.00' }], '10.01').differs).toBe(true)
  })

  it('compares numeric amounts independent of their lexical scale', () => {
    expect(checkProductTotal([{ vProd: '1.2300' }], '1.23').differs).toBe(false)
  })
})
