import type { CompanyConfig } from '@/types/company.types'

export interface BatchPdfFile {
  id: string
  name: string
  data: ArrayBuffer
}

export interface BatchPdfRequest {
  type: 'start'
  files: BatchPdfFile[]
  config: CompanyConfig
  filenamePattern: string
  outputMode: 'zip' | 'merged'
}

export interface BatchPdfResult {
  id: string
  name: string
  success: boolean
  error?: string
}

export type BatchPdfResponse =
  | { type: 'item'; id: string; status: 'processing' | 'done' | 'error'; error?: string }
  | { type: 'progress'; current: number; total: number }
  | { type: 'complete'; output: ArrayBuffer | null; filename: string; results: BatchPdfResult[] }
  | { type: 'fatal'; error: string }
