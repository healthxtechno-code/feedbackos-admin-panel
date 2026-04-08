import { useState, useEffect, useCallback } from 'react'

// Generic data fetching hook
export function useFetch(fetchFn, deps = [], options = {}) {
  const [data, setData] = useState(options.initialData ?? null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const execute = useCallback(async (...args) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchFn(...args)
      setData(res.data)
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    execute()
  }, [execute])

  return { data, loading, error, refetch: execute }
}

// Debounce hook
export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

// Pagination hook
export function usePagination(totalItems, pageSize = 20) {
  const [page, setPage] = useState(1)
  const totalPages = Math.ceil(totalItems / pageSize)
  const goTo = (p) => setPage(Math.max(1, Math.min(p, totalPages)))
  return { page, totalPages, goTo, setPage }
}
