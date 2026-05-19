class RedisMock {
  private store = new Map<string, unknown>()

  async get<T>(key: string): Promise<T | null> {
    const val = this.store.get(key)
    return val !== undefined ? (val as T) : null
  }

  async set(key: string, value: unknown, _options?: { ex?: number; pxat?: number }): Promise<string> {
    this.store.set(key, value)
    if (_options) {
      // Satisfy unused vars rule
    }
    return "OK"
  }

  async del(key: string): Promise<number> {
    const deleted = this.store.delete(key)
    return deleted ? 1 : 0
  }

  // Testing helpers
  clear() {
    this.store.clear()
  }

  getStore() {
    return this.store
  }
}

export const redis = new RedisMock()
