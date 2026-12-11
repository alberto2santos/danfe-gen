import AxeBuilder from '@axe-core/playwright'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import JSZip from 'jszip'
import { expect, test, type Download } from '@playwright/test'

const examplePath = (filename: string) => path.resolve('examples', filename)

async function downloadedBytes(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream()
  if (!stream) throw new Error('O navegador não disponibilizou o PDF baixado para leitura.')

  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

async function downloadedPdfContent(download: Download): Promise<{ text: string; pages: number }> {
  const pdf = await downloadedBytes(download)
  expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF')

  const document = await getDocument({ data: new Uint8Array(pdf) }).promise
  const pages: string[] = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    pages.push(content.items
      .filter(item => 'str' in item)
      .map(item => 'str' in item ? item.str : '')
      .join(' '))
  }
  return { text: pages.join(' '), pages: document.numPages }
}

async function downloadedPdfText(download: Download): Promise<string> {
  return (await downloadedPdfContent(download)).text
}

test('uploads a fictitious NF-e, previews it and downloads a readable DANFE PDF', async ({ page }) => {
  await page.goto('/')

  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations).toEqual([])

  await page.locator('input[type="file"]').first().setInputFiles(examplePath('one-item.xml'))
  await expect(page.getByText('Emitente Ficticio de Testes').first()).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF A4' }).click()
  const text = await downloadedPdfText(await downloadPromise)
  expect(text.replace(/\D/g, '')).toContain('8'.repeat(44))
})

test('uploads a ZIP containing three fictitious XMLs and completes the batch', async ({ page }) => {
  const xml = await readFile(examplePath('one-item.xml'))
  const zip = new JSZip()
  zip.file('nfe-1.xml', xml)
  zip.file('nfe-2.xml', xml)
  zip.file('nfe-3.xml', xml)
  const archive = await zip.generateAsync({ type: 'nodebuffer' })

  await page.goto('/')
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'lote-ficticio.zip',
    mimeType: 'application/zip',
    buffer: archive,
  })
  await expect(page.getByText('3 de 3 selecionados')).toBeVisible()
  const previewAccessibility = await new AxeBuilder({ page }).analyze()
  expect(previewAccessibility.violations).toEqual([])
  await page.getByRole('button', { name: 'Processar 3 NF-e' }).click()
  await expect(page.getByText('Lote concluído com sucesso')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('3/3')).toBeVisible()
  const batchAccessibility = await new AxeBuilder({ page }).analyze()
  expect(batchAccessibility.violations).toEqual([])

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar ZIP de PDFs' }).click()
  const downloadedArchive = await JSZip.loadAsync(await downloadedBytes(await downloadPromise))
  const entries = Object.values(downloadedArchive.files).filter(file => !file.dir)
  expect(entries).toHaveLength(3)
  for (const entry of entries) {
    expect((await entry.async('nodebuffer')).subarray(0, 4).toString('ascii')).toBe('%PDF')
  }
})

test('keeps modal focus contained and checks dark theme accessibility', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/dark/)

  const mainAccessibility = await new AxeBuilder({ page }).analyze()
  expect(mainAccessibility.violations).toEqual([])

  const settingsTrigger = page.getByRole('button', { name: 'Abrir configurações da empresa' })
  await settingsTrigger.click()
  const settingsDialog = page.getByRole('dialog', { name: 'Configurações da empresa' })
  await expect(settingsDialog).toBeVisible()

  const settingsAccessibility = await new AxeBuilder({ page }).analyze()
  expect(settingsAccessibility.violations).toEqual([])

  await expect(settingsDialog.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Shift+Tab')
  await expect(settingsDialog.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(settingsDialog.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(settingsDialog).toBeHidden()
  await expect(settingsTrigger).toBeFocused()

  const helpTrigger = page.getByRole('button', { name: 'Abrir ajuda' })
  await helpTrigger.click()
  const helpDialog = page.getByRole('dialog', { name: 'Central de Ajuda — DanfeGen' })
  await expect(helpDialog).toBeVisible()

  const helpAccessibility = await new AxeBuilder({ page }).analyze()
  expect(helpAccessibility.violations).toEqual([])

  await page.keyboard.press('Escape')
  await expect(helpDialog).toBeHidden()
  await expect(helpTrigger).toBeFocused()
})

test('processes a folder into one merged PDF with the configured filename', async ({ page }) => {
  const xml = await readFile(examplePath('one-item.xml'))
  const folder = await mkdtemp(path.join(tmpdir(), 'danfegen-folder-'))
  await Promise.all([1, 2, 3].map(index =>
    writeFile(path.join(folder, `nfe-${index}.xml`), xml),
  ))

  try {
  await page.goto('/')
  await page.locator('input[webkitdirectory]').setInputFiles(folder)

  await expect(page.getByText('3 de 3 selecionados')).toBeVisible()
  await page.getByLabel('Padrão do nome dos PDFs').fill('lote-{numero}-{serie}')
  await page.getByLabel('PDF único mesclado').check()
  await page.getByRole('button', { name: 'Processar 3 NF-e' }).click()
  await expect(page.getByText('Lote concluído com sucesso')).toBeVisible({ timeout: 30_000 })

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF único' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('danfegen-lote.pdf')
  const pdf = await downloadedPdfContent(download)
  expect(pdf.pages).toBe(3)
  expect(pdf.text.replace(/\D/g, '')).toContain('8'.repeat(44))
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
})

test('keeps the 50-file batch responsive and creates one ZIP', async ({ page }) => {
  test.setTimeout(180_000)
  const xml = await readFile(examplePath('one-item.xml'))
  const zip = new JSZip()
  for (let index = 1; index <= 50; index++) {
    zip.file(`nfe-${index}.xml`, xml)
  }
  const archive = await zip.generateAsync({ type: 'nodebuffer' })

  await page.goto('/')
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'lote-50-ficticio.zip',
    mimeType: 'application/zip',
    buffer: archive,
  })
  await expect(page.getByText('50 de 50 selecionados')).toBeVisible()
  await page.getByRole('button', { name: 'Processar 50 NF-e' }).click()
  await expect(page.getByText('Lote concluído com sucesso')).toBeVisible({ timeout: 150_000 })
  await expect(page.getByText('50/50')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar ZIP de PDFs' }).click()
  const result = await JSZip.loadAsync(await downloadedBytes(await downloadPromise))
  expect(Object.values(result.files).filter(file => !file.dir)).toHaveLength(50)
})
