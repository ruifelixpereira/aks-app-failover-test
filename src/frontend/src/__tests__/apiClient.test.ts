import { describe, expect, it } from 'vitest'
import { normalizePaginatedResponse, resolveApiBaseUrl } from '@/api/http'

describe('api client utilities', () => {
  it('normalizes array responses', () => {
    const result = normalizePaginatedResponse([{ id: 'acc-1' }], 2, 25)
    expect(result.items).toHaveLength(1)
    expect(result.pagination.page).toBe(2)
    expect(result.pagination.pageSize).toBe(25)
  })

  it('uses a default api base url', () => {
    expect(resolveApiBaseUrl()).toBeTruthy()
  })
})
