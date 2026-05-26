export function loadModule<T>(candidates: string[], fallback: T): T {
  for (const candidate of candidates) {
    try {
      return require(candidate) as T
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!message.includes('Cannot find module')) {
        throw error
      }
    }
  }

  return fallback
}
