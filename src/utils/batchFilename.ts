import type { NFeDados } from '@/types/nfe.types'

const FILENAME_TOKENS: Record<'serie' | 'numero' | 'emitente', (nfe: NFeDados) => string> = {
  serie: nfe => nfe.serie,
  numero: nfe => nfe.nNF,
  emitente: nfe => nfe.emitente.xNome,
}

export function buildBatchPdfFilename(pattern: string, nfe: NFeDados): string {
  const filename = pattern.replace(/\{(serie|numero|emitente)\}/g, (_, token: keyof typeof FILENAME_TOKENS) =>
    FILENAME_TOKENS[token](nfe),
  )
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map(character => character.charCodeAt(0) < 32 ? '-' : character)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 120)

  return `${filename || 'danfe'}.pdf`
}
