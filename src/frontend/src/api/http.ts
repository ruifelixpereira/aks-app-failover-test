import axios, { AxiosHeaders } from 'axios'
import type { PaginatedResponse, Pagination } from '@/types/banking'

export const AUTH_TOKEN_STORAGE_KEY = 'banking.jwt'

const fallbackApiBaseUrl = '/api'

export const resolveApiBaseUrl = () => {
  const envBaseUrl = import.meta.env.VITE_API_BASE_URL
  const injectedBaseUrl = typeof __API_BASE_URL__ !== 'undefined' ? __API_BASE_URL__ : undefined
  return envBaseUrl || injectedBaseUrl || fallbackApiBaseUrl
}

const requestId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const getStoredToken = () => {
  if (typeof window === 'undefined') {
    return ''
  }

  return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? ''
}

export const setStoredToken = (token: string) => {
  if (typeof window === 'undefined') {
    return
  }

  if (token.trim()) {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim())
    return
  }

  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
}

export const buildPagination = (
  page: number,
  pageSize: number,
  totalItems: number,
  totalPages?: number,
): Pagination => ({
  page,
  pageSize,
  totalItems,
  totalPages: totalPages ?? Math.max(1, Math.ceil(totalItems / pageSize)),
})

export const normalizePaginatedResponse = <T>(
  payload: unknown,
  page = 1,
  pageSize = 10,
): PaginatedResponse<T> => {
  if (Array.isArray(payload)) {
    return {
      items: payload as T[],
      pagination: buildPagination(page, pageSize, payload.length, 1),
    }
  }

  if (payload && typeof payload === 'object') {
    const envelope = payload as {
      items?: T[]
      data?: T[]
      results?: T[]
      page?: number
      pageSize?: number
      totalItems?: number
      totalPages?: number
    }

    const items = envelope.items ?? envelope.data ?? envelope.results ?? []
    const currentPage = envelope.page ?? page
    const currentPageSize = envelope.pageSize ?? pageSize
    const totalItems = envelope.totalItems ?? items.length

    return {
      items,
      pagination: buildPagination(currentPage, currentPageSize, totalItems, envelope.totalPages),
    }
  }

  return {
    items: [],
    pagination: buildPagination(page, pageSize, 0, 1),
  }
}

export const createIdempotencyHeaders = () => ({
  'Idempotency-Key': requestId(),
})

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  const headers = new AxiosHeaders(config.headers)

  headers.set('X-Correlation-Id', requestId())

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  config.headers = headers
  return config
})
