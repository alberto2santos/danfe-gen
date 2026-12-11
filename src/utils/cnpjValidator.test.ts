import { describe, expect, it } from 'vitest'
import { isValidCNPJ } from './cnpjValidator'

describe('isValidCNPJ', () => {
  it('accepts a synthetically generated valid CNPJ', () => {
    expect(isValidCNPJ('12345678000195')).toBe(true)
    expect(isValidCNPJ('12.345.678/0001-95')).toBe(true)
  })

  it.each(['', '123', '12345678000196', '00000000000000', '11111111111111'])(
    'rejects invalid CNPJ %j',
    value => expect(isValidCNPJ(value)).toBe(false),
  )
})
