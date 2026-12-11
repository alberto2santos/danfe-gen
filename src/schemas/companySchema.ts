import { z } from 'zod'
import {
  DEFAULT_COMPANY_CONFIG,
  type CompanyConfig as CompanyConfigType,
} from '@/types/company.types'

export type { CompanyConfig } from '@/types/company.types'

const MAX_LOGO_BYTES = 512_000
const LOGO_DATA_URL = /^data:(image\/[a-z0-9][a-z0-9.+-]*)(?:;charset=[a-z0-9._-]+)?;base64,([a-z0-9+/]+={0,2})$/i
const BASE64_PAYLOAD = /^(?:[a-z0-9+/]{4})*(?:[a-z0-9+/]{2}==|[a-z0-9+/]{3}=)?$/i

function getLogoBytes(value: string): number | null {
  if (value === '') return 0
  const match = LOGO_DATA_URL.exec(value)
  if (!match) return null

  const payload = match[2]
  if (!payload || payload.length % 4 !== 0 || !BASE64_PAYLOAD.test(payload)) return null

  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  return (payload.length / 4) * 3 - padding
}

function isValidLogo(value: string): boolean {
  return getLogoBytes(value) !== null
}

export function isLogoOversized(value: string): boolean {
  const size = getLogoBytes(value)
  return size !== null && size > MAX_LOGO_BYTES
}

const logoUrlSchema = z.string().refine(isValidLogo, {
  message: 'O logo deve ser uma imagem Base64 válida.',
})

const colorSchema = z.string().regex(/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i, {
  message: 'A cor deve estar em formato hexadecimal CSS.',
})

const optionalStringSchema = z.string().optional()

export const companySchema = z.object({
  version:       z.literal(1),
  name:          z.string(),
  cnpj:          z.string(),
  ie:            optionalStringSchema,
  address:       optionalStringSchema,
  phone:         optionalStringSchema,
  email:         optionalStringSchema,
  logoUrl:       logoUrlSchema,
  logoPosition:  z.enum(['left', 'center', 'right']),
  primaryColor:  colorSchema,
  showLogo:      z.boolean(),
  showWatermark: z.boolean(),
})

type FieldSchema<T> = z.ZodType<T>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function readField<T>(
  record: Record<string, unknown>,
  key: string,
  schema: FieldSchema<T>,
  missingFallback: T,
  invalidFallback: T,
): T {
  if (!hasOwn(record, key)) return missingFallback

  const result = schema.safeParse(record[key])
  return result.success ? result.data : invalidFallback
}

interface CompanyConfigFallbacks {
  missing?: CompanyConfigType
  invalid?: CompanyConfigType
}

/** Mantém cada campo válido e usa defaults apenas nos campos ausentes ou inválidos. */
export function sanitizeCompanyConfig(
  value: unknown,
  fallbacks: CompanyConfigFallbacks = {},
): CompanyConfigType {
  const missing = fallbacks.missing ?? DEFAULT_COMPANY_CONFIG
  const invalid = fallbacks.invalid ?? DEFAULT_COMPANY_CONFIG

  if (!isRecord(value)) {
    return {
      ...invalid,
      version: 1,
    }
  }

  const ie = readField(value, 'ie', optionalStringSchema, missing.ie, invalid.ie)
  const address = readField(value, 'address', optionalStringSchema, missing.address, invalid.address)
  const phone = readField(value, 'phone', optionalStringSchema, missing.phone, invalid.phone)
  const email = readField(value, 'email', optionalStringSchema, missing.email, invalid.email)

  const sanitized: CompanyConfigType = {
    version: 1,
    name: readField(value, 'name', z.string(), missing.name, invalid.name),
    cnpj: readField(value, 'cnpj', z.string(), missing.cnpj, invalid.cnpj),
    ...(ie === undefined ? {} : { ie }),
    ...(address === undefined ? {} : { address }),
    ...(phone === undefined ? {} : { phone }),
    ...(email === undefined ? {} : { email }),
    logoUrl: readField(value, 'logoUrl', logoUrlSchema, missing.logoUrl, invalid.logoUrl),
    logoPosition: readField(value, 'logoPosition', companySchema.shape.logoPosition, missing.logoPosition, invalid.logoPosition),
    primaryColor: readField(value, 'primaryColor', colorSchema, missing.primaryColor, invalid.primaryColor),
    showLogo: readField(value, 'showLogo', z.boolean(), missing.showLogo, invalid.showLogo),
    showWatermark: readField(value, 'showWatermark', z.boolean(), missing.showWatermark, invalid.showWatermark),
  }

  return companySchema.parse(sanitized) as CompanyConfigType
}

/** Lê a configuração salva e aplica defaults somente aos campos inválidos. */
export function loadCompanyConfig(rawConfig: string | null): CompanyConfigType {
  let parsed: unknown = null

  if (rawConfig) {
    try {
      parsed = JSON.parse(rawConfig) as unknown
    } catch {
      parsed = null
    }
  }

  return sanitizeCompanyConfig(parsed)
}

/** Importa campos válidos; campos ausentes mantêm o valor atual e inválidos usam defaults. */
export function importCompanyConfig(
  json: string,
  current: CompanyConfigType,
): CompanyConfigType | null {
  let parsed: unknown

  try {
    parsed = JSON.parse(json) as unknown
  } catch {
    return null
  }

  if (!isRecord(parsed)) return null

  return sanitizeCompanyConfig(parsed, {
    missing: current,
    invalid: DEFAULT_COMPANY_CONFIG,
  })
}

export function validateCompany(data: unknown):
  | { success: true; data: CompanyConfigType }
  | { success: false; error: string } {
  const result = companySchema.safeParse(data)

  if (result.success) {
    return { success: true, data: result.data as CompanyConfigType }
  }

  const error = result.error.issues
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join(' | ')

  return { success: false, error }
}

export const defaultCompanyConfig: CompanyConfigType = DEFAULT_COMPANY_CONFIG
