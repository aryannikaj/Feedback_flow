import { useGet } from '../hooks/live'
import { ApiError } from '../services/api'
import type { HealthResponse } from '../types/feedback'
import type { State } from '../types/status'
import Status from './Status'
export default function Health() {
  const api = useGet<HealthResponse>('health', {}, true, 30000)
  const db = useGet<HealthResponse>('health/database', {}, true, 30000)
  const ml = useGet<HealthResponse>('health/ml', {}, true, 30000)
  const all = [api, db, ml]
  const busy = all.some((q) => q.isFetching)
  const online = api.isSuccess && api.data.status === 'healthy'
  const state = (query: typeof db, valid: boolean): State =>
    api.isPending
      ? 'Checking'
      : !online
        ? 'Unknown'
        : query.isPending
          ? 'Checking'
          : query.error instanceof ApiError && query.error.status === 503
            ? 'Unavailable'
            : query.isSuccess && query.data.status === 'healthy' && valid
              ? 'Operational'
              : 'Unknown'
  const database = state(db, db.data?.database === 'connected')
  const category = state(ml, ml.data?.category_model === 'loaded')
  const urgency = state(ml, ml.data?.urgency_model === 'loaded')
  const last = Math.max(...all.flatMap((q) => [q.dataUpdatedAt, q.errorUpdatedAt]))
  return (
    <Status
      busy={busy}
      last={last ? new Date(last) : undefined}
      refresh={() => all.forEach((q) => q.refetch())}
      report={{
        api: all.some((q) => q.isPending) ? 'Checking' : online ? 'Operational' : 'Unavailable',
        database,
        category,
        urgency,
        version: online ? api.data?.version : undefined,
        modelVersion: category === 'Operational' ? ml.data?.model_version : undefined,
        error: !online
          ? 'Cannot confirm API health. Check that FastAPI is running.'
          : database !== 'Operational'
            ? 'SQLite connectivity could not be confirmed.'
            : category !== 'Operational' || urgency !== 'Operational'
              ? 'Classification unavailable. Feedback can still be saved.'
              : undefined,
      }}
    />
  )
}
