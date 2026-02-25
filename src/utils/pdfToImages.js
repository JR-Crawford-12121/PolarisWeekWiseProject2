/**
 * Render a PDF file to an array of PNG data URLs (one per page) for AI vision.
 * Uses pdfjs-dist; tables and layout are preserved in the image for reliable extraction.
 */
import * as pdfjsLib from 'pdfjs-dist'

// pdfjs-dist requires a worker. Set from bundled worker (Vite) or CDN so PDF upload works.
const workerVersion = typeof pdfjsLib.version === 'string' ? pdfjsLib.version : '5.4.624'
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${workerVersion}/build/pdf.worker.min.mjs`

const MAX_PAGES = 20
const SCALE = 2

/**
 * @param {File} file - PDF file
 * @returns {Promise<string[]>} - Array of data URLs (image/png)
 */
export async function pdfFileToImageUrls(file) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const numPages = Math.min(pdf.numPages, MAX_PAGES)
  const urls = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i)
    const viewport = page.getViewport({ scale: SCALE })
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise
    urls.push(canvas.toDataURL('image/png'))
  }

  return urls
}
