import { useCallback } from 'react'
import type { ParseResult } from '@/types/nfe.types'
import { parseNFeXml } from '@/utils/xmlParser'

export function useXmlParser() {

  const parse = useCallback(async (xmlText: string): Promise<ParseResult> => {
    try {
      return parseNFeXml(xmlText)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido'
      return {
        success: false,
        error: `Falha ao processar o XML: ${msg}`,
      }
    }
  }, [])

  return { parse }
}