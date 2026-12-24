import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { ApiError } from '../services/api'
export function Remote<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  return (
    <>
      {query.error && (
        <div className="p-4 red" role="alert">
          {query.error instanceof ApiError ? query.error.message : 'Could not load this view.'}{' '}
          <button className="link" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      )}
      {query.isPending ? (
        <div role="status" className="skeleton">
          <span className="sr-only">Loading…</span>
        </div>
      ) : (
        query.data !== undefined && (
          <>
            {query.isFetching && (
              <small role="status" className="muted">
                Refreshing…
              </small>
            )}
            {children(query.data)}
          </>
        )
      )}
    </>
  )
}
