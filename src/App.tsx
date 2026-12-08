import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownUp, Check, ChevronDown, ClefTreble, Copy, History, KeyRound, Languages, LoaderCircle, Moon, RefreshCw, Settings2, ShieldCheck, Sparkles, Sun, Trash2, Venus, X } from 'lucide-react'
import { DEFAULT_MODEL, languages, MAX_LENGTH, resolveModel, translate, type Language } from './gemini'
import { readStorage, writeStorage } from './storage'
import { applyTheme, type Theme } from './theme'
import { checkForUpdates } from './pwa-updates'

type Entry = { id: string; text: string; result: string; from: Language; to: Language }
type Config = { key: string; model: string; remember: boolean }
const KEY = 'fem-api-key'

function loadTranslationDraft(): Pick<Entry, 'text' | 'result' | 'from' | 'to'> {
  try {
    const saved = JSON.parse(readStorage('fem-translation-draft') || 'null')
    if (saved && typeof saved.text === 'string' && saved.text.length <= MAX_LENGTH && typeof saved.result === 'string' && Object.hasOwn(languages, saved.from) && Object.hasOwn(languages, saved.to)) return saved
  } catch { /* Start with an empty translation if the session draft is unavailable. */ }
  return { text: '', result: '', from: 'en', to: 'uk' }
}

function loadHistory(): Entry[] {
  try {
    const data: unknown = JSON.parse(readStorage('fem-history') || '[]')
    if (!Array.isArray(data)) return []
    return data.filter((e): e is Entry => !!e && typeof e.id === 'string' && typeof e.text === 'string' && typeof e.result === 'string' && Object.hasOwn(languages, e.from) && Object.hasOwn(languages, e.to)).slice(0, 10)
  } catch { return [] }
}

function LanguageSelect({ value, onChange, label, disabled }: { value: Language; onChange: (value: Language) => void; label: string; disabled: boolean }) {
  return <div className="language-select">
    <span aria-hidden="true">{languages[value].flag}</span>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value as Language)} disabled={disabled}>
      {Object.entries(languages).map(([code, lang]) => <option key={code} value={code}>{lang.name}</option>)}
    </select>
    <ChevronDown size={16} aria-hidden="true" />
  </div>
}

