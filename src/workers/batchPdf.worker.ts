import React from 'react'
import { pdf, type DocumentProps } from '@react-pdf/renderer'
import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'
import { DanfeA4 } from '@/components/Danfe/DanfeA4'
import { parseNFeXml } from '@/utils/xmlParser'
import { buildBatchPdfFilename } from '@/utils/batchFilename'
import type { BatchPdfRequest, BatchPdfResponse, BatchPdfResult } from './batchPdf.types'

const MAX_BATCH_ITEMS = 50

self.onmessage = async (event: MessageEvent<BatchPdfRequest>) => {
  const request = event.data
  if (request.type !== 'start') return

  try {
    const files = request.files.slice(0, MAX_BATCH_ITEMS)
    const results: BatchPdfResult[] = []
    const generated: { name: string; data: ArrayBuffer }[] = []
    const usedNames = new Set<string>()

    for (let index = 0; index < files.length; index++) {
      const file = files[index]!
      self.postMessage({ type: 'item', id: file.id, status: 'processing' } satisfies BatchPdfResponse)

      try {
        const xml = new TextDecoder('utf-8').decode(file.data)
        const parsed = parseNFeXml(xml)
        if (!parsed.success) throw new Error(parsed.error)

        const document = React.createElement(DanfeA4, {
          nfe: parsed.data,
          config: request.config,
        }) as unknown as React.ReactElement<DocumentProps>
        const blob = await pdf(document).toBlob()
        let filename = buildBatchPdfFilename(request.filenamePattern, parsed.data)
        const stem = filename.slice(0, -4)
        let suffix = 2
        while (usedNames.has(filename.toLowerCase())) {
          filename = `${stem}-${suffix++}.pdf`
        }
        usedNames.add(filename.toLowerCase())
        generated.push({ name: filename, data: await blob.arrayBuffer() })
        results.push({ id: file.id, name: file.name, success: true })
        self.postMessage({ type: 'item', id: file.id, status: 'done' } satisfies BatchPdfResponse)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Erro ao gerar PDF.'
        results.push({ id: file.id, name: file.name, success: false, error: message })
        self.postMessage({
          type: 'item',
          id: file.id,
          status: 'error',
          error: message,
        } satisfies BatchPdfResponse)
      }

      self.postMessage({
        type: 'progress',
        current: index + 1,
        total: files.length,
      } satisfies BatchPdfResponse)
    }

    if (generated.length === 0) {
      self.postMessage({
        type: 'complete',
        output: null,
        filename: '',
        results,
      } satisfies BatchPdfResponse)
      return
    }

    let output: ArrayBuffer
    let filename: string
    if (request.outputMode === 'merged') {
      const merged = await PDFDocument.create()
      for (const entry of generated) {
        const source = await PDFDocument.load(entry.data)
        const pages = await merged.copyPages(source, source.getPageIndices())
        pages.forEach(page => merged.addPage(page))
      }
      output = (await merged.save()).buffer as ArrayBuffer
      filename = 'danfegen-lote.pdf'
    } else {
      const zip = new JSZip()
      generated.forEach(entry => zip.file(entry.name, entry.data))
      output = await zip.generateAsync({
        type: 'arraybuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      })
      filename = 'danfegen-lote.zip'
    }

    self.postMessage({
      type: 'complete',
      output,
      filename,
      results,
    } satisfies BatchPdfResponse, { transfer: [output] })
  } catch {
    self.postMessage({
      type: 'fatal',
      error: 'Não foi possível finalizar o lote. Tente novamente com menos arquivos.',
    } satisfies BatchPdfResponse)
  }
}
