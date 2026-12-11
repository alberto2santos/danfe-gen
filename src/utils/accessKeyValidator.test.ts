import { describe, expect, it } from 'vitest'
import {
  extractAccessKeyInfo,
  getAccessKeyValidationNotice,
  isValidAccessKey,
} from './accessKeyValidator'

function withAccessKeyCheckDigit(base: string): string {
  const sum = [...base].reduce((total, digit, index) => {
    const weight = ((42 - index) % 8) + 2
    return total + Number(digit) * weight
  }, 0)
  const remainder = sum % 11
  return `${base}${remainder < 2 ? 0 : 11 - remainder}`
}

const base = [
  '35',
  '2610',
  '12345678000195',
  '55',
  '001',
  '000000001',
  '1',
  '00000000',
].join('')
const validKey = withAccessKeyCheckDigit(base)

describe('isValidAccessKey', () => {
  it('accepts a 44-digit key with a valid modulo-11 check digit', () => {
    expect(validKey).toHaveLength(44)
    expect(isValidAccessKey(validKey)).toBe(true)
  })

  it('accepts formatting characters while validating the digits', () => {
    expect(isValidAccessKey(validKey.replace(/(\d{4})(?=\d)/g, '$1 '))).toBe(true)
  })

  it.each(['', '123', 'x'.repeat(44)])('rejects invalid input %j', input => {
    expect(isValidAccessKey(input)).toBe(false)
  })

  it('rejects a key with an incorrect check digit', () => {
    const wrongDigit = validKey.slice(0, -1) + String((Number(validKey.at(-1)) + 1) % 10)
    expect(isValidAccessKey(wrongDigit)).toBe(false)
  })
})

describe('getAccessKeyValidationNotice', () => {
  const validKey = '35261212345678000195550010000001231123456781'

  it('does not warn for a valid key', () => {
    expect(getAccessKeyValidationNotice(validKey)).toEqual({
      warning: null,
      blocksGeneration: false,
    })
  })

  it('warns about an invalid check digit without blocking generation', () => {
    const notice = getAccessKeyValidationNotice(`${validKey.slice(0, -1)}2`)

    expect(notice.warning).toMatch(/dígito verificador.*inválido/i)
    expect(notice.blocksGeneration).toBe(false)
  })

  it('warns when the key is missing or malformed without blocking generation', () => {
    const missing = getAccessKeyValidationNotice('')
    const malformed = getAccessKeyValidationNotice('12345')

    expect(missing.warning).toMatch(/ausente/i)
    expect(missing.blocksGeneration).toBe(false)
    expect(malformed.warning).toMatch(/malformada/i)
    expect(malformed.blocksGeneration).toBe(false)
  })
})

describe('extractAccessKeyInfo', () => {
  it('extracts all fields from a 44-digit key', () => {
    const key = withAccessKeyCheckDigit(base)
    expect(extractAccessKeyInfo(key)).toEqual({
      cUF: '35',
      AAMM: '2610',
      CNPJ: '12345678000195',
      mod: '55',
      serie: '001',
      nNF: '000000001',
      tpEmis: '1',
      cNF: '00000000',
      cDV: key.at(-1),
    })
  })

  it('returns null for keys with the wrong number of digits', () => {
    expect(extractAccessKeyInfo('123')).toBeNull()
  })
})
