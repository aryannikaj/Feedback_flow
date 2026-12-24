import {
  ArrowUpRight,
  BookOpen,
  Check,
  CircleAlert,
  Clock3,
  Database,
  LoaderCircle,
  Monitor,
  RefreshCw,
  Server,
  Timer,
} from 'lucide-react'
import Service from '../components/Service'
import { docs } from '../services/api'
import type { Report } from '../types/status'

interface Props {
  report: Report
  busy: boolean
  refresh: () => void
  last?: Date
}

function Waves() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 580 180"
      preserveAspectRatio="none"
      className="absolute right-0 top-0 h-full w-[57%] opacity-40 sm:opacity-90"
    >
      {Array.from({ length: 34 }, (_, i) => (
        <path
          key={i}
          fill="none"
          strokeWidth="1.1"
          stroke={i < 18 ? '#a9b3ff' : '#ccc6ff'}
          opacity=".46"
          d={`M0 ${148 + i * 2} C155 ${155 - i * 6} 192 ${-95 + i * 10} 320 ${66 + i * 2} S490 ${190 - i * 7} 600 ${14 + i * 4}`}
        />
      ))}
    </svg>
  )
}

export default function Status({ report, busy, refresh, last }: Props) {
  const initial = report.api === 'Checking'
  const Symbol = initial ? LoaderCircle : report.error ? CircleAlert : Check
  const count =
    1 +
    Number(report.api === 'Operational') +
    Number(report.database === 'Operational') +
    Number(report.category === 'Operational') +
    Number(report.urgency === 'Operational')
  return (
    <>
      <div className="flex justify-end">
        <a
          href={docs}
          target="_blank"
          rel="noreferrer"
          className="action border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <BookOpen size={17} />
          API Documentation
          <ArrowUpRight size={15} />
        </a>
      </div>
      <section className="wrap py-10 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-5 mb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">System status</h1>
            <p className="mt-2 text-slate-500">Intelligent Customer Feedback Triage Platform</p>
          </div>
          <button
            onClick={refresh}
            disabled={busy}
            className="action bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            {busy ? 'Checking…' : 'Refresh Status'}
          </button>
        </div>
        <section aria-live="polite" className="hero">
          <Waves />
          <div className="relative flex items-center gap-5">
            <span
              className={
                'rounded-full p-3 ring-8 ring-white/10 ' +
                (initial ? 'bg-slate-500' : report.error ? 'bg-red-500' : 'bg-emerald-500')
              }
            >
              <Symbol size={26} strokeWidth={3} />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                {initial
                  ? 'Checking services'
                  : report.error
                    ? 'Service disruption'
                    : 'All systems operational'}
              </h2>
              <p className="text-sm mt-2 text-indigo-100">
                {report.error ||
                  (initial ? 'Waiting for health checks…' : count + ' of 5 services are healthy')}
              </p>
            </div>
          </div>
        </section>
        <div className="flex justify-between items-center mt-10 mb-4">
          <h2 className="font-semibold text-xl tracking-tight">Services</h2>
          <span className="flex items-center gap-2 text-sm text-slate-500">
            <Timer size={16} />
            Auto-refresh every 30s
          </span>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          <Service icon={Monitor} title="Frontend" tech="React · TypeScript" state="Operational" />
          <Service icon={Server} title="Backend API" tech="FastAPI · Python" state={report.api} />
          <Service
            icon={Database}
            title="Database"
            tech="SQLite · SQLAlchemy"
            state={report.database}
          />
          <Service
            icon={Server}
            title="Category model"
            tech="Category pipeline"
            state={report.category}
          />
          <Service
            icon={Server}
            title="Urgency model"
            tech="Urgency pipeline"
            state={report.urgency}
          />
        </div>
        <footer className="flex flex-wrap justify-between gap-3 mt-8 pt-5 border-t border-slate-200 text-sm text-slate-500">
          <span className="flex items-center gap-2">
            <Clock3 size={15} />
            Last refresh {last?.toLocaleString() ?? '—'}
          </span>
          <span>Model version {report.modelVersion ?? '—'}</span>
          <span>Application version {report.version ? 'v' + report.version : '—'}</span>
        </footer>
      </section>
    </>
  )
}
