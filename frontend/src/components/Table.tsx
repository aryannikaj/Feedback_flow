import { Link } from 'react-router-dom'
import { ChevronRight, Bug, Lightbulb, Heart, type LucideIcon } from 'lucide-react'
import { statuses, type Feedback, type Review } from '../types/feedback'
import { labelDate, pct, displayId } from '../utils/metrics'
import { useReview } from '../hooks/live'
import { Empty } from './Controls'
const icons: Record<string, LucideIcon> = {
  'Bug Report': Bug,
  'Feature Request': Lightbulb,
  'General Praise': Heart,
}
export function Badge({ value }: { value: string | null }) {
  const Icon = icons[value ?? '']
  return (
    <span className={'tag ' + (value?.replaceAll(' ', '') ?? 'pending')}>
      {Icon ? <Icon size={13} /> : <i />}
      {value ?? 'Pending Classification'}
    </span>
  )
}
export function ReviewSelect({ row }: { row: Feedback }) {
  const m = useReview(row.id)
  return (
    <div>
      <select
        aria-label={'Review status ' + row.id}
        disabled={m.isPending}
        value={row.status}
        onChange={(e) => m.mutate({ status: e.target.value as Review })}
      >
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {m.error ? (
        <p className="red" role="alert">
          {m.error.message}
        </p>
      ) : (
        <small role="status" className="block">
          {m.isPending ? 'Saving…' : m.isSuccess ? 'Status saved' : ''}
        </small>
      )}
    </div>
  )
}
export function Confidence({ title, value }: { title: string; value: number }) {
  return (
    <label className="block">
      {title} <strong className="float-right">{pct(value)}</strong>
      <progress className="w-full" aria-label={title} value={value} max={1} />
    </label>
  )
}
export function FeedbackTable({
  rows,
  recent = false,
  queue = false,
}: {
  rows: Feedback[]
  recent?: boolean
  queue?: boolean
}) {
  if (!rows.length) return <Empty />
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Feedback table">
      <table>
        <thead>
          <tr>
            {[
              'ID',
              'Feedback',
              'Category',
              'Urgency',
              ...(recent ? [] : ['Category confidence']),
              'Status',
              'Submitted',
              '',
            ].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const url = '/feedback/' + r.id
            return (
              <tr key={r.id}>
                <td>
                  <Link to={url} className="muted">
                    {displayId(r.id)}
                  </Link>
                </td>
                <td>
                  <Link to={url} className="block truncate w-[clamp(170px,20vw,410px)]">
                    {r.text}
                  </Link>
                </td>
                <td>
                  <Badge
                    value={
                      r.category ??
                      (r.classification_status === 'Failed' ? 'Classification Failed' : null)
                    }
                  />
                  {r.category && !recent && (
                    <small className="muted block">
                      {r.classification_status}
                      {!r.model_version ? ' · Legacy' : ''}
                    </small>
                  )}
                  {r.requires_manual_review && <small className="red block">Manual review</small>}
                </td>
                <td>{r.urgency ? <Badge value={r.urgency} /> : '—'}</td>
                {!recent && (
                  <td>
                    {!r.model_version || r.category_confidence === null
                      ? '—'
                      : pct(r.category_confidence)}
                  </td>
                )}
                <td>{queue ? <ReviewSelect row={r} /> : <Badge value={r.status} />}</td>
                <td className="muted">{labelDate(r.created_at)}</td>
                <td>
                  <Link to={url} aria-label={'View details ' + r.id}>
                    <ChevronRight size={16} />
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
