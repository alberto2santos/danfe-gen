import { describe, expect, it } from 'vitest'
import { paginateProductRows } from './danfePagination'

describe('paginateProductRows', () => {
  it('keeps an empty table on a single page', () => {
    expect(paginateProductRows([])).toEqual([{ start: 0, end: 0 }])
  })

  it('splits 80 short rows without exceeding the row limit or dropping rows', () => {
    const products = Array.from({ length: 80 }, (_, index) => ({ xProd: `Item ${index + 1}` }))
    const pages = paginateProductRows(products)

    expect(pages.length).toBeGreaterThan(1)
    expect(pages.every(page => page.end - page.start <= 22)).toBe(true)
    expect(pages[0]?.start).toBe(0)
    expect(pages.at(-1)?.end).toBe(80)
    expect(pages.slice(1).every((page, index) => page.start === pages[index]!.end)).toBe(true)
  })

  it('moves long descriptions into smaller page chunks instead of cutting item rows', () => {
    const products = [
      { xProd: 'Short item' },
      ...Array.from({ length: 12 }, (_, index) => ({
        xProd: `Long item ${index} ${'descrição extensa '.repeat(30)}`,
      })),
      { xProd: 'Last item' },
    ]
    const pages = paginateProductRows(products)

    expect(pages.some(page => page.end - page.start < 12)).toBe(true)
    expect(pages.flatMap(page => products.slice(page.start, page.end))).toEqual(products)
  })
})
