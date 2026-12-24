import { useState } from 'react'
import { OverviewCards, Recent } from '../components/Overview'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowRight, Bug, CircleCheck, MessagesSquare, TriangleAlert } from 'lucide-react'
import { Card } from '../components/ui/card'
import { PageHeader, Range, Empty } from '../components/Controls'

import { Trend, Distribution, Stat, Compare, colors, Chart } from '../components/Charts'
import { useGet, useList, useSummary } from '../hooks/live'
import { Remote } from '../components/Remote'
import type {
  AnalyticsTrend,
  AnalyticsSummary,
  AnalyticsDistribution,
  Dates,
} from '../types/feedback'
import { categories, sources, statuses } from '../types/feedback'
import { dates, pct, labelDate } from '../utils/metrics'
import { Priorities } from '../layouts/Layout'

export default function Dashboard({ analytics = false }: { analytics?: boolean }) {
  const [localRange, set] = useState('Last 30 days')
  const sharedRange = useOutletContext<string>()
  const range = analytics ? localRange : sharedRange
  const [unit, choose] = useState('day')
  const params = dates(range)
  const summary = useSummary(params)
  const trends = useGet<{ items: AnalyticsTrend[] }>('analytics/trends', {
    ...params,
    granularity: unit,
  })
  const distribution = useGet<AnalyticsDistribution>('analytics/distribution', params)
  return (
    <>
      {!analytics && <h1 className="sr-only">Feedback overview</h1>}
      {analytics && (
        <PageHeader
          title={analytics ? 'Analytics' : 'Feedback overview'}
          description={
            analytics
              ? 'Explore volume, classification and review activity.'
              : 'Monitor customer feedback and track priority issues.'
          }
        >
          {analytics && (
            <select aria-label="Granularity" value={unit} onChange={(e) => choose(e.target.value)}>
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
            </select>
          )}
          <Range value={range} onChange={set} />
        </PageHeader>
      )}
      <Remote query={summary}>
        {(a) =>
          !a.total_feedback ? (
            <Card>
              <Empty text="No feedback in this date range" />
            </Card>
          ) : (
            <Remote query={trends}>
              {(t) => (
                <Remote query={distribution}>
                  {(d) => <Report analytics={analytics} a={a} d={d} t={t.items} params={params} />}
                </Remote>
              )}
            </Remote>
          )
        }
      </Remote>
    </>
  )
}
function Report({
  analytics,
  a,
  d,
  t,
  params,
}: {
  analytics: boolean
  a: AnalyticsSummary
  d: AnalyticsDistribution
  t: AnalyticsTrend[]
  params: Dates
}) {
  const recent = useList({ ...params, page_size: 5 }, !analytics)
  const priorities = useList(
    { ...params, page_size: 5, urgency: 'Urgent', unresolved_only: true },
    !analytics,
  )
  const series = t.map((r) => ({
    date: labelDate(r.period),
    period: r.period,
    Total: r.total,
    Urgent: r.urgent,
    Bugs: r.bugs,
    Resolved: r.resolved,
  }))
  const urgency = (
    <Distribution
      title="Urgency distribution"
      field="urgency"
      labels={['Urgent', 'Normal']}
      rows={d.urgency}
      palette={[colors[1], colors[3]]}
    />
  )
  return (
    <div className="stack">
      {!analytics ? (
        <OverviewCards a={a} trends={t} />
      ) : (
        <>
          <div className="stats">
            <Stat
              title="Total feedback"
              value={a.total_feedback}
              icon={MessagesSquare}
              series={series}
              index={0}
              field="Total"
            />
            <Stat
              title="Urgent feedback"
              value={a.urgent_feedback}
              icon={TriangleAlert}
              series={series}
              index={1}
              field="Urgent"
            />
            <Stat
              title="Bug reports"
              value={a.bug_reports}
              icon={Bug}
              series={series}
              index={2}
              field="Bugs"
            />
            <Stat
              title="Resolved"
              value={a.resolved_feedback}
              icon={CircleCheck}
              series={series}
              index={3}
              field="Resolved"
            />
          </div>
          <Card className="strip">
            {Object.entries({
              Pending: a.pending_classification,
              Failed: a.failed_classification,
              'Manual review': a.manual_review_required,
              'Resolution rate': a.resolution_rate + '%',
            }).map(([k, v]) => (
              <div key={k}>
                {k}
                <strong>{v}</strong>
              </div>
            ))}
          </Card>
          <div className="charts">
            <Trend series={series} />
            <Distribution
              title="Category distribution"
              field="category"
              labels={categories}
              rows={d.category}
              palette={[colors[2], colors[0], colors[3]]}
            />
          </div>
        </>
      )}
      {analytics ? (
        <div className="charts equal">
          {urgency}
          <Distribution
            title="Review status"
            field="status"
            labels={statuses}
            rows={d.status}
            palette={['#5798ef', colors[0], colors[3]]}
          />
          <Distribution
            title="Feedback sources"
            field="source"
            labels={sources}
            rows={d.source}
            palette={colors}
          />
          <Compare rows={d} />
          <Distribution
            title="Classification status"
            field="classification"
            labels={['Classified', 'Pending', 'Failed']}
            palette={[colors[3], colors[2], colors[1]]}
            rows={{
              Classified: { count: d.classified },
              Pending: { count: d.pending },
              Failed: { count: d.failed },
            }}
          />
          <Chart title="Average prediction confidence">
            <div className="space-y-6 mt-6">
              {Object.entries({
                Category: a.model_category_confidence,
                Urgency: a.model_urgency_confidence,
              }).map(([k, v]) => (
                <div key={k}>
                  {k}
                  <strong className="float-right">{pct(v)}</strong>
                  {v !== null && <progress value={v} max={1} className="block w-full mt-2" />}
                </div>
              ))}
              <p className="muted">
                Only records with a known model version are included. Confidence does not measure
                accuracy.
              </p>
              {Object.entries(a.classifications_by_model_version).map(([v, n]) => (
                <p key={v}>
                  {v === 'unknown' ? 'Legacy or unknown version' : 'Model ' + v} · {n} records
                </p>
              ))}
            </div>
          </Chart>
        </div>
      ) : (
        <>
          <Remote query={recent}>{(r) => <Recent rows={r.items} />}</Remote>
          <div className="charts">
            <Chart
              title="Priority issues"
              extra={
                <Link className="link" to="/urgent">
                  Urgent Queue <ArrowRight size={15} />
                </Link>
              }
            >
              <Remote query={priorities}>{(r) => <Priorities rows={r.items} />}</Remote>
            </Chart>
            {urgency}
          </div>
        </>
      )}
    </div>
  )
}
