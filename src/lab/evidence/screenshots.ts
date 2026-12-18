// Screenshots as bug-report evidence: capture the practice app, turn images into WebP,
// and upload them to the local server (server/qa_server/screenshots.py).
import type { Screenshot } from '../../types'

export const MAX_SHOTS_PER_REPORT = 6
export const MAX_SHOT_BYTES = 2 * 1024 * 1024
/** Bigger images are scaled down before saving: plenty for a bug report, and keeps files small. */
const MAX_SIDE = 2560

export const screenshotUrl = (id: string) => `/api/screenshots/${encodeURIComponent(id)}`

/** Remove the key entirely when the list is empty, so saved data has no `screenshots: []`. */
export function withScreenshots<T extends { screenshots?: Screenshot[] }>(obj: T, shots: Screenshot[]): T {
  const copy = { ...obj }
  if (shots.length) copy.screenshots = shots
  else delete copy.screenshots
  return copy
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
}

function scaled(src: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(src.width * factor))
  c.height = Math.max(1, Math.round(src.height * factor))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c
}

/** Encode as WebP under 2 MB: lower the quality first, then the size. */
export async function canvasToWebp(source: HTMLCanvasElement): Promise<{ blob: Blob; width: number; height: number }> {
  let canvas = source
  const longest = Math.max(canvas.width, canvas.height)
  if (longest > MAX_SIDE) canvas = scaled(canvas, MAX_SIDE / longest)
  for (let round = 0; round < 4; round++) {
    for (const quality of [0.9, 0.75, 0.6]) {
      const blob = await toBlob(canvas, quality)
      if (!blob) throw new Error("The browser couldn't turn the image into a file.")
      if (blob.type !== 'image/webp') throw new Error("This browser can't save WebP images. Try Chrome, Edge or Firefox.")
      if (blob.size <= MAX_SHOT_BYTES) return { blob, width: canvas.width, height: canvas.height }
    }
    canvas = scaled(canvas, 0.75)
  }
  throw new Error('The image is too detailed to fit in 2 MB, even scaled down.')
}

/** An image file (upload or paste) as WebP. */
export async function fileToWebp(file: Blob) {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error("That image couldn't be opened. Try a PNG, JPEG or WebP file.")
  }
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvasToWebp(canvas)
}

/**
 * Swap each `position: sticky` element for `position: relative` with the offset it is stuck at,
 * so it stays exactly where it shows on screen (nothing visibly moves). Returns the undo.
 */
function pinStickyElements(root: HTMLElement): () => void {
  const undo: (() => void)[] = []
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    if (getComputedStyle(el).position !== 'sticky') continue
    const before = { position: el.style.position, top: el.style.top, left: el.style.left }
    const stuck = el.getBoundingClientRect()
    el.style.position = 'relative'
    el.style.top = '0px'
    el.style.left = '0px'
    const natural = el.getBoundingClientRect()
    el.style.top = `${stuck.top - natural.top}px`
    el.style.left = `${stuck.left - natural.left}px`
    undo.push(() => Object.assign(el.style, before))
  }
  return () => undo.reverse().forEach((f) => f())
}

/**
 * Capture a practice app's browser frame: its address bar and exactly the part of the page
 * that's on screen (scrolled as it is now). The frame marks its parts with data-capture.
 */
export async function captureFrame(frame: HTMLElement) {
  const viewport = frame.querySelector<HTMLElement>('[data-capture="viewport"]')
  const content = frame.querySelector<HTMLElement>('[data-capture="content"]')
  const chrome = frame.querySelector<HTMLElement>('[data-capture="chrome"]')
  if (!viewport || !content) throw new Error('Open one of the practice apps to capture it.')
  const { toCanvas } = await import('html-to-image')
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1)
  const filter = (node: Node) => !(node instanceof HTMLElement && node.dataset.captureIgnore !== undefined)
  const w = viewport.clientWidth
  const h = viewport.clientHeight
  // The copy html-to-image renders isn't scrolled, so shift it by the current scroll instead.
  // Sticky parts (like ShopLite's header with the cart count) only stick while scrolling, so
  // pin each one where it is on screen for the moment of the capture.
  const restore = pinStickyElements(content)
  let page: HTMLCanvasElement
  try {
    page = await toCanvas(content, {
      width: w,
      height: h,
      pixelRatio,
      filter,
      backgroundColor: '#ffffff',
      style: { transform: `translate(${-viewport.scrollLeft}px, ${-viewport.scrollTop}px)` },
    })
  } finally {
    restore()
  }
  const bar = chrome ? await toCanvas(chrome, { pixelRatio, filter, backgroundColor: '#f1f5f9' }) : null
  const barHeight = bar ? Math.round(bar.height * (page.width / bar.width)) : 0
  const out = document.createElement('canvas')
  out.width = page.width
  out.height = barHeight + page.height
  const ctx = out.getContext('2d')!
  if (bar) ctx.drawImage(bar, 0, 0, out.width, barHeight)
  ctx.drawImage(page, 0, barHeight)
  return canvasToWebp(out)
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** Send an image to the server. Resolves to the screenshot to put in a report. */
export async function uploadScreenshot(image: { blob: Blob; width: number; height: number }, f: FetchLike = (i, init) => fetch(i, init)): Promise<Screenshot> {
  let res: Response
  try {
    res = await f('/api/screenshots', { method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: image.blob })
  } catch {
    throw new Error("Can't reach the QA Academy server, so the screenshot wasn't saved. Start it with npm run dev.")
  }
  if (!res.ok) {
    let detail = `The server answered ${res.status}.`
    try {
      const body = (await res.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      // keep the status message
    }
    throw new Error(`The screenshot wasn't saved: ${detail}`)
  }
  const body = (await res.json()) as { id: string; bytes: number }
  return { id: body.id, caption: '', width: image.width, height: image.height, bytes: body.bytes, capturedAt: new Date().toISOString() }
}
