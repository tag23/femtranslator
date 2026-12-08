export type Theme = 'light' | 'dark'

/** Browser/OS chrome uses these hints; the OS retains control of native bars. */
export function applyTheme(theme: Theme): void {
  const background = theme === 'dark' ? '#17151f' : '#f6f7fb'
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  root.style.backgroundColor = background
  root.style.setProperty('--app-background', background)

  const meta = {
    'theme-color': background,
    'color-scheme': theme,
    'apple-mobile-web-app-status-bar-style': theme === 'dark' ? 'black' : 'default',
  }
  for (const [name, content] of Object.entries(meta)) {
    document.querySelector(`meta[name="${name}"]`)?.setAttribute('content', content)
  }
}
