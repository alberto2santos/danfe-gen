import { describe, expect, it } from 'vitest'
import {
  formatAccessKey,
  formatCEP,
  formatCNPJ,
  formatCPF,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatModalFrete,
  formatNumber,
  formatPercent,
  formatPhone,
  formatQuantity,
  formatUnitCurrency,
  formatUnitValue,
  truncate,
} from './formatters'

describe('document formatters', () => {
  it('formats complete identifiers and preserves incomplete input', () => {
    expect(formatCNPJ('12345678000195')).toBe('12.345.678/0001-95')
    expect(formatCNPJ('123')).toBe('123')
    expect(formatCPF('12345678901')).toBe('123.456.789-01')
    expect(formatCEP('12345678')).toBe('12345-678')
  })

  it('formats supported phone lengths and preserves other values', () => {
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321')
    expect(formatPhone('1133334444')).toBe('(11) 3333-4444')
    expect(formatPhone('123')).toBe('123')
  })

  it('formats access keys only when they contain 44 digits', () => {
    expect(formatAccessKey('1234'.repeat(11))).toBe('1234 '.repeat(10) + '1234')
    expect(formatAccessKey('123')).toBe('123')
  })
})

describe('numeric formatters', () => {
  it('formats currency, decimal numbers, quantities and percentages in pt-BR', () => {
    expect(formatCurrency(1234.5)).toBe('R$ 1.234,50')
    expect(formatNumber(1234.5, 2)).toBe('1.234,50')
    expect(formatQuantity(1.2300)).toBe('1,23')
    expect(formatPercent(12.5)).toBe('12,50%')
  })

  it('formats exact decimal strings without losing unit-price precision', () => {
    expect(formatCurrency('12345678901234567890.10')).toBe('R$ 12.345.678.901.234.567.890,10')
    expect(formatQuantity('0.0001')).toBe('0,0001')
    expect(formatUnitValue('1.2345')).toBe('1,2345')
    expect(formatUnitCurrency('1.2345')).toBe('R$ 1,2345')
  })
})

describe('other formatters', () => {
  it('preserves invalid dates and formats valid dates', () => {
    expect(formatDate('invalid')).toBe('invalid')
    expect(formatDateTime('invalid')).toBe('invalid')
    expect(formatDate('2026-01-02T12:00:00Z')).toMatch(/02\/01\/2026/)
  })

  it('falls back to the original freight code when unknown', () => {
    expect(formatModalFrete('0')).toBe('Por conta do emitente')
    expect(formatModalFrete('unknown')).toBe('unknown')
  })

  it('truncates only strings longer than the requested maximum', () => {
    expect(truncate('DanfeGen', 8)).toBe('DanfeGen')
    expect(truncate('DanfeGen', 5)).toBe('Danf…')
  })
})
