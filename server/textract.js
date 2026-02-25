/**
 * AWS Textract: extract text from document images (e.g. PDF pages rendered as PNG).
 * Requires AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION in env.
 */
import { TextractClient, DetectDocumentTextCommand } from '@aws-sdk/client-textract'

const region = process.env.AWS_REGION || 'us-east-1'
const client = new TextractClient({
  region,
  ...(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
    ? {
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        },
      }
    : {}),
})

/**
 * Decode a data URL or raw base64 string to a Buffer for Textract.
 * @param {string} dataUrl - "data:image/png;base64,..." or raw base64
 * @returns {Buffer}
 */
function decodeImageBytes(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') throw new Error('Invalid image data')
  const base64 = dataUrl.includes('base64,') ? dataUrl.slice(dataUrl.indexOf('base64,') + 7) : dataUrl
  return Buffer.from(base64, 'base64')
}

/**
 * Extract text from a single image using Textract DetectDocumentText.
 * @param {Buffer} imageBytes
 * @returns {Promise<string>} - Lines of text joined by newlines
 */
export async function extractTextFromImage(imageBytes) {
  const response = await client.send(
    new DetectDocumentTextCommand({
      Document: { Bytes: new Uint8Array(imageBytes) },
    })
  )
  const lines = (response.Blocks || [])
    .filter((b) => b.BlockType === 'LINE' && b.Text)
    .map((b) => b.Text)
  return lines.join('\n')
}

/**
 * Extract text from multiple images (e.g. PDF pages). Concatenates with double newline between pages.
 * @param {string[]} images - Array of base64 data URLs or raw base64 strings
 * @returns {Promise<string>}
 */
export async function extractTextFromImages(images) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('images array required and must not be empty')
  }
  if (images.length > 20) {
    throw new Error('Maximum 20 pages per document')
  }
  const parts = []
  for (const dataUrl of images) {
    const bytes = decodeImageBytes(dataUrl)
    const pageText = await extractTextFromImage(bytes)
    parts.push(pageText)
  }
  return parts.join('\n\n')
}

export function isTextractConfigured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID?.trim() &&
      process.env.AWS_SECRET_ACCESS_KEY?.trim()
  )
}
