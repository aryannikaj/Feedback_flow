import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '../services/api'
import type {
  Feedback,
  FeedbackCreate,
  FeedbackStatusUpdate,
  FeedbackFilters,
  PaginatedFeedbackResponse,
  Dates,
  AnalyticsSummary,
  ClassificationBatchResult,
  PredictionRequest,
  PredictionResponse,
} from '../types/feedback'
export function useSearch(value: string) {
  const [term, set] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => set(value.trim().replace(/^FB-0*(\d+)$/i, '$1')), 300)
    return () => clearTimeout(timer)
  }, [value])
  return term
}
export function useGet<T>(path: string, params: object = {}, enabled = true, interval?: number) {
  return useQuery({
    queryKey: [path.split('/')[0], path, params],
    queryFn: ({ signal }) => request<T>(path, { params, signal }),
    enabled,
    refetchInterval: interval,
  })
}
export const useSummary = (dates: Dates = {}) =>
  useGet<AnalyticsSummary>('analytics/summary', dates)
export const useList = (filters: FeedbackFilters, enabled = true) =>
  useGet<PaginatedFeedbackResponse>('feedback', filters, enabled)
function useWrite<T, R>(path: string, method: 'POST' | 'PATCH' = 'POST') {
  const client = useQueryClient()
  function refresh() {
    if (path === 'predict') return
    return Promise.all(
      ['feedback', 'analytics'].map((key) => client.invalidateQueries({ queryKey: [key] })),
    )
  }
  return useMutation({
    mutationFn: (body: T) => request<R>(path, { method, body }),
    onSuccess: refresh,
    onError: () => {
      if (path.endsWith('reclassify')) void refresh()
    },
    retry: false,
  })
}
export const useCreate = () => useWrite<FeedbackCreate, Feedback>('feedback')
export const useReview = (id: number) =>
  useWrite<FeedbackStatusUpdate, Feedback>('feedback/' + id + '/status', 'PATCH')
export const useRetry = (id: number) => useWrite<void, Feedback>('feedback/' + id + '/reclassify')
export const useBatch = () =>
  useWrite<{ limit: number; include_failed: boolean }, ClassificationBatchResult>(
    'feedback/classify-pending',
  )
export const usePrediction = () => useWrite<PredictionRequest, PredictionResponse>('predict')
