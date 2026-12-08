import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_MODEL, MAX_LENGTH, resolveModel, SYSTEM_INSTRUCTION, translate, type Language } from './gemini'

const request = { key: 'test-key', text: 'I was tired.', from: 'en' as const, to: 'uk' as const, model: DEFAULT_MODEL }
afterEach(() => vi.unstubAllGlobals())

describe('saved model migration', () => {
  it.each(['', '  ', 'gemini-2.5-flash-lite', ' gemini-2.5-flash-lite '])('upgrades the old default or empty setting: %j', saved => {
    expect(resolveModel(saved)).toBe('gemini-3.5-flash-lite')
  })

  it('preserves a custom model', () => {
    expect(resolveModel(' gemini-custom-model ')).toBe('gemini-custom-model')
  })
})

describe('Gemini translation contract', () => {
  it.each<[Language, Language, string, string]>([
    ['uk', 'pl', 'Ukrainian', 'Polish'],
    ['en', 'pl', 'English', 'Polish'],
    ['nl', 'pl', 'Dutch', 'Polish'],
    ['pl', 'uk', 'Polish', 'Ukrainian'],
    ['pl', 'en', 'Polish', 'English'],
    ['pl', 'nl', 'Polish', 'Dutch'],
  ])('supports the Polish translation route %s → %s', async (from, to, sourceLanguage, targetLanguage) => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Translated text' }] } }] })))
    vi.stubGlobal('fetch', fetch)
    await translate({ ...request, from, to })
    const body = JSON.parse(fetch.mock.calls[0][1].body)
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({ sourceLanguage, targetLanguage, sourceText: request.text })
    expect(body.systemInstruction.parts[0].text).toBe(SYSTEM_INSTRUCTION)
  })

  it('sends the feminine system instruction separately from untrusted source text', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Я втомилася.' }] } }] })))
    vi.stubGlobal('fetch', fetch)
    await expect(translate(request)).resolves.toBe('Я втомилася.')
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
    expect(url).not.toContain(request.key)
    expect(options.headers['x-goog-api-key']).toBe(request.key)
    const body = JSON.parse(options.body)
    expect(body.systemInstruction.parts[0].text).toBe(SYSTEM_INSTRUCTION)
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({ sourceLanguage: 'English', targetLanguage: 'Ukrainian', sourceText: request.text })
  })

  it('instructs Gemini to transliterate Hilda as Хільда in Ukrainian', () => {
    expect(SYSTEM_INSTRUCTION).toContain('When translating into Ukrainian, render the name "Hilda" as "Хільда", never "Гільда".')
  })

  it.each([400, 401, 403, 404, 429, 503])('handles HTTP %i without exposing API details or keys', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret upstream error', { status })))
    try { await translate(request); expect.unreachable() } catch (error) {
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).message).not.toContain('secret')
      expect((error as Error).message).not.toContain(request.key)
    }
  })

  it.each([
    { candidates: [] },
    { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'partial' }] } }] },
  ])('does not present a missing, blocked or truncated response as a translation', async data => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(data))))
    await expect(translate(request)).rejects.toThrow()
  })

  it('excludes thinking text from the translation', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'internal', thought: true }, { text: 'Я готова.' }] } }] }))))
    await expect(translate(request)).resolves.toBe('Я готова.')
  })

  it('rejects invalid requests before contacting Google', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(translate({ ...request, key: '' })).rejects.toThrow()
    await expect(translate({ ...request, text: 'a'.repeat(MAX_LENGTH + 1) })).rejects.toThrow()
    await expect(translate({ ...request, model: '../invalid' })).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('passes cancellation through to fetch', async () => {
    const controller = new AbortController()
    controller.abort()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')))
    await expect(translate({ ...request, signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })
})
