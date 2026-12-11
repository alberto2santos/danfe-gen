import { readFileSync } from 'node:fs'
import React from 'react'
import { Font, renderToBuffer, type DocumentProps } from '@react-pdf/renderer'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_COMPANY_CONFIG } from '@/types/company.types'
import type { NFeDados } from '@/types/nfe.types'
import { parseNFeXml } from '@/utils/xmlParser'
import { DanfeA4 } from './DanfeA4'

async function renderAndExtract(nfe: NFeDados): Promise<{ pages: string[]; signature: string }> {
  const element = React.createElement(DanfeA4, {
    nfe,
    config: DEFAULT_COMPANY_CONFIG,
  }) as unknown as React.ReactElement<DocumentProps>
  const pdfBuffer = await renderToBuffer(element)
  const document = await getDocument({ data: new Uint8Array(pdfBuffer) }).promise
  const pages: string[] = []

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    pages.push(content.items
      .filter(item => 'str' in item)
      .map(item => 'str' in item ? item.str : '')
      .join(' '))
  }

  return {
    pages,
    signature: new TextDecoder().decode(new Uint8Array(pdfBuffer).subarray(0, 4)),
  }
}

function parseFixture(): NFeDados {
  const xml = readFileSync(new URL('../../../examples/one-item.xml', import.meta.url), 'utf8')
  const result = parseNFeXml(xml)
  if (!result.success) throw new Error(result.error)
  return result.data
}

describe('DanfeA4 PDF layout', () => {
  beforeAll(() => {
    const regular = readFileSync(new URL('../../../public/fonts/Inter-Regular.ttf', import.meta.url))
    const bold = readFileSync(new URL('../../../public/fonts/Inter-Bold.ttf', import.meta.url))
    Font.clear()
    Font.register({
      family: 'Inter',
      fonts: [
        { src: `data:font/ttf;base64,${regular.toString('base64')}`, fontWeight: 400 },
        { src: `data:font/ttf;base64,${bold.toString('base64')}`, fontWeight: 700 },
      ],
    })
    Font.register({
      family: 'Helvetica',
      fonts: [
        { src: 'Helvetica', fontWeight: 400 },
        { src: 'Helvetica-Bold', fontWeight: 700 },
        { src: 'Helvetica-Oblique', fontStyle: 'italic', fontWeight: 400 },
        { src: 'Helvetica-BoldOblique', fontStyle: 'italic', fontWeight: 700 },
      ],
    })
  })

  it('renders many items, duplicates, volumes, long descriptions and notes across numbered pages', async () => {
    const base = parseFixture()
    const nfe: NFeDados = {
      ...base,
      produtos: Array.from({ length: 85 }, (_, index) => ({
        ...base.produtos[0]!,
        nItem: index + 1,
        cProd: `ITEM-${String(index + 1).padStart(3, '0')}`,
        xProd: index % 12 === 0
          ? `Descrição extensa ${index + 1} ${'detalhes fictícios '.repeat(18)} FIM-DESCRICAO-${index + 1}`
          : `Produto fictício ${index + 1}`,
      })),
      cobr: {
        fat: { nFat: 'FATURA-FICTICIA', vOrig: '850.00', vDesc: '0.00', vLiq: '850.00' },
        dup: Array.from({ length: 16 }, (_, index) => ({
          nDup: `DUP-${String(index + 1).padStart(2, '0')}`,
          dVenc: '2026-02-01',
          vDup: '53.13',
        })),
      },
      transporte: {
        modFrete: '9',
        volumes: Array.from({ length: 16 }, (_, index) => ({
          nVol: `VOL-${String(index + 1).padStart(2, '0')}`,
          qVol: '1',
          esp: 'CAIXA',
          marca: 'FICTICIA',
          pesoL: '1.000',
          pesoB: '1.100',
        })),
      },
      infCpl: `Informações complementares fictícias. ${'Texto extenso de teste. '.repeat(80)} FIM-INFO-TESTE`,
      infAdFisco: `Reservado ao fisco fictício. ${'Conteúdo de teste. '.repeat(35)} FIM-FISCO-TESTE`,
    }

    const { pages, signature } = await renderAndExtract(nfe)
    const text = pages.join('\n')

    expect(signature).toBe('%PDF')
    expect(pages.length).toBeGreaterThan(4)
    pages.forEach((page, index) => {
      expect(page).toContain(`${index + 1} / ${pages.length}`)
    })
    expect(text).toContain('DUP-16')
    expect(text).toContain('VOL-16')
    expect(text).toContain('Informações complementares fictícias')
    expect(text).toContain('FIM-DESCRICAO-85')
    expect(text).toContain('FIM-INFO-TESTE')
    expect(text).toContain('FIM-FISCO-TESTE')
    for (const code of ['ITEM-001', 'ITEM-040', 'ITEM-085']) {
      expect(text).toContain(code)
    }
    const productPages = pages.filter(page => /ITEM-\d{3}/.test(page))
    expect(productPages.length).toBeGreaterThan(1)
    expect(productPages.every(page => page.includes('Cód.'))).toBe(true)
    for (let index = 1; index <= 85; index++) {
      const code = `ITEM-${String(index).padStart(3, '0')}`
      expect(pages.filter(page => page.includes(code))).toHaveLength(1)
    }
  })
})
