export function readStorage(key: string, persistent = false): string {
  try { return (persistent ? localStorage : sessionStorage).getItem(key) || '' } catch { return '' }
}
export function writeStorage(key: string, value: string, persistent = false): boolean {
  try {
    const storage = persistent ? localStorage : sessionStorage
    if (value) storage.setItem(key, value)
    else storage.removeItem(key)
    return true
  } catch { return false }
}
