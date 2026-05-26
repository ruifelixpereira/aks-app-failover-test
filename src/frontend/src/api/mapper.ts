export type UnknownRecord = Record<string, unknown>

const findValue = (record: UnknownRecord, keys: string[]) => {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key]
    }
  }

  return undefined
}

export const readString = (record: UnknownRecord, keys: string[], fallback = '') => {
  const value = findValue(record, keys)
  return typeof value === 'string' ? value : fallback
}

export const readNumber = (record: UnknownRecord, keys: string[], fallback = 0) => {
  const value = findValue(record, keys)
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : fallback
  }

  return fallback
}

export const readBoolean = (record: UnknownRecord, keys: string[], fallback = false) => {
  const value = findValue(record, keys)
  return typeof value === 'boolean' ? value : fallback
}

export const readArray = (record: UnknownRecord, keys: string[]) => {
  const value = findValue(record, keys)
  return Array.isArray(value) ? value : []
}