function SettingsDialog({ config, onSave, onClose }: { config: Config; onSave: (config: Config) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(config)
  const [checkingUpdates, setCheckingUpdates] = useState(false)
  const [updateMessage, setUpdateMessage] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  async function handleCheckForUpdates() {
    setCheckingUpdates(true)
    setUpdateMessage('')
    try {
      await checkForUpdates()
      setUpdateMessage('Перевірку завершено. Якщо доступна нова версія, вона відкриється автоматично.')
    } catch (error) {
      setUpdateMessage(error instanceof Error ? error.message : 'Не вдалося перевірити оновлення.')
    } finally { setCheckingUpdates(false) }
  }
  return <dialog ref={ref} onCancel={onClose} aria-labelledby="settings-title" className="settings-dialog">
    <form onSubmit={e => { e.preventDefault(); onSave({ ...draft, key: draft.key.trim(), model: resolveModel(draft.model) }) }}>
      <div className="dialog-heading"><div className="icon-tile"><KeyRound size={22} /></div><button type="button" className="icon-button" onClick={onClose} aria-label="Закрити налаштування"><X size={20} /></button></div>
      <h2 id="settings-title">Твій ключ до перекладів</h2>
      <p className="muted">Додай власний ключ Gemini, щоб почати. Він надсилається лише до Google разом із текстом перекладу.</p>
      <label className="field-label" htmlFor="api-key">Gemini API-ключ</label>
      <input id="api-key" type="password" autoComplete="off" placeholder="Встав API-ключ" value={draft.key} onChange={e => setDraft({ ...draft, key: e.target.value })} />
      <a className="text-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Отримати ключ у Google AI Studio</a>
      <label className="checkbox-row"><input type="checkbox" checked={draft.remember} onChange={e => setDraft({ ...draft, remember: e.target.checked })} /><span>Запам’ятати ключ на цьому пристрої</span></label>
      <p className="small muted">Без цієї опції ключ зберігається до закриття вкладки. На спільному пристрої не зберігай його надовго.</p>
      <label className="field-label" htmlFor="model">Модель Gemini</label>
      <input id="model" value={draft.model} placeholder={DEFAULT_MODEL} pattern="[a-zA-Z0-9._-]+" onChange={e => setDraft({ ...draft, model: e.target.value })} />
      <p className="small muted">Модель задається тут, а не під час створення ключа. Типово: {DEFAULT_MODEL}; вона має безкоштовний тариф із лімітами. Доступність і квота залежать від твого проєкту Google.</p>
      <p className="privacy-note"><ShieldCheck size={18} /> Текст обробляє Google. На безкоштовному тарифі дані можуть використовуватися для покращення продуктів.</p>
      <div className="update-settings">
        <button type="button" className="secondary-button update-button" disabled={checkingUpdates} onClick={() => void handleCheckForUpdates()}><RefreshCw size={16} className={checkingUpdates ? 'animate-spin' : undefined} />{checkingUpdates ? 'Перевіряємо…' : 'Перевірити на оновлення'}</button>
        <p className="small muted" role="status">{updateMessage}</p>
      </div>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => setDraft({ ...draft, key: '', remember: false })}>Видалити ключ</button><button className="primary-button" type="submit">Зберегти</button></div>
    </form>
  </dialog>
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  const [config, setConfig] = useState<Config>(() => ({ key: readStorage(KEY, true) || readStorage(KEY), remember: !!readStorage(KEY, true), model: resolveModel(readStorage('fem-model', true)) }))
  const [settings, setSettings] = useState(false)
  const [translationDraft] = useState(loadTranslationDraft)
  const [from, setFrom] = useState<Language>(translationDraft.from)
  const [to, setTo] = useState<Language>(translationDraft.to)
  const [text, setText] = useState(translationDraft.text)
  const [result, setResult] = useState(translationDraft.result)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [tab, setTab] = useState<'translate' | 'history'>('translate')
  const [history, setHistory] = useState<Entry[]>(loadHistory)
  const controller = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { writeStorage('fem-history', JSON.stringify(history)) }, [history])
  useEffect(() => { writeStorage('fem-model', config.model, true) }, [config.model])
  useLayoutEffect(() => {
    writeStorage('fem-translation-draft', JSON.stringify({ from, to, text, result }))
  }, [from, to, text, result])
  useLayoutEffect(() => {
    applyTheme(theme)
    writeStorage('fem-theme', theme, true)
    const syncTheme = () => {
      if (document.visibilityState === 'visible') applyTheme(theme)
    }
    window.addEventListener('pageshow', syncTheme)
    document.addEventListener('visibilitychange', syncTheme)
    return () => {
      window.removeEventListener('pageshow', syncTheme)
      document.removeEventListener('visibilitychange', syncTheme)
    }
  }, [theme])
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer) }, [toast])
  useEffect(() => () => controller.current?.abort(), [])

  function saveConfig(next: Config) {
    writeStorage(KEY, '', true)
    writeStorage(KEY, '')
    const saved = writeStorage(KEY, next.key, next.remember)
    setConfig(next); setSettings(false)
    setToast(saved ? 'Налаштування збережено' : 'Ключ доступний лише до перезавантаження: сховище браузера вимкнене.')
  }

  function changeLanguages(nextFrom: Language, nextTo: Language) {
    setFrom(nextFrom); setTo(nextTo); setResult(''); setError('')
  }

  async function runTranslation() {
    if (busy || !text.trim()) return
    if (!config.key) { setSettings(true); return }
    const abort = new AbortController()
    controller.current = abort
    setBusy(true); setError(''); setResult('')
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; abort.abort() }, 60000)
    try {
      const translated = await translate({ ...config, text, from, to, signal: abort.signal })
      if (abort.signal.aborted) return
      setResult(translated)
      setHistory(previous => [{ id: crypto.randomUUID(), text, result: translated, from, to }, ...previous].slice(0, 10))
    } catch (failure) {
      if (timedOut) setError('Gemini не відповів за хвилину. Спробуй ще раз.')
      else if (!abort.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не вдалося перекласти текст.')
    } finally { clearTimeout(timer); setBusy(false); controller.current = null }
  }

  async function copyResult() {
    try { await navigator.clipboard.writeText(result); setToast('Переклад скопійовано') }
    catch { setToast('Не вдалося скопіювати. Виділи текст і скопіюй вручну.') }
  }

  return <div className="app-shell">
    <header className="site-header">
      <a className="brand" href="./" aria-label="fem — головна"><span className="brand-icon">f</span><span>fem<span className="brand-dot">.</span></span></a>
      <div className="header-right"><button className="theme-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={theme === 'light' ? 'Увімкнути темну тему' : 'Увімкнути світлу тему'} title={theme === 'light' ? 'Темна тема' : 'Світла тема'} aria-pressed={theme === 'dark'}>{theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}</button><button className="settings-button" onClick={() => setSettings(true)} aria-label="Відкрити налаштування"><Settings2 size={18} /><span>Налаштування</span></button></div>
    </header>

    <main className="main-content">
      <section className="intro">
        <div className="eyebrow"><span className="mini-spark"><ClefTreble size={17} aria-hidden="true" /></span> ПЕРЕКЛАД, У ЯКОМУ Є ТИ</div>
        <h1>Різні мови.<br className="mobile-break" /> <span>Твій жіночий голос.</span></h1>
      </section>

      <div className="workspace-toolbar"><nav className="view-tabs" aria-label="Розділи"><button className={tab === 'translate' ? 'active' : ''} onClick={() => setTab('translate')}><Languages size={17} />Перекладач</button><button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}><History size={17} />Історія{history.length > 0 && <span className="count-badge">{history.length}</span>}</button></nav><span className="toolbar-note"><ShieldCheck size={15} />Жіночий рід за замовчуванням</span></div>

      {tab === 'translate' ? <>
        <section className="translator-card" aria-label="Перекладач">
          <div className="language-bar"><LanguageSelect value={from} label="Мова оригіналу" disabled={busy} onChange={value => changeLanguages(value, value === to ? from : to)} /><button className="swap-button" disabled={busy} aria-label="Поміняти мови місцями" onClick={() => { changeLanguages(to, from); if (result) setText(result) }}><ArrowDownUp size={18} /></button><LanguageSelect value={to} label="Мова перекладу" disabled={busy} onChange={value => changeLanguages(value === from ? to : from, value)} /></div>
          <div className="translation-panels">
            <div className="source-panel"><div className="panel-heading"><label htmlFor="source-text">Твій текст</label>{text && <button className="icon-button" disabled={busy} aria-label="Очистити текст" onClick={() => { setText(''); setResult(''); setError(''); inputRef.current?.focus() }}><X size={17} /></button>}</div><textarea ref={inputRef} id="source-text" value={text} maxLength={MAX_LENGTH} disabled={busy} placeholder="Напиши або встав текст сюди…" onChange={e => { setText(e.target.value); setResult(''); setError('') }} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void runTranslation() } }} /><div className="panel-bottom"><span>{text.length.toLocaleString('uk-UA')} / 5 000</span><span className="keyboard-hint">Ctrl + Enter</span></div></div>
            <div className="result-panel" aria-busy={busy}><div className="panel-heading"><span>Переклад</span><span className="feminine-label"><Venus size={14} aria-hidden="true" />У жіночому роді</span></div><div className="result-text" aria-live="polite">{busy ? <div className="result-placeholder"><LoaderCircle className="animate-spin" size={28} /><p>Шукаємо влучні слова…</p></div> : result ? <p>{result}</p> : <div className="result-placeholder" aria-hidden="true"><div className="translation-symbol"><Languages size={30} /><span>✦</span></div></div>}</div><div className="panel-bottom"><span>{result ? languages[to].native : ''}</span><button className="copy-button" disabled={!result || busy} onClick={() => void copyResult()} aria-label="Скопіювати переклад"><Copy size={16} /><span>Копіювати</span></button></div></div>
          </div>
          <div className="translation-actions"><span className="model-note">Працює з Gemini</span>{busy ? <button className="secondary-button" onClick={() => controller.current?.abort()}>Скасувати</button> : <button className="primary-button translate-button" disabled={!text.trim()} onClick={() => void runTranslation()}><Sparkles size={18} />Перекласти</button>}</div>
        </section>
        {error && <div role="alert" className="error-message">{error}<button onClick={() => setSettings(true)}>Налаштування</button></div>}
        {!config.key && <div className="key-banner"><div className="key-banner-icon"><KeyRound size={19} /></div><div><strong>Почни зі свого Gemini API-ключа</strong><p>Один маленький крок — і можна перекладати.</p></div><button onClick={() => setSettings(true)}>Додати ключ</button></div>}
        <div className="examples"><span>Спробуй, наприклад</span>{['I am happy to be here.', 'I worked on this all day.', 'Ik ben klaar voor een nieuw begin.'].map((example, i) => <button key={example} disabled={busy} onClick={() => { setFrom(i === 2 ? 'nl' : 'en'); setTo('uk'); setText(example); setResult(''); setError(''); inputRef.current?.focus() }}>{example}</button>)}</div>
      </> : <section className="history-card"><div className="history-heading"><div><h2>Твої останні переклади</h2><p className="muted small">До 10 перекладів, лише в цій вкладці.</p></div>{history.length > 0 && <button className="icon-button" onClick={() => setHistory([])} aria-label="Очистити історію"><Trash2 size={19} /></button>}</div>{history.length ? history.map(entry => <button className="history-entry" key={entry.id} disabled={busy} onClick={() => { setFrom(entry.from); setTo(entry.to); setText(entry.text); setResult(entry.result); setError(''); setTab('translate') }}><span className="history-languages">{languages[entry.from].name} · {languages[entry.to].name}</span><span>{entry.text}</span><strong>{entry.result}</strong></button>) : <div className="empty-history"><History size={32} /><h3>Тут почнеться твоя історія</h3><p>Перший переклад з’явиться тут автоматично.</p><button className="secondary-button" onClick={() => setTab('translate')}>До перекладача</button></div>}</section>}

      <section className="voice-note"><div className="voice-mark"><Venus size={25} aria-hidden="true" /></div><div><h2>Тебе правильно зрозуміють.</h2><p>«Я зробила», «я готова», «я впевнена» — у перекладах від твого імені обираємо жіночий рід. Якщо контекст не вказує рід, також надаємо перевагу жіночому.</p></div></section>
    </main>
    <footer className="site-footer"><span>fem.</span><span>Українська <span>·</span> English <span>·</span> Nederlands <span>·</span> Polski</span></footer>
    {settings && <SettingsDialog config={config} onSave={saveConfig} onClose={() => setSettings(false)} />}
    {toast && <div className="toast" role="status"><Check size={18} />{toast}</div>}
  </div>
}
