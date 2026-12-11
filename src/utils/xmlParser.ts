import type {
  NFeDados, NFeEmitente, NFeDestinatario,
  NFeDecimal, NFeProduto, NFeTotais, NFeTransporte, NFeVolume,
} from '@/types/nfe.types'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { validateNFe, type NFeRaw } from '@/schemas/nfeSchema'
import { formatCNPJ, formatCPF, formatCEP, formatPhone } from '@/utils/formatters'
import type { ParseResult } from '@/types/nfe.types'

const MAX_XML_BYTES = 1_048_576
const MAX_XML_DEPTH = 64

function exceedsXmlDepth(xml: string): boolean {
  let depth = 0
  let index = 0

  while (index < xml.length) {
    if (xml[index] !== '<') {
      index++
      continue
    }

    if (xml.startsWith('<!--', index)) {
      const end = xml.indexOf('-->', index + 4)
      if (end === -1) return false
      index = end + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', index)) {
      const end = xml.indexOf(']]>', index + 9)
      if (end === -1) return false
      index = end + 3
      continue
    }
    if (xml.startsWith('<?', index)) {
      const end = xml.indexOf('?>', index + 2)
      if (end === -1) return false
      index = end + 2
      continue
    }

    let end = index + 1
    let quote = ''
    while (end < xml.length) {
      const char = xml[end]!
      if (quote) {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'") {
        quote = char
      } else if (char === '>') {
        break
      }
      end++
    }
    if (end >= xml.length) return false

    const token = xml.slice(index + 1, end).trim()
    if (!token.startsWith('!')) {
      if (token.startsWith('/')) {
        depth--
      } else if (!token.endsWith('/')) {
        depth++
        if (depth > MAX_XML_DEPTH) return true
      }
    }
    index = end + 1
  }

  return false
}

export function parseNFeXml(xmlText: string): ParseResult {
  if (new TextEncoder().encode(xmlText).byteLength > MAX_XML_BYTES) {
    return { success: false, error: 'XML excede o limite de 1 MB.' }
  }

  const xml = xmlText.replace(/^\uFEFF/, '')
  if (/<!DOCTYPE/i.test(xml)) {
    return { success: false, error: 'XML com declaração DOCTYPE não é permitido.' }
  }
  if (exceedsXmlDepth(xml)) {
    return { success: false, error: `XML excede a profundidade máxima de ${MAX_XML_DEPTH} níveis.` }
  }

  const validationResult = XMLValidator.validate(xml)
  if (validationResult !== true) {
    return { success: false, error: 'XML malformado. Verifique a estrutura do arquivo.' }
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    processEntities: false,
    isArray: tagName => ['det', 'vol', 'dup', 'autXML'].includes(tagName),
  })
  const raw = parser.parse(xml)
  const nfeNode = raw?.nfeProc?.NFe?.infNFe ?? raw?.NFe?.infNFe ?? null

  if (!nfeNode) {
    return {
      success: false,
      error: 'XML inválido: estrutura de NF-e não encontrada. Verifique se o arquivo é um XML de NF-e válido.',
    }
  }

  const result = validateNFe(nfeNode)
  if (!result.success) {
    return { success: false, error: `XML com campos obrigatórios ausentes: ${result.error}` }
  }

  const protocol = raw?.nfeProc?.protNFe?.infProt
  const chNFe = String(
    protocol?.chNFe ??
    String(nfeNode?.['@_Id'] ?? '').replace(/^NFe/, '')
  )

  return {
    success: true,
    data: extractNFe(nfeNode as NFeRaw, chNFe, protocol?.cStat),
  }
}

/* ============================================================
   extractNFe
   Converte o objeto raw (já validado pelo Zod) no tipo NFeDados
   normalizado e tipado que o restante da aplicação consome.
   ============================================================ */
export function extractNFe(raw: NFeRaw, chNFe: string, cStat?: string): NFeDados {
  return {
    // ─── Identificação ─────────────────────────────────────
    chNFe:    String(chNFe).replace(/\D/g, ''),  // ✅ String() blindagem extra
    nNF:      String(raw.ide.nNF),
    serie:    String(raw.ide.serie),
    dhEmi:    raw.ide.dhEmi,
    dhSaiEnt: raw.ide.dhSaiEnt,
    natOp:    raw.ide.natOp,
    tpNF:     raw.ide.tpNF,
    tpEmis:   raw.ide.tpEmis,
    tpAmb:    raw.ide.tpAmb,
    cStat,
    finNFe:   raw.ide.finNFe,
    cMunFG:   raw.ide.cMunFG,

    // ─── Emitente ───────────────────────────────────────────
    emitente:     extractEmitente(raw.emit),

    // ─── Destinatário ───────────────────────────────────────
    destinatario: extractDestinatario(raw.dest),

    // ─── Produtos ───────────────────────────────────────────
    produtos:     raw.det.map(extractProduto),

    // ─── Totais ─────────────────────────────────────────────
    totais:       extractTotais(raw.total),

    // ─── Transporte ─────────────────────────────────────────
    transporte:   raw.transp ? extractTransporte(raw.transp) : undefined,

    // ─── Cobrança / duplicatas ──────────────────────────────
    cobr: raw.cobr ? {
      fat: raw.cobr.fat ? {
        nFat:  raw.cobr.fat.nFat  ? String(raw.cobr.fat.nFat)  : undefined,
        vOrig: raw.cobr.fat.vOrig,
        vDesc: raw.cobr.fat.vDesc,
        vLiq:  raw.cobr.fat.vLiq,
      } : undefined,
      dup: raw.cobr.dup?.map(d => ({
        nDup:  String(d.nDup),
        dVenc: d.dVenc,
        vDup:  d.vDup,
      })),
    } : undefined,

    // ─── Informações adicionais ─────────────────────────────
    infCpl:     raw.infAdic?.infCpl,
    infAdFisco: raw.infAdic?.infAdFisco,
  }
}

