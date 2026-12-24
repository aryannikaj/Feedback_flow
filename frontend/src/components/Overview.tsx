import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CircleCheck,
  CloudDownload,
  Flame,
  Loader,
  MessagesSquare,
  Sparkles,
} from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, Tooltip, XAxis } from 'recharts'
import { Card } from './ui/card'
import { FeedbackTable } from './Table'
import { labelDate } from '../utils/metrics'
import type { AnalyticsSummary, AnalyticsTrend, Feedback } from '../types/feedback'

function Figures({ items }: { items: Record<string, number> }) {
  return (
    <div className="figures">
      {Object.entries(items).map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}

export function OverviewCards({ a, trends }: { a: AnalyticsSummary; trends: AnalyticsTrend[] }) {
  const classified = Math.round((100 * a.classified_feedback) / a.total_feedback)
  let urgent = 0,
    normal = 0
  const series = trends.map((t) => ({
    date: labelDate(t.period),
    Urgent: (urgent += t.urgent),
    Other: (normal += t.total - t.urgent),
  }))
  const bars = trends.slice(-15)
  const max = Math.max(1, ...bars.map((t) => t.total))
  return (
    <div className="triptych">
      <Card>
        <h2>
          <MessagesSquare />
          Total feedback{' '}
          <span>
            Classified <b>{classified}%</b>
          </span>
        </h2>
        <div className="big">
          {a.total_feedback}
          <Loader className="lime" />
        </div>
        <p>
          <b>{a.bug_reports}</b> bug reports in this period
        </p>
        <div className="gauge">
          <div style={{ width: classified + '%' }} />
          <span style={{ left: Math.max(18, Math.min(82, classified)) + '%' }}>
            {a.classified_feedback} classified
          </span>
        </div>
        <Figures
          items={{
            Pending: a.pending_classification,
            Failed: a.failed_classification,
            'Manual review': a.manual_review_required,
          }}
        />
      </Card>
      <Card>
        <h2>
          <Flame />
          Urgent feedback{' '}
          <span>
            Share <b>{Math.round((100 * a.urgent_feedback) / a.total_feedback)}%</b>
          </span>
        </h2>
        <div className="big">
          {a.urgent_feedback}
          <Sparkles className="lime" />
        </div>
        <p>
          <b>{a.unresolved_urgent_feedback}</b> unresolved · Cumulative urgent vs. other
        </p>
        <div className="curve">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 12, right: 10, left: 4, bottom: 5 }}>
              <XAxis dataKey="date" hide />
              <Tooltip contentStyle={{ background: 'var(--surface)', borderRadius: 14 }} />
              <Line
                dataKey="Other"
                stroke="#cfd1ce"
                dot={false}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                dataKey="Urgent"
                stroke="#9065d9"
                dot={series.length === 1}
                strokeWidth={2.6}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="flex justify-between">
          <span>{series[0]?.date}</span>
          <span>{series.at(-1)?.date}</span>
        </div>
      </Card>
      <Card>
        <h2>
          <CircleCheck />
          Resolution rate
          <Link to="/analytics" aria-label="View analytics">
            <ArrowRight size={18} />
          </Link>
        </h2>
        <div className="activity">
          <div>
            <div className="big">{Number(a.resolution_rate.toFixed(1))}%</div>
            <p>
              <b>{a.resolved_feedback}</b> resolved
            </p>
          </div>
          <div className="miniBars" aria-label="Daily feedback volume">
            {bars.map((b) => (
              <i
                key={b.period}
                title={labelDate(b.period) + ' · ' + b.total + ' received'}
                style={{ height: Math.max(4, (100 * b.total) / max) + '%' }}
              />
            ))}
          </div>
        </div>
        <div className="inset">
          <Figures
            items={{
              New: a.new_feedback,
              'In review': a.in_review_feedback,
              Resolved: a.resolved_feedback,
            }}
          />
          <Link to="/feedback">
            Review feedback <ArrowRight size={14} />
          </Link>
        </div>
      </Card>
    </div>
  )
}

export function Recent({ rows }: { rows: Feedback[] }) {
  const [filter, set] = useState('')
  const visible = rows.filter((r) => !filter || r.urgency === filter)
  function download() {
    const data = [
      ['ID', 'Feedback', 'Category', 'Urgency', 'Status', 'Submitted'],
      ...visible.map((r) => [r.id, r.text, r.category, r.urgency, r.status, r.created_at]),
    ]
    const csv = data
      .map((row) =>
        row
          .map((v) => {
            const raw = String(v ?? '')
            return '"' + (/^[=+@-]/.test(raw) ? "'" : '') + raw.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'recent-feedback.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <Card className="recent">
      <div className="sectionTitle">
        <h2>Recent feedback</h2>
        <div className="flex gap-2">
          <select
            value={filter}
            aria-label="Filter recent by urgency"
            onChange={(e) => set(e.target.value)}
          >
            <option value="">Filter</option>
            <option>Urgent</option>
            <option>Normal</option>
          </select>
          <button className="btn primary" onClick={download} disabled={!visible.length}>
            <CloudDownload />
            Export CSV
          </button>
        </div>
      </div>
      <FeedbackTable recent rows={visible} />
      <Link className="link m-4" to="/feedback">
        View all <ArrowRight size={14} />
      </Link>
    </Card>
  )
}
