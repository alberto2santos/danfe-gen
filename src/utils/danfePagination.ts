import { ROW_H } from './danfeLayout'

const MAX_PRODUCT_ROWS_PER_PAGE = 22
const PRODUCT_HEIGHT_BUDGET = 330
const DESCRIPTION_CHARACTERS_PER_LINE = 90
const DESCRIPTION_LINE_HEIGHT = 7.5
const ROW_VERTICAL_PADDING = 4

export interface ProductPageChunk {
  start: number
  end: number
}

export function paginateProductRows(
  products: ReadonlyArray<{ xProd: string }>,
): ProductPageChunk[] {
  if (products.length === 0) return [{ start: 0, end: 0 }]

  const pages: ProductPageChunk[] = []
  let start = 0
  let rowCount = 0
  let height = 0

  products.forEach((product, index) => {
    const descriptionLines = Math.max(
      1,
      Math.ceil(Array.from(product.xProd).length / DESCRIPTION_CHARACTERS_PER_LINE),
    )
    const rowHeight = Math.max(
      ROW_H.product,
      ROW_VERTICAL_PADDING + descriptionLines * DESCRIPTION_LINE_HEIGHT,
    )

    if (
      rowCount > 0
      && (rowCount >= MAX_PRODUCT_ROWS_PER_PAGE || height + rowHeight > PRODUCT_HEIGHT_BUDGET)
    ) {
      pages.push({ start, end: index })
      start = index
      rowCount = 0
      height = 0
    }

    rowCount++
    height += rowHeight
  })

  pages.push({ start, end: products.length })
  return pages
}