/* ─── Emitente ────────────────────────────────────────────────── */
function extractEmitente(emit: NFeRaw['emit']): NFeEmitente {
  const end = emit.enderEmit
  return {
    CNPJ:    emit.CNPJ ? formatCNPJ(emit.CNPJ) : undefined,
    CPF:     emit.CPF  ? formatCPF(emit.CPF)   : undefined,
    xNome:   emit.xNome.trim(),
    xFant:   emit.xFant?.trim(),
    xLgr:    end.xLgr,
    nro:     String(end.nro),
    xCpl:    end.xCpl,
    xBairro: end.xBairro,
    cMun:    String(end.cMun),
    xMun:    end.xMun,
    UF:      end.UF,
    CEP:     end.CEP ? formatCEP(end.CEP) : undefined,
    fone:    end.fone ? formatPhone(String(end.fone)) : undefined,
    IE:      emit.IE,
    CRT:     emit.CRT,
  }
}

/* ─── Destinatário ────────────────────────────────────────────── */
function extractDestinatario(dest: NFeRaw['dest']): NFeDestinatario {
  const end = dest.enderDest
  return {
    CNPJ:      dest.CNPJ ? formatCNPJ(dest.CNPJ) : undefined,
    CPF:       dest.CPF  ? formatCPF(dest.CPF)   : undefined,
    xNome:     dest.xNome.trim(),
    xLgr:      end.xLgr,
    nro:       String(end.nro),
    xCpl:      end.xCpl,
    xBairro:   end.xBairro,
    cMun:      String(end.cMun),
    xMun:      end.xMun,
    UF:        end.UF,
    CEP:       end.CEP ? formatCEP(end.CEP) : undefined,
    fone:      end.fone ? formatPhone(String(end.fone)) : undefined,
    email:     dest.email?.toLowerCase().trim(),
    indIEDest: dest.indIEDest !== undefined ? Number(dest.indIEDest) : undefined,
  }
}

/* ─── Produto / item ──────────────────────────────────────────── */
function extractProduto(det: NFeRaw['det'][number]): NFeProduto {
  const p   = det.prod
  const imp = det.imposto

  // ─── Extrai CST ou CSOSN do bloco ICMS ──────────────────
  const icmsBlock = imp?.ICMS
    ? Object.values(imp.ICMS)[0] as Record<string, unknown>
    : undefined

  const CST   = icmsBlock?.CST   ? String(icmsBlock.CST)   : undefined
  const CSOSN = icmsBlock?.CSOSN ? String(icmsBlock.CSOSN) : undefined
  const pICMS = decimalValue(icmsBlock?.pICMS)
  const vICMS = decimalValue(icmsBlock?.vICMS)

  // ─── Extrai IPI ──────────────────────────────────────────
  const ipiBlock = imp?.IPI
    ? Object.values(imp.IPI)[0] as Record<string, unknown>
    : undefined

  const pIPI = decimalValue(ipiBlock?.pIPI)
  const vIPI = decimalValue(ipiBlock?.vIPI)

  return {
    nItem:    Number(det['@_nItem']),
    cProd:    String(p.cProd),
    cEAN:     p.cEAN ? String(p.cEAN) : undefined,
    xProd:    String(p.xProd).trim(),
    NCM:      String(p.NCM),
    CFOP:     String(p.CFOP),
    uCom:     String(p.uCom),
    qCom:     p.qCom,
    vUnCom:   p.vUnCom,
    vProd:    p.vProd,
    xPed:     p.xPed     ? String(p.xPed)     : undefined,
    nItemPed: p.nItemPed ? String(p.nItemPed) : undefined,
    CST,
    CSOSN,
    pICMS,
    vICMS,
    pIPI,
    vIPI,
  }
}

/* ─── Totais ──────────────────────────────────────────────────── */
function extractTotais(total: NFeRaw['total']): NFeTotais {
  const t = total.ICMSTot
  return {
    vBC:      t.vBC,
    vICMS:    t.vICMS,
    vIPI:     t.vIPI,
    vPIS:     t.vPIS,
    vCOFINS:  t.vCOFINS,
    vProd:    t.vProd,
    vFrete:   t.vFrete,
    vSeg:     t.vSeg,
    vDesc:    t.vDesc,
    vOutro:   t.vOutro,
    vNF:      t.vNF,
    vTotTrib: t.vTotTrib,
  }
}

function decimalValue(value: unknown): NFeDecimal | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  return String(value)
}

/* ─── Transporte ──────────────────────────────────────────────── */
function extractTransporte(transp: NonNullable<NFeRaw['transp']>): NFeTransporte {
  const tr  = transp.transporta
  const vol = transp.vol?.[0]
  const volumes: NFeVolume[] | undefined = transp.vol?.map(item => ({
    qVol: item.qVol,
    esp: item.esp,
    marca: item.marca,
    nVol: item.nVol,
    pesoL: item.pesoL,
    pesoB: item.pesoB,
  }))

  return {
    modFrete: transp.modFrete,
    xNome:    tr?.xNome,
    CNPJ:     tr?.CNPJ ? formatCNPJ(tr.CNPJ) : undefined,
    IE:       tr?.IE,
    xEnder:   tr?.xEnder,
    xMun:     tr?.xMun,
    UF:       tr?.UF,
    placa:    transp.veicTransp?.placa,
    qVol:     vol?.qVol,
    esp:      vol?.esp,
    marca:    vol?.marca,
    pesoL:    vol?.pesoL,
    pesoB:    vol?.pesoB,
    volumes,
  }
}