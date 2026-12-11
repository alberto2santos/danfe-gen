import { useState, useCallback, useRef } from 'react'
import type { BatchItem } from '@/components/Upload/BatchProgress'
import type { CompanyConfig } from '@/types/company.types'
import type { BatchPdfRequest, BatchPdfResponse, BatchPdfResult } from '@/workers/batchPdf.types'

const MAX_BATCH_ITEMS = 50

export function useBatchProcessor() {
  const [items, setItems] = useState<BatchItem[]>([])
  const [current, setCurrent] = useState(0)
  const [total, setTotal] = useState(0)
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<BatchPdfResult[]>([])
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null)
  const [outputFilename, setOutputFilename] = useState('')
  const workerRef = useRef<Worker | null>(null)

  const process = useCallback((
    files: File[],
    config: CompanyConfig,
    options: { filenamePattern: string; outputMode: 'zip' | 'merged' },
  ): Promise<BatchPdfResult[]> => {
    const safeFiles = files.slice(0, MAX_BATCH_ITEMS)
    setRunning(true)
    setTotal(safeFiles.length)
    setCurrent(0)
    setResults([])
    setOutputBlob(null)
    setOutputFilename('')

    const workerFiles = safeFiles.map((file, index) => ({
      id: `${index}:${file.name}`,
      name: file.name,
    }))
    setItems(workerFiles.map(file => ({
      ...file,
      status: 'pending',
    })))

    return new Promise(resolve => {
      let worker: Worker
      try {
        worker = new Worker(
          new URL('../workers/batchPdf.worker.ts', import.meta.url),
          { type: 'module' },
        )
      } catch {
        const failures = workerFiles.map(file => ({
          ...file,
          success: false,
          error: 'Este navegador não conseguiu iniciar o processamento em segundo plano.',
        }))
        setRunning(false)
        setCurrent(safeFiles.length)
        setItems(previous => previous.map(item => ({
          ...item,
          status: 'error',
          error: 'Este navegador não conseguiu iniciar o processamento em segundo plano.',
        })))
        setResults(failures)
        resolve(failures)
        return
      }
      workerRef.current = worker

      const finish = (batchResults: BatchPdfResult[], error?: string) => {
        worker.terminate()
        workerRef.current = null
        setRunning(false)
        setResults(batchResults)
        if (error) {
          setCurrent(safeFiles.length)
          setItems(previous => previous.map(item =>
            item.status === 'pending' || item.status === 'processing'
              ? { ...item, status: 'error', error }
              : item,
          ))
        }
        resolve(batchResults)
      }

      worker.onmessage = (event: MessageEvent<BatchPdfResponse>) => {
        const message = event.data
        if (message.type === 'item') {
          setItems(previous => previous.map(item =>
            item.id === message.id
              ? { ...item, status: message.status, ...(message.error ? { error: message.error } : {}) }
              : item,
          ))
        } else if (message.type === 'progress') {
          setCurrent(message.current)
        } else if (message.type === 'complete') {
          if (message.output) {
            setOutputBlob(new Blob(
              [message.output],
              { type: options.outputMode === 'merged' ? 'application/pdf' : 'application/zip' },
            ))
            setOutputFilename(message.filename)
          }
          finish(message.results)
        } else {
          finish([], message.error)
        }
      }

      worker.onerror = () => {
        const errorMessage = 'Falha inesperada no processamento do lote.'
        const failures = workerFiles.map(file => ({
          ...file,
          success: false,
          error: 'Falha inesperada no processamento deste arquivo.',
        }))
        finish(failures, errorMessage)
      }

      void Promise.all(safeFiles.map(file => file.arrayBuffer())).then(buffers => {
        const request: BatchPdfRequest = {
          type: 'start',
          files: workerFiles.map((file, index) => ({
            ...file,
            data: buffers[index]!,
          })),
          config,
          ...options,
        }
        worker.postMessage(request, buffers)
      }).catch(() => {
        finish([], 'Não foi possível ler os arquivos selecionados.')
      })
    })
  }, [])

  const reset = useCallback(() => {
    workerRef.current?.terminate()
    workerRef.current = null
    setItems([])
    setCurrent(0)
    setTotal(0)
    setRunning(false)
    setResults([])
    setOutputBlob(null)
    setOutputFilename('')
  }, [])

  return {
    items,
    current,
    total,
    running,
    results,
    outputBlob,
    outputFilename,
    process,
    reset,
  }
}
