import { readFileSync } from 'node:fs'
import { XMLParser } from 'fast-xml-parser'
import { describe, expect, it } from 'vitest'
import { validateNFe } from '@/schemas/nfeSchema'
import { isValidAccessKey } from './accessKeyValidator'
import { paginateProductRows } from './danfePagination'
import { getNFeDocumentStatus } from './nfeStatus'
import { parseNFeXml } from './xmlParser'

function fixture(name: string): string {
  return readFileSync(new URL(`../../examples/${name}`, import.meta.url), 'utf8')
}

function corpusFixture(name: string): string {
  return readFileSync(new URL(`../../tests/fixtures/${name}`, import.meta.url), 'utf8')
}

describe('parseNFeXml fixtures', () => {
  it('parses the single-item fictitious NF-e', () => {
    const result = parseNFeXml(fixture('one-item.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.produtos).toHaveLength(1)
    expect(result.data.nNF).toBe('1')
    expect(result.data.cStat).toBe('100')
  })

  it('normalizes multiple det elements into products', () => {
    const result = parseNFeXml(fixture('multiple-items.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.produtos.map(product => product.cProd)).toEqual(['TESTE-1', 'TESTE-2'])
  })

  it('uses the protocol access key, not infNFe Id or nNF', () => {
    const result = parseNFeXml(fixture('with-protocol.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.chNFe).toBe('88888888888888888888888888888888888888888888')
    expect(result.data.nNF).toBe('3')
  })

  it('accepts an XML containing only NFe and falls back to the Id key', () => {
    const result = parseNFeXml(fixture('nfe-only.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.chNFe).toBe('11111111111111111111111111111111111111111111')
    expect(result.data.cStat).toBeUndefined()
    expect(result.data.transporte).toBeUndefined()
    expect(result.data.cobr).toBeUndefined()
  })

  it('preserves homologation tpAmb from its XML fixture', () => {
    const result = parseNFeXml(fixture('homologation.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.tpAmb).toBe('2')
    expect(result.data.cStat).toBe('100')
  })

  it('preserves quantity and unit-price lexical precision from XML', () => {
    const result = parseNFeXml(fixture('one-item.xml'))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.produtos[0]?.qCom).toBe('1.0000')
    expect(result.data.produtos[0]?.vUnCom).toBe('10.0000')
    expect(result.data.produtos[0]?.vProd).toBe('10.00')
  })

  it('rejects quantities and unit prices with more than four decimal places', () => {
    const xml = fixture('one-item.xml').replace('<qCom>1.0000</qCom>', '<qCom>1.00001</qCom>')
    expect(parseNFeXml(xml).success).toBe(false)
  })

  it('accepts IBS/CBS and ICMSUFDest fixture fields without losing NF-e items', () => {
    for (const name of ['ibs-cbs.xml', 'icms-ufdest.xml']) {
      const result = parseNFeXml(fixture(name))
      expect(result.success, name).toBe(true)
      if (result.success) expect(result.data.produtos).toHaveLength(1)
    }
  })

  it('parses a UTF-8 BOM and optional XML declaration', () => {
    const result = parseNFeXml(`\uFEFF${fixture('one-item.xml')}`)
    expect(result.success).toBe(true)
  })

  it('accepts det as a single object in the Zod schema as well as an array', () => {
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
    const parsed = parser.parse(fixture('one-item.xml'))
    const infNFe = parsed.nfeProc.NFe.infNFe
    expect(Array.isArray(infNFe.det)).toBe(false)
    expect(validateNFe(infNFe).success).toBe(true)
  })

  it('rejects malformed XML and non-NF-e event documents', () => {
    expect(parseNFeXml('<NFe><infNFe></NFe>').success).toBe(false)
    expect(parseNFeXml('<procEventoNFe><evento/></procEventoNFe>').success).toBe(false)
  })

  it('rejects documents exceeding size/depth limits and external-entity declarations', () => {
    expect(parseNFeXml(`<root>${'<a>'.repeat(65)}${'</a>'.repeat(65)}</root>`).success).toBe(false)
    expect(parseNFeXml(`<!DOCTYPE nfeProc [<!ENTITY x SYSTEM "file:///secret">]><nfeProc>&x;</nfeProc>`).success).toBe(false)
    expect(parseNFeXml('x'.repeat(1_048_577)).success).toBe(false)
  })
})

describe('fictitious XML corpus', () => {
  it('parses many products, long observations, repeated product codes, volumes, duplicates, and CST/CSOSN variants', () => {
    const result = parseNFeXml(corpusFixture('many-items-production.xml'))

    expect(result.success).toBe(true)
    if (!result.success) return

    expect(result.data.produtos).toHaveLength(26)
    expect(paginateProductRows(result.data.produtos).length).toBeGreaterThan(1)
    expect(result.data.infCpl?.length).toBeGreaterThan(500)
    expect(result.data.produtos[4]?.cProd).toBe('REPETIDO-001')
    expect(result.data.produtos[5]?.cProd).toBe('REPETIDO-001')
    expect(result.data.transporte?.volumes).toHaveLength(3)
    expect(result.data.cobr?.dup).toHaveLength(3)
    expect(result.data.produtos.map(item => item.CST).filter(Boolean)).toEqual(expect.arrayContaining(['00', '20', '40', '60']))
    expect(result.data.produtos.map(item => item.CSOSN).filter(Boolean)).toEqual(expect.arrayContaining(['101', '102', '201', '202', '500', '900']))
  })

  it.each([
    ['production.xml', 'authorized'],
    ['homologation.xml', 'homologation'],
    ['denied.xml', 'denied'],
    ['no-protocol.xml', 'no-protocol'],
  ] as const)('classifies %s as %s', (name, expectedStatus) => {
    const result = parseNFeXml(corpusFixture(name))

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(getNFeDocumentStatus(result.data.tpAmb, result.data.cStat)).toBe(expectedStatus)
  })

  it('accepts a valid access key and currently also accepts a key with an invalid check digit', () => {
    const validResult = parseNFeXml(corpusFixture('valid-access-key.xml'))
    const invalidResult = parseNFeXml(corpusFixture('invalid-access-key-check-digit.xml'))

    expect(validResult.success).toBe(true)
    if (validResult.success) expect(isValidAccessKey(validResult.data.chNFe)).toBe(true)

    expect(invalidResult.success).toBe(true)
    if (invalidResult.success) expect(isValidAccessKey(invalidResult.data.chNFe)).toBe(false)
  })

  it('accepts XML both with and without the optional pag group; payment data is not projected', () => {
    const withPag = parseNFeXml(corpusFixture('with-pag.xml'))
    const withoutPag = parseNFeXml(corpusFixture('without-pag.xml'))

    expect(withPag.success).toBe(true)
    expect(withoutPag.success).toBe(true)
    if (withPag.success) expect(withPag.data).not.toHaveProperty('pag')
    if (withoutPag.success) expect(withoutPag.data).not.toHaveProperty('pag')
  })
})
