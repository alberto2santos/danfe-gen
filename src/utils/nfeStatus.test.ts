import { describe, expect, it } from 'vitest'
import { getNFeDocumentStatus, getNFeWatermark } from './nfeStatus'

describe('NF-e document status and watermark', () => {
  it('prioritizes homologation based on tpAmb', () => {
    expect(getNFeDocumentStatus('2', '100')).toBe('homologation')
    expect(getNFeWatermark(getNFeDocumentStatus('2', '100'))).toContain('HOMOLOGAÇÃO')
  })

  it('distinguishes a production note without protocol', () => {
    expect(getNFeDocumentStatus('1', undefined)).toBe('no-protocol')
    expect(getNFeWatermark(getNFeDocumentStatus('1', undefined))).toContain('PROTOCOLO AUSENTE')
  })

  it.each(['110', '301', '302'])('marks denied status %s distinctly', cStat => {
    expect(getNFeDocumentStatus('1', cStat)).toBe('denied')
    expect(getNFeWatermark(getNFeDocumentStatus('1', cStat))).toContain('DENEGADA')
  })

  it.each(['100', '150'])('does not watermark authorized status %s', cStat => {
    expect(getNFeDocumentStatus('1', cStat)).toBe('authorized')
    expect(getNFeWatermark(getNFeDocumentStatus('1', cStat))).toBeNull()
  })

  it('does not infer authorization from unknown protocol codes', () => {
    expect(getNFeDocumentStatus('1', '999')).toBe('unknown')
    expect(getNFeWatermark(getNFeDocumentStatus('1', '999'))).toContain('NÃO CONFIRMADO')
  })
})
