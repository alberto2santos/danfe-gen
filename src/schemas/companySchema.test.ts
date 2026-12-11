import { describe, expect, it } from 'vitest'
import { DEFAULT_COMPANY_CONFIG } from '@/types/company.types'
import {
  importCompanyConfig,
  isLogoOversized,
  loadCompanyConfig,
} from './companySchema'

const VALID_LOGO = 'data:image/png;base64,AAAA'

describe('company configuration schema and storage migration', () => {
  it('falls back to defaults when localStorage contains corrupted JSON', () => {
    const config = loadCompanyConfig('{not-json')

    expect(config).toEqual(DEFAULT_COMPANY_CONFIG)
  })

  it('keeps valid fields when other fields have the wrong type', () => {
    const config = loadCompanyConfig(JSON.stringify({
      name: 42,
      cnpj: '12345678000195',
      showLogo: 'sim',
      primaryColor: '#abc123',
    }))

    expect(config.name).toBe(DEFAULT_COMPANY_CONFIG.name)
    expect(config.cnpj).toBe('12345678000195')
    expect(config.showLogo).toBe(DEFAULT_COMPANY_CONFIG.showLogo)
    expect(config.primaryColor).toBe('#abc123')
  })

  it('fills only absent fields from defaults', () => {
    const config = loadCompanyConfig(JSON.stringify({ name: 'Loja Antiga' }))

    expect(config).toEqual({ ...DEFAULT_COMPANY_CONFIG, name: 'Loja Antiga' })
  })

  it('loads a valid older configuration with the same migrated values', () => {
    const oldConfig = {
      name: 'Empresa Legada',
      cnpj: '12345678000195',
      logoUrl: VALID_LOGO,
      logoPosition: 'right',
      primaryColor: '#ABCDEF',
      showLogo: false,
      showWatermark: true,
    }

    const config = loadCompanyConfig(JSON.stringify(oldConfig))

    expect(config).toEqual({
      ...DEFAULT_COMPANY_CONFIG,
      ...oldConfig,
      version: 1,
    })
  })

  it('rejects invalid logo types and URLs', () => {
    const wrongType = loadCompanyConfig(JSON.stringify({ logoUrl: 42 }))
    const invalidUrl = loadCompanyConfig(JSON.stringify({ logoUrl: 'https://example.com/logo.png' }))

    expect(wrongType.logoUrl).toBe(DEFAULT_COMPANY_CONFIG.logoUrl)
    expect(invalidUrl.logoUrl).toBe(DEFAULT_COMPANY_CONFIG.logoUrl)
  })

  it('preserves and flags an oversized saved or imported logo', () => {
    const oversizedData = `data:image/png;base64,${'A'.repeat(683_000)}`
    const saved = loadCompanyConfig(JSON.stringify({ logoUrl: oversizedData }))
    const imported = importCompanyConfig(
      JSON.stringify({ logoUrl: oversizedData }),
      DEFAULT_COMPANY_CONFIG,
    )

    expect(saved.logoUrl).toBe(oversizedData)
    expect(imported?.logoUrl).toBe(oversizedData)
    expect(isLogoOversized(saved.logoUrl)).toBe(true)
    expect(isLogoOversized(imported!.logoUrl)).toBe(true)
  })

  it('defaults invalid color formats while preserving valid hexadecimal colors', () => {
    const invalid = loadCompanyConfig(JSON.stringify({ primaryColor: 'rebeccapurple' }))
    const valid = loadCompanyConfig(JSON.stringify({ primaryColor: '#1234abcd' }))

    expect(invalid.primaryColor).toBe(DEFAULT_COMPANY_CONFIG.primaryColor)
    expect(valid.primaryColor).toBe('#1234abcd')
  })

  it('imports valid fields, defaults invalid fields, and preserves absent fields', () => {
    const current = {
      ...DEFAULT_COMPANY_CONFIG,
      name: 'Configuração Atual',
    }
    const imported = importCompanyConfig(JSON.stringify({
      name: 42,
      cnpj: '98765432000110',
      showLogo: false,
    }), current)

    expect(imported).not.toBeNull()
    expect(imported).toEqual({
      ...current,
      name: DEFAULT_COMPANY_CONFIG.name,
      cnpj: '98765432000110',
      showLogo: false,
    })
  })

  it('rejects malformed or non-object imports', () => {
    expect(importCompanyConfig('{not-json', DEFAULT_COMPANY_CONFIG)).toBeNull()
    expect(importCompanyConfig('[]', DEFAULT_COMPANY_CONFIG)).toBeNull()
  })
})
