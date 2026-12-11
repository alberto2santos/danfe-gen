import Decimal from 'decimal.js'
import type { NFeProduto } from '@/types/nfe.types'

export interface ProductTotalCheck {
  calculated: string
  declared: string
  differs: boolean
}

export function checkProductTotal(
  products: Pick<NFeProduto, 'vProd'>[],
  declaredTotal: string,
): ProductTotalCheck {
  const calculated = products.reduce(
    (sum, product) => sum.plus(product.vProd),
    new Decimal(0),
  )
  const declared = new Decimal(declaredTotal)

  return {
    calculated: calculated.toFixed(4, Decimal.ROUND_HALF_UP),
    declared: declared.toFixed(4, Decimal.ROUND_HALF_UP),
    differs: !calculated.equals(declared),
  }
}
