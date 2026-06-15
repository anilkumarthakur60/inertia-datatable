/**
 * Minimal key-value storage for UI preferences (column visibility). It mirrors the Web Storage
 * API, so `localStorage` satisfies it, but the helpers below are safe where Web Storage is not.
 */
export interface PreferenceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** In-memory storage: nothing survives a reload. Useful for tests and as a fallback. */
export function memoryStorage(): PreferenceStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

/**
 * `localStorage` or `sessionStorage`, resolved lazily on each call so importing or rendering on the
 * server never touches `window`. Blocked or full storage (private mode, quotas) degrades to a no-op.
 */
export function browserStorage(kind: 'local' | 'session' = 'local'): PreferenceStorage {
  const resolve = (): Storage | null => {
    try {
      if (typeof window === 'undefined') return null
      return kind === 'local' ? window.localStorage : window.sessionStorage
    } catch {
      return null
    }
  }

  return {
    getItem(key) {
      try {
        return resolve()?.getItem(key) ?? null
      } catch {
        return null
      }
    },
    setItem(key, value) {
      try {
        resolve()?.setItem(key, value)
      } catch {
        /* storage unavailable or full: preferences are best-effort */
      }
    },
    removeItem(key) {
      try {
        resolve()?.removeItem(key)
      } catch {
        /* ignore */
      }
    },
  }
}
