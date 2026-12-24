import {
  AreaChart,
  Area,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  BarChart,
  Bar,
  Legend,
} from 'recharts'
import { type ReactNode } from 'react'
import { type LucideIcon } from 'lucide-react'
import { Card, CardTitle } from './ui/card'
import { Empty } from './Controls'
import { pct } from '../utils/metrics'
import { categories, type AnalyticsDistribution } from '../types/feedback'
export const colors = ['#6155ed', '#f05261', '#f5a524', '#10b981']
type Series = {
  date: string
  period: string
  Total: number
  Urgent: number
  Bugs: number
  Resolved: number
}[]
export function Stat({
  title,
  value,
  icon: Icon,
  index,
  series,
  field,
}: {
  title: string
  value: number
  icon: LucideIcon
  index: number
  series: Series
  field: string
}) {
  const color = colors[index]
  return (
    <Card className="stat">
      <div className="flex items-center gap-3">
        <span style={{ color, background: color + '18' }}>
          <Icon size={19} />
        </span>
        {title}
      </div>
      <div className="flex items-center justify-between mt-3">
        <strong>{value}</strong>
        <div className="spark" aria-hidden>
          <ResponsiveContainer width="100%" height={43} minWidth={0}>
            <AreaChart data={series} margin={{ top: 4, right: 2, bottom: 1, left: 2 }}>
              <defs>
                <linearGradient id={field} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={color} stopOpacity=".26" />
                  <stop offset="1" stopColor={color} stopOpacity="0" />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey={field}
                stroke={color}
                strokeWidth={2}
                fill={'url(#' + field + ')'}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  )
}
export function Chart({
  title,
  children,
  empty = false,
  extra,
}: {
  title: string
  children: ReactNode
  empty?: boolean
  extra?: ReactNode
}) {
  return (
    <Card className="chart">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <CardTitle>{title}</CardTitle>
        {extra}
      </div>
      {empty ? <Empty text="No data for this selection" /> : children}
    </Card>
  )
}
export function Trend({ series }: { series: Series }) {
  return (
    <Chart
      title="Feedback trend"
      extra={
        <div className="key">
          <i style={{ background: colors[0] }} />
          Total feedback
          <i style={{ background: colors[1] }} />
          Urgent
        </div>
      }
    >
      <div className="mt-6" role="group" aria-label="Submission counts over time">
        <ResponsiveContainer width="100%" height={240} minWidth={0}>
          <AreaChart data={series} margin={{ left: -28, right: 16, top: 6, bottom: 0 }}>
            <defs>
              <linearGradient id="volume" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={colors[0]} stopOpacity=".21" />
                <stop offset="1" stopColor={colors[0]} stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 4" />
            <XAxis dataKey="date" tickMargin={10} minTickGap={23} />
            <YAxis allowDecimals={false} domain={[0, 'auto']} />
            <Tooltip labelFormatter={(_, p) => p[0]?.payload.period} />
            <Area
              dataKey="Total"
              name="Total feedback"
              type="monotone"
              stroke={colors[0]}
              strokeWidth={2.8}
              fill="url(#volume)"
              isAnimationActive={false}
            />
            <Area
              dataKey="Urgent"
              type="monotone"
              stroke={colors[1]}
              strokeWidth={2.3}
              fill="none"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Chart>
  )
}
export function Distribution({
  title,
  rows,
  field,
  labels,
  palette,
}: {
  title: string
  rows: Record<string, { count: number }>
  field: 'category' | 'urgency' | 'status' | 'source' | 'classification'
  labels: readonly string[]
  palette: string[]
}) {
  const data = labels.map((name, i) => ({
    name,
    value: rows[name].count,
    fill: palette[i],
  }))
  const total = data.reduce((sum, d) => sum + d.value, 0)
  return (
    <Chart title={title} empty={!total}>
      <div className="ringchart" role="group" aria-label={title}>
        <ResponsiveContainer width="100%" height={169} minWidth={0}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius={57}
              outerRadius={77}
              paddingAngle={2}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            />
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="center">
          <strong>{total}</strong>
          {field === 'category' || field === 'urgency' ? 'Classified' : 'Total'}
        </div>
      </div>
      {data.map((d) => (
        <div className="legend" key={d.name}>
          <i style={{ background: d.fill }} />
          {d.name}
          <b>{d.value}</b>
          <span>{pct(d.value / total)}</span>
        </div>
      ))}
    </Chart>
  )
}
export function Compare({ rows }: { rows: AnalyticsDistribution }) {
  const data = categories.map((name) => ({ name, ...rows.category_vs_urgency[name] }))
  return (
    <Chart title="Category by urgency" empty={!rows.classified}>
      <div role="group" aria-label="Urgent and normal counts per category" className="mt-6">
        <ResponsiveContainer width="100%" height={240} minWidth={0}>
          <BarChart data={data} layout="vertical">
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={104} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Urgent" stackId="a" fill={colors[1]} />
            <Bar dataKey="Normal" stackId="a" fill={colors[3]} radius={[0, 5, 5, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Chart>
  )
}
