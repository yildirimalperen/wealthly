const PREFIX = 'wealthly_'

export const storage = {
  get: <T>(key: string, fallback: T): T => {
    try {
      const item = localStorage.getItem(PREFIX + key)
      return item ? (JSON.parse(item) as T) : fallback
    } catch {
      return fallback
    }
  },

  set: <T>(key: string, value: T): void => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch (e) {
      console.error('Storage error:', e)
    }
  },

  remove: (key: string): void => {
    localStorage.removeItem(PREFIX + key)
  },

  clear: (): void => {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k))
  },

  exportAll: (): string => {
    const data: Record<string, unknown> = {}
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => {
        const cleanKey = k.replace(PREFIX, '')
        try {
          data[cleanKey] = JSON.parse(localStorage.getItem(k) || '')
        } catch {
          data[cleanKey] = localStorage.getItem(k)
        }
      })
    return JSON.stringify(data, null, 2)
  },

  importAll: (jsonString: string): void => {
    const data = JSON.parse(jsonString) as Record<string, unknown>
    Object.entries(data).forEach(([key, value]) => {
      localStorage.setItem(PREFIX + key, JSON.stringify(value))
    })
  }
}
