import { describe, expect, it, vi } from 'vitest'
import type { Screenshot } from '../../types'
import { screenshotUrl, uploadScreenshot, withScreenshots } from './screenshots'

const image = { blob: new Blob(['RIFFxxxxWEBP'], { type: 'image/webp' }), width: 800, height: 600 }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('uploadScreenshot', () => {
  it('posts the WebP bytes and returns a screenshot for the report', async () => {
    const f = vi.fn(async () => json(201, { id: 'abc', url: '/api/screenshots/abc', mime: 'image/webp', bytes: 12, uploadedAt: 'now' }))
    const shot = await uploadScreenshot(image, f)
    expect(f).toHaveBeenCalledWith('/api/screenshots', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: image.blob }))
    expect(shot).toMatchObject({ id: 'abc', caption: '', width: 800, height: 600, bytes: 12 })
    expect(typeof shot.capturedAt).toBe('string')
  })

  it("passes on the server's reason when it refuses", async () => {
    const f = vi.fn(async () => json(413, { detail: 'The image is 3,000,000 bytes. The limit is 2,097,152 bytes (2 MB).' }))
    await expect(uploadScreenshot(image, f)).rejects.toThrow("The screenshot wasn't saved: The image is 3,000,000 bytes")
  })

  it('says the server is down when it can not be reached', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(uploadScreenshot(image, f)).rejects.toThrow("Can't reach the QA Academy server")
  })

  it('falls back to the status when the error has no JSON', async () => {
    const f = vi.fn(async () => new Response('oops', { status: 500 }))
    await expect(uploadScreenshot(image, f)).rejects.toThrow('The server answered 500.')
  })
})

describe('helpers', () => {
  it('leaves the key out when there are no screenshots', () => {
    const r = { id: 'r1', screenshots: [{ id: 'a', caption: '' }] }
    expect(withScreenshots(r, [])).toEqual({ id: 'r1' })
    expect('screenshots' in withScreenshots(r, [])).toBe(false)
    const plain: { id: string; screenshots?: Screenshot[] } = { id: 'r1' }
    expect(withScreenshots(plain, [{ id: 'b', caption: 'After' }])).toEqual({ id: 'r1', screenshots: [{ id: 'b', caption: 'After' }] })
  })
  it('builds the image address', () => {
    expect(screenshotUrl('abc')).toBe('/api/screenshots/abc')
  })
})
