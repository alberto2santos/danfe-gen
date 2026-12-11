import { useState, useCallback }  from 'react'
import React                      from 'react'
import type { DocumentProps }     from '@react-pdf/renderer'
import type { NFeDados }          from '@/types/nfe.types'
import type { CompanyConfig }     from '@/types/company.types'

/* ─── Helpers ─────────────────────────────────────────────────── */
function buildFilename(nfe: NFeDados): string {
  return `DANFE-NF${String(nfe.nNF).padStart(9, '0')}-S${nfe.serie}.pdf`
}

/* ─── Hook principal ──────────────────────────────────────────── */
export function usePdfGenerator() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error,        setError]        = useState<string | null>(null)

  /* ─── Gera PDF e retorna o Blob ─────────────────────────────── */
  const generateBlob = useCallback(async (
    nfe:    NFeDados,
    config: CompanyConfig,
  ): Promise<Blob> => {
    const [{ pdf }, { DanfeA4 }] = await Promise.all([
      import('@react-pdf/renderer'),
      import('@/components/Danfe/DanfeA4'),
    ])
    const element = React.createElement(
      DanfeA4,
      { nfe, config }
    ) as unknown as React.ReactElement<DocumentProps>
    return pdf(element).toBlob()
  }, [])

  /* ─── Gera e faz download ───────────────────────────────────── */
  const generateA4 = useCallback(async (
    nfe:    NFeDados,
    config: CompanyConfig,
  ): Promise<void> => {
    setIsGenerating(true)
    setError(null)

    try {
      const blob     = await generateBlob(nfe, config)
      const filename = buildFilename(nfe)
      const url      = URL.createObjectURL(blob)
      const link     = document.createElement('a')

      link.href     = url
      link.download = filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar PDF'
      setError(msg)
      throw err
    } finally {
      setIsGenerating(false)
    }
  }, [generateBlob])

  /* ─── Gera e compartilha via Web Share API ──────────────────── */
  const shareA4 = useCallback(async (
    nfe:    NFeDados,
    config: CompanyConfig,
  ): Promise<void> => {
    setIsGenerating(true)
    setError(null)

    try {
      const blob     = await generateBlob(nfe, config)
      const filename = buildFilename(nfe)
      const file     = new File([blob], filename, { type: 'application/pdf' })

      // Web Share API — mobile e desktop moderno
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            title: `DANFE NF-e ${nfe.nNF}`,
            text:  `DANFE da NF-e nº ${nfe.nNF} — ${nfe.emitente.xNome}`,
            files: [file],
          })
          return
        } catch (shareError) {
          if (shareError instanceof Error && shareError.name === 'AbortError') return
        }
      }

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao compartilhar PDF'
      setError(msg)
    } finally {
      setIsGenerating(false)
    }
  }, [generateBlob])

  return {
    // ações
    generateA4,
    shareA4,

    // estados
    isGenerating,
    error,

  }
}
