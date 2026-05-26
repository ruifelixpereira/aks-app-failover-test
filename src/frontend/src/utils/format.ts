export const formatCurrency = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)

export const formatDateTime = (value?: string) => {
  if (!value) {
    return '—'
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export const toApiDate = (value: string, endOfDay = false) => {
  if (!value) {
    return undefined
  }

  const suffix = endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'
  return new Date(`${value}${suffix}`).toISOString()
}

export const titleCase = (value: string) =>
  value
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
