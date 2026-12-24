const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '')
export const docs = base + '/docs'
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message)
  }
}
interface Options {
  method?: 'GET' | 'POST' | 'PATCH'
  body?: unknown
  params?: object
  signal?: AbortSignal
}
export async function request<T>(
  path: string,
  { method = 'GET', body, params, signal }: Options = {},
): Promise<T> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {}))
    if (v !== undefined && v !== '') q.set(k, String(v))
  const timeout = AbortSignal.timeout(path.startsWith('health') ? 6000 : 15000)
  try {
    const res = await fetch(base + '/api/v1/' + path + (q.size ? '?' + q : ''), {
      method,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const messages: Record<number, string> = {
        404: 'Feedback not found.',
        409: 'Classification already in progress. Try again shortly.',
        422:
          path === 'feedback' && method === 'GET'
            ? 'Check the filters and search length.'
            : 'Check the required fields and message length.',
        500: 'The server could not complete this request. Please try again.',
        503:
          data?.code === 'DATABASE_UNAVAILABLE'
            ? 'The database is unavailable. Please try again later.'
            : path.includes('classify') || path === 'predict'
              ? 'Classification is unavailable. Check System Status.'
              : 'The service is temporarily unavailable.',
      }
      throw new ApiError(messages[res.status] ?? 'Unable to complete this request.', res.status)
    }
    const field =
      path === 'feedback' && method === 'GET'
        ? 'items'
        : path.includes('classify-pending')
          ? 'processed'
          : path.startsWith('feedback')
            ? 'id'
            : path === 'predict'
              ? 'category'
              : path.startsWith('health')
                ? 'status'
                : path === 'models/info'
                  ? 'available'
                  : path.endsWith('summary')
                    ? 'total_feedback'
                    : path.endsWith('distribution')
                      ? 'category'
                      : 'items'
    if (
      !data ||
      typeof data !== 'object' ||
      !(field in data) ||
      (field === 'items' && !Array.isArray(data.items))
    )
      throw new ApiError('The API returned an invalid response. Please refresh.')
    return data
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (signal?.aborted) throw error
    throw new ApiError(
      timeout.aborted
        ? 'The request timed out. Check your connection.'
        : 'Cannot reach FeedbackFlow. Check that the API is running.',
    )
  }
}
