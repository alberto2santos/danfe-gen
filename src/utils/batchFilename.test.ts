import { describe, expect, it } from 'vitest'
import { buildBatchPdfFilename } from './batchFilename'
import type { NFeDados } from '@/types/nfe.types'

const nfe = {
  serie: '2',
  nNF: '123',
  emitente: { xNome: 'Empresa Fictícia Ltda' },
} as NFeDados

describe('buildBatchPdfFilename', () => {
  it('substitutes supported tokens and removes filesystem characters', () => {
    expect(buildBatchPdfFilename('{serie}-{numero}-{emitente}', nfe))
      .toBe('2-123-Empresa-Ficticia-Ltda.pdf')
    expect(buildBatchPdfFilename('../{numero}:NF', nfe)).toBe('123-NF.pdf')
  })

  it('provides a safe name for an empty pattern and limits its length', () => {
    expect(buildBatchPdfFilename('', nfe)).toBe('danfe.pdf')
    expect(buildBatchPdfFilename('a'.repeat(150), nfe)).toBe(`${'a'.repeat(120)}.pdf`)
  })
})
