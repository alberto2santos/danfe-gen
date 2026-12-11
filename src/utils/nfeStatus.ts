export type NFeDocumentStatus =
  | 'homologation'
  | 'no-protocol'
  | 'denied'
  | 'authorized'
  | 'unknown'

export function getNFeDocumentStatus(
  tpAmb: string | undefined,
  cStat: string | undefined,
): NFeDocumentStatus {
  if (tpAmb === '2') return 'homologation'
  if (!cStat) return 'no-protocol'
  if (cStat === '100' || cStat === '150') return 'authorized'
  if (cStat === '110' || cStat === '301' || cStat === '302') return 'denied'
  return 'unknown'
}

export function getNFeStatusLabel(status: NFeDocumentStatus): string {
  switch (status) {
    case 'homologation': return 'SEM VALOR FISCAL — AMBIENTE DE HOMOLOGAÇÃO'
    case 'no-protocol': return 'PROTOCOLO AUSENTE — STATUS NÃO CONFIRMADO'
    case 'denied': return 'NF-e DENEGADA — SEM VALOR FISCAL'
    case 'authorized': return 'AUTORIZADA'
    case 'unknown': return 'STATUS DO PROTOCOLO NÃO RECONHECIDO — CONFIRA NA SEFAZ'
  }
}

export function getNFeWatermark(status: NFeDocumentStatus): string | null {
  switch (status) {
    case 'homologation': return 'SEM VALOR FISCAL — HOMOLOGAÇÃO'
    case 'no-protocol': return 'PROTOCOLO AUSENTE'
    case 'denied': return 'NF-e DENEGADA'
    case 'authorized': return null
    case 'unknown': return 'STATUS NÃO CONFIRMADO'
  }
}
