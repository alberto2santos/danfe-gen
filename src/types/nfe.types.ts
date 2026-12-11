// ─── Tipagem completa NF-e 4.0 ────────────────────────────────

export interface NFeEmitente {
  CNPJ?:   string | undefined
  CPF?:    string | undefined
  xNome:   string
  xFant?:  string | undefined
  xLgr:    string
  nro:     string
  xCpl?:   string | undefined
  xBairro: string
  cMun:    string
  xMun:    string
  UF:      string
  CEP?:    string | undefined
  fone?:   string | undefined
  IE?:     string | undefined
  CRT:     string
}

export interface NFeDestinatario {
  CNPJ?:      string | undefined
  CPF?:       string | undefined
  xNome:      string
  xLgr:       string
  nro:        string
  xCpl?:      string | undefined
  xBairro:    string
  cMun:       string
  xMun:       string
  UF:         string
  CEP?:       string | undefined
  fone?:      string | undefined
  email?:     string | undefined
  indIEDest?: number | undefined
}

export type NFeDecimal = string

export interface NFeProduto {
  nItem:     number
  cProd:     string
  cEAN?:     string | undefined
  xProd:     string
  NCM:       string
  CFOP:      string
  uCom:      string
  qCom:      NFeDecimal
  vUnCom:    NFeDecimal
  vProd:     NFeDecimal
  xPed?:     string | undefined
  nItemPed?: string | undefined
  CST?:      string | undefined
  CSOSN?:    string | undefined
  pICMS?:    NFeDecimal | undefined
  vICMS?:    NFeDecimal | undefined
  pIPI?:     NFeDecimal | undefined
  vIPI?:     NFeDecimal | undefined
}

export interface NFeTotais {
  vBC:       NFeDecimal
  vICMS:     NFeDecimal
  vIPI?:     NFeDecimal | undefined
  vPIS:      NFeDecimal
  vCOFINS:   NFeDecimal
  vProd:     NFeDecimal
  vFrete?:   NFeDecimal | undefined
  vSeg?:     NFeDecimal | undefined
  vDesc?:    NFeDecimal | undefined
  vOutro?:   NFeDecimal | undefined
  vNF:       NFeDecimal
  vTotTrib?: NFeDecimal | undefined
}

export interface NFeVolume {
  qVol?: NFeDecimal | undefined
  esp?: string | undefined
  marca?: string | undefined
  nVol?: string | undefined
  pesoL?: NFeDecimal | undefined
  pesoB?: NFeDecimal | undefined
}

export interface NFeTransporte {
  modFrete:  string
  xNome?:    string | undefined
  CNPJ?:     string | undefined
  IE?:       string | undefined
  xEnder?:   string | undefined
  xMun?:     string | undefined
  UF?:       string | undefined
  placa?:    string | undefined
  qVol?:     NFeDecimal | undefined
  esp?:      string | undefined
  marca?:    string | undefined
  pesoL?:    NFeDecimal | undefined
  pesoB?:    NFeDecimal | undefined
  volumes?:  NFeVolume[] | undefined
}

export interface NFeDupFat {
  nFat?:  string | undefined
  vOrig?: NFeDecimal | undefined
  vDesc?: NFeDecimal | undefined
  vLiq?:  NFeDecimal | undefined
}

export interface NFeDup {
  nDup:  string
  dVenc: string
  vDup:  NFeDecimal
}

export interface NFeCobr {
  fat?: NFeDupFat | undefined
  dup?: NFeDup[]  | undefined
}

export interface NFeDados {
  chNFe:     string
  nNF:       string
  serie:     string
  dhEmi:     string
  dhSaiEnt?: string | undefined
  natOp:     string
  tpNF:      string
  tpEmis?:   string | undefined
  tpAmb?:    string | undefined
  cStat?:    string | undefined
  finNFe?:   string | undefined
  cMunFG?:   string | undefined

  emitente:     NFeEmitente
  destinatario: NFeDestinatario
  produtos:     NFeProduto[]
  totais:       NFeTotais
  transporte?:  NFeTransporte | undefined

  cobr?: NFeCobr | undefined

  infCpl?:     string | undefined
  infAdFisco?: string | undefined
  xJust?:      string | undefined
}

// ─── Status do fluxo de telas ─────────────────────────────────
export type AppStep    = 'upload' | 'preview' | 'download'
export type DanfeFormat = 'a4' | 'thermal'

export type ParseResult =
  | { success: true; data: NFeDados }
  | { success: false; error: string }