import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react'
import {
  DEFAULT_COMPANY_CONFIG,
  type CompanyConfig,
} from '@/types/company.types'
import {
  importCompanyConfig,
  loadCompanyConfig,
  sanitizeCompanyConfig,
} from '@/schemas/companySchema'

const STORAGE_KEY = 'danfegen-company'

interface CompanyContextValue {
  config: CompanyConfig
  updateConfig: (partial: Partial<CompanyConfig>) => void
  resetConfig: () => void
  exportConfig: () => void
  importConfig: (json: string) => boolean
}

const CompanyContext = createContext<CompanyContextValue | null>(null)

function loadFromStorage(): CompanyConfig {
  let rawConfig: string | null = null

  try {
    rawConfig = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage may be disabled by the browser.
  }

  return loadCompanyConfig(rawConfig)
}

function saveToStorage(config: CompanyConfig): void {
  const validated = sanitizeCompanyConfig(config)

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(validated))
  } catch {
    // Quota may be exceeded or storage may be disabled.
  }

}

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<CompanyConfig>(loadFromStorage)

  useEffect(() => {
    saveToStorage(config)
  }, [config])

  const updateConfig = useCallback((partial: Partial<CompanyConfig>) => {
    setConfig(previous => ({ ...previous, ...partial }))
  }, [])

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_COMPANY_CONFIG)
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  const exportConfig = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify(config, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'danfegen-config.json'
    link.click()
    URL.revokeObjectURL(url)
  }, [config])

  const importConfig = useCallback((json: string): boolean => {
    const imported = importCompanyConfig(json, config)
    if (!imported) return false

    setConfig(imported)
    return true
  }, [config])

  return (
    <CompanyContext.Provider value={{ config, updateConfig, resetConfig, exportConfig, importConfig }}>
      {children}
    </CompanyContext.Provider>
  )
}

export function useCompany(): CompanyContextValue {
  const context = useContext(CompanyContext)
  if (!context) throw new Error('useCompany deve ser usado dentro de <CompanyProvider>')
  return context
}
