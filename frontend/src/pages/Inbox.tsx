import { useState } from 'react'
import { Link } from 'react-router-dom'
import { categories, statuses, sorts, sources, states } from '../types/feedback'
import { usePreferences } from '../hooks/preferences'
import { dates } from '../utils/metrics'
import { useList, useSearch, useSummary, useBatch } from '../hooks/live'
import { Select, SearchInput, Range, Pagination, PageHeader } from '../components/Controls'
import { FeedbackTable } from '../components/Table'
import { Remote } from '../components/Remote'
import { Card } from '../components/ui/card'
import { SubmitLink } from './Submit'

function BatchTools({ pending, failed }: { pending: number; failed: number }) {
  const batch = useBatch()
  const [limit, set] = useState('20')
  const [include, toggle] = useState(true)
  return (
    <Card className="p-4 mb-5">
      <div className="flex flex-wrap items-center gap-3">
        <strong className="mr-auto">
          {pending} pending · {failed} failed
        </strong>
        <label>
          Batch size{' '}
          <select
            aria-label="Batch size"
            disabled={batch.isPending}
            value={limit}
            onChange={(e) => set(e.target.value)}
          >
            {[1, 5, 10, 20, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            disabled={batch.isPending}
            checked={include}
            onChange={(e) => toggle(e.target.checked)}
          />{' '}
          Include failed
        </label>
        <button
          className="btn"
          disabled={batch.isPending || !(pending || (include && failed))}
          onClick={() => batch.mutate({ limit: Number(limit), include_failed: include })}
        >
          {batch.isPending ? 'Processing…' : 'Classify pending'}
        </button>
      </div>
      <small className="muted">
        Processes the oldest eligible records across the entire inbox.
      </small>
      {batch.data && (
        <p role="status">
          {batch.data.processed} processed · {batch.data.classified} classified ·{' '}
          {batch.data.failed} failed · {batch.data.skipped} skipped
        </p>
      )}
      {batch.error && (
        <p className="red" role="alert">
          {batch.error.message}
        </p>
      )}
    </Card>
  )
}
export default function Inbox({ queue = false }: { queue?: boolean }) {
  const { prefs } = usePreferences()
  const initial = {
    q: '',
    category: 'All categories',
    urgency: 'All priorities',
    status: 'All statuses',
    classification: 'All classifications',
    source: 'All sources',
    range: 'All time',
    sort: queue && prefs.sort === sorts[2] ? sorts[0] : (prefs.sort as string),
  }
  const [f, set] = useState(initial),
    [page, go] = useState(1)
  const change = (key: keyof typeof initial) => (v: string) => {
    set({ ...f, [key]: v })
    go(1)
  }
  const summary = useSummary()
  const search = useSearch(f.q)
  const list = useList({
    page,
    page_size: prefs.size,
    search,
    ...dates(f.range),
    category: categories.find((c) => c === f.category),
    status: statuses.find((c) => c === f.status),
    source: sources.find((c) => c === f.source),
    classification_status: states.find((c) => c === f.classification),
    urgency: queue
      ? 'Urgent'
      : f.urgency === 'Urgent' || f.urgency === 'Normal'
        ? f.urgency
        : undefined,
    unresolved_first: queue || undefined,
    sort_by: f.sort === sorts[2] ? 'urgency' : 'created_at',
    sort_order: f.sort === sorts[1] ? 'asc' : 'desc',
  })
  return (
    <>
      <PageHeader
        title={queue ? 'Urgent queue' : 'Feedback inbox'}
        description={
          queue ? 'Unresolved issues appear first.' : 'Search and review customer submissions.'
        }
      >
        {queue && (
          <Link className="btn" to="/feedback">
            Manage pending & failed
          </Link>
        )}
        <SubmitLink />
      </PageHeader>
      <Remote query={summary}>
        {(a) =>
          queue ? (
            <Card className="strip mb-5">
              <div>
                Total urgent<strong>{a.urgent_feedback}</strong>
              </div>
              <div>
                Unresolved<strong className="red">{a.unresolved_urgent_feedback}</strong>
              </div>
              <div>
                Resolved<strong>{a.urgent_feedback - a.unresolved_urgent_feedback}</strong>
              </div>
            </Card>
          ) : (
            <BatchTools pending={a.pending_classification} failed={a.failed_classification} />
          )
        }
      </Remote>
      <Card>
        <div className="filters">
          <SearchInput label="Search text or ID" value={f.q} change={change('q')} />
          <Select
            label="Category"
            options={[initial.category, ...categories]}
            value={f.category}
            onChange={change('category')}
          />
          {!queue && (
            <>
              <Select
                label="Urgency"
                options={[initial.urgency, 'Urgent', 'Normal']}
                value={f.urgency}
                onChange={change('urgency')}
              />
              <Select
                label="Classification status"
                options={[initial.classification, ...states]}
                value={f.classification}
                onChange={change('classification')}
              />
            </>
          )}
          <Select
            label="Review status"
            options={[initial.status, ...statuses]}
            value={f.status}
            onChange={change('status')}
          />
          <Select
            label="Source"
            options={[initial.source, ...sources]}
            value={f.source}
            onChange={change('source')}
          />
          <Range value={f.range} onChange={change('range')} />
          <Select
            label="Sorting"
            options={queue ? sorts.slice(0, 2) : sorts}
            value={f.sort}
            onChange={change('sort')}
          />
          <button
            className="link"
            onClick={() => {
              set(initial)
              go(1)
            }}
          >
            Clear filters
          </button>
        </div>
        <Remote query={list}>
          {(d) => (
            <>
              <FeedbackTable queue={queue} rows={d.items} />
              <Pagination page={d.page} totalPages={d.total_pages} total={d.total} set={go} />
            </>
          )}
        </Remote>
      </Card>
    </>
  )
}
