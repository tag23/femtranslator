import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkForUpdates, startUpdateChecks } from './pwa-updates'

let stop: (() => void) | undefined
let documentMock: EventTarget & { baseURI: string; visibilityState: string }
let windowMock: EventTarget & { setInterval: typeof setInterval; clearInterval: typeof clearInterval }
let update: ReturnType<typeof vi.fn>
let current: ServiceWorkerRegistration
let getRegistration: ReturnType<typeof vi.fn>
let navigatorMock: { onLine: boolean; serviceWorker: { getRegistration: ReturnType<typeof vi.fn> } }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('DEV', false)
  vi.stubEnv('BASE_URL', './')
  documentMock = Object.assign(new EventTarget(), { baseURI: 'https://example.test/fem/', visibilityState: 'visible' })
  windowMock = Object.assign(new EventTarget(), { setInterval, clearInterval })
  update = vi.fn().mockResolvedValue(undefined)
  current = { scope: 'https://example.test/fem/', installing: null, update } as unknown as ServiceWorkerRegistration
  getRegistration = vi.fn().mockResolvedValue(current)
  vi.stubGlobal('document', documentMock)
  vi.stubGlobal('window', windowMock)
  navigatorMock = { onLine: true, serviceWorker: { getRegistration } }
  vi.stubGlobal('navigator', navigatorMock)
})

afterEach(() => {
  stop?.(); stop = undefined
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('PWA updates', () => {
  it('checks at startup, every minute and on foreground/network events', async () => {
    stop = startUpdateChecks(current)
    await checkForUpdates()
    expect(update).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(update).toHaveBeenCalledTimes(2)
    for (const [target, event] of [[documentMock, 'visibilitychange'], [windowMock, 'pageshow'], [windowMock, 'online']] as const) {
      target.dispatchEvent(new Event(event))
      await checkForUpdates()
    }
    expect(update).toHaveBeenCalledTimes(5)
  })

  it('pauses automatic checks offline or in the background, then cleans up timers/listeners', async () => {
    stop = startUpdateChecks(current)
    await checkForUpdates()
    documentMock.visibilityState = 'hidden'
    await vi.advanceTimersByTimeAsync(60_000)
    documentMock.visibilityState = 'visible'
    navigatorMock.onLine = false
    await vi.advanceTimersByTimeAsync(60_000)
    expect(update).toHaveBeenCalledTimes(1)
    navigatorMock.onLine = true
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    windowMock.dispatchEvent(new Event('online'))
    documentMock.dispatchEvent(new Event('visibilitychange'))
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('finds only this app registration under a GitHub Pages subpath', async () => {
    await checkForUpdates()
    expect(getRegistration).toHaveBeenCalledWith('https://example.test/fem/')
    getRegistration.mockResolvedValue({ ...current, scope: 'https://example.test/' })
    await expect(checkForUpdates()).rejects.toThrow('Оновлення ще не готові')
  })

  it('coalesces overlapping checks and allows retries after a failed request', async () => {
    update.mockRejectedValueOnce(new Error('Network failed'))
    const first = checkForUpdates()
    expect(checkForUpdates()).toBe(first)
    await expect(first).rejects.toThrow('Не вдалося перевірити')
    await expect(checkForUpdates()).resolves.toBeUndefined()
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('does not interrupt a worker that is already installing', async () => {
    getRegistration.mockResolvedValue({ ...current, installing: {} })
    await checkForUpdates()
    expect(update).not.toHaveBeenCalled()
  })

  it('reports offline and dev mode clearly without an update request', async () => {
    navigatorMock.onLine = false
    await expect(checkForUpdates()).rejects.toThrow('потрібен інтернет')
    navigatorMock.onLine = true
    vi.stubEnv('DEV', true)
    await expect(checkForUpdates()).rejects.toThrow('опублікованій версії')
    expect(update).not.toHaveBeenCalled()
  })
})
