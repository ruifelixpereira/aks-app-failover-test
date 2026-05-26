export interface TrackedStatement {
  statementId: string
  accountId: string
  requestedAt: string
}

const STORAGE_KEY = 'banking.statements'

export const loadTrackedStatements = (): TrackedStatement[] => {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    if (!value) {
      return []
    }

    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const saveTrackedStatements = (statements: TrackedStatement[]) => {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(statements))
}
