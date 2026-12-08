let registration: ServiceWorkerRegistration | undefined
let checking: Promise<void> | undefined

export function checkForUpdates(): Promise<void> {
  if (checking) return checking
  checking = (async () => {
    if (!('serviceWorker' in navigator)) throw new Error('Цей браузер не підтримує оновлення PWA.')
    if (!navigator.onLine) throw new Error('Для перевірки оновлень потрібен інтернет.')
    if (import.meta.env.DEV) throw new Error('Оновлення PWA доступні в опублікованій версії або через npm run preview.')

    // Keep the lookup within this app's GitHub Pages repository path.
    const scope = new URL(import.meta.env.BASE_URL, document.baseURI).href
    const current = registration ?? await navigator.serviceWorker.getRegistration(scope)
    if (!current || current.scope !== scope) throw new Error('Оновлення ще не готові. Перезавантаж додаток і спробуй знову.')
    if (!current.installing) {
      try { await current.update() }
      catch { throw new Error('Не вдалося перевірити оновлення. Перевір з’єднання і спробуй ще раз.') }
    }
  })().finally(() => { checking = undefined })
  return checking
}

export function startUpdateChecks(current: ServiceWorkerRegistration): () => void {
  registration = current
  const checkWhenVisible = () => {
    if (navigator.onLine && document.visibilityState === 'visible') {
      void checkForUpdates().catch(() => { /* Retry on the next timer or foreground event. */ })
    }
  }
  checkWhenVisible()
  const timer = window.setInterval(checkWhenVisible, 60_000)
  document.addEventListener('visibilitychange', checkWhenVisible)
  window.addEventListener('pageshow', checkWhenVisible)
  window.addEventListener('online', checkWhenVisible)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', checkWhenVisible)
    window.removeEventListener('pageshow', checkWhenVisible)
    window.removeEventListener('online', checkWhenVisible)
    if (registration === current) registration = undefined
  }
}
