import {
  Activity,
  Bell,
  ChartColumn,
  Check,
  ChevronRight,
  CirclePlus,
  Inbox,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Moon,
  BookOpen,
  Settings,
  Sun,
  TriangleAlert,
  X,
  Sparkles,
  BrainCircuit,
} from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { usePreferences } from '../hooks/preferences'
import { useList, useSummary, useSearch } from '../hooks/live'
import { Remote } from '../components/Remote'
import { displayId } from '../utils/metrics'
import { docs } from '../services/api'
import { Range, Modal, SearchInput, Empty } from '../components/Controls'
import type { Feedback } from '../types/feedback'
const links = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/feedback', 'Feedback Inbox', Inbox],
  ['/feedback/new', 'Submit Feedback', CirclePlus],
  ['/urgent', 'Urgent Queue', TriangleAlert],
  ['/analytics', 'Analytics', ChartColumn],
  ['/playground', 'AI Playground', Sparkles],
  ['/models', 'Model Insights', BrainCircuit],
  ['/settings', 'Settings', Settings],
  ['/system-status', 'System Status', Activity],
] as const
function ThemeToggle({ dark, full = false }: { dark: boolean; full?: boolean }) {
  const { prefs, update } = usePreferences()
  return (
    <button
      className={'icon ' + (full ? 'wide' : '')}
      title={dark ? 'Use light theme' : 'Use dark theme'}
      onClick={() => update({ prefs: { ...prefs, theme: dark ? 'Light' : 'Dark' } })}
    >
      {dark ? <Sun /> : <Moon />}
      {full && (
        <>
          <span>Dark mode</span>
          <span className="switch">{dark && <Check size={13} />}</span>
        </>
      )}
    </button>
  )
}
function Sidebar({ dark, close }: { dark: boolean; close?: () => void }) {
  const { pathname } = useLocation()
  const summary = useSummary()
  return (
    <aside>
      <div className="brand">
        <b>
          <MessageSquareText size={23} />
        </b>
        <span>FeedbackFlow</span>
        {close && (
          <button aria-label="Close navigation" className="ml-auto" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <nav>
        {links.map(([path, name, Icon], i) => (
          <div key={path}>
            {(i === 0 || i === 7) && <small>{i ? 'System' : 'Workspace'}</small>}
            <Link
              to={path}
              title={name}
              onClick={close}
              aria-current={
                pathname === path ||
                (path === '/feedback' &&
                  pathname.startsWith('/feedback/') &&
                  pathname != '/feedback/new')
                  ? 'page'
                  : undefined
              }
            >
              <Icon size={19} />
              <span>{name}</span>
              {i === 3 && <em>{summary.data?.unresolved_urgent_feedback ?? '—'}</em>}
            </Link>
          </div>
        ))}
      </nav>
      <div className="mt-auto p-4">
        <ThemeToggle dark={dark} full />
      </div>
    </aside>
  )
}
export function Priorities({ rows }: { rows: Feedback[] }) {
  return rows.length ? (
    <>
      {rows.map((r) => (
        <Link className="issue" key={r.id} to={'/feedback/' + r.id}>
          <span className="red">{displayId(r.id)}</span>
          <span className="truncate">{r.text}</span>
          <ChevronRight size={16} />
        </Link>
      ))}
    </>
  ) : (
    <Empty text="No outstanding urgent feedback" />
  )
}
function Navbar({
  range,
  setRange,
  open,
  dark,
}: {
  range: string
  setRange: (v: string) => void
  open: () => void
  dark: boolean
}) {
  const { pathname } = useLocation()
  const title =
    links.find(([p]) => p === pathname)?.[1] ??
    (pathname.startsWith('/feedback/') ? 'Feedback details' : 'Not found')
  const summary = useSummary()
  const [query, set] = useState('')
  const [notice, show] = useState(false)
  const term = useSearch(query)
  const results = useList({ search: term, page_size: 6 }, !!term)
  const issues = useList({ urgency: 'Urgent', unresolved_only: true, page_size: 10 }, notice)
  useEffect(() => {
    document.title = title + ' · FeedbackFlow'
  }, [title])
  return (
    <header className="canopy">
      <div className="tools">
        <button className="icon mobile" aria-label="Open navigation" onClick={open}>
          <Menu />
        </button>
        <Link className="icon" title="Settings" to="/settings">
          <Settings />
        </Link>
        <a className="icon" title="API documentation" href={docs} target="_blank" rel="noreferrer">
          <BookOpen />
        </a>
        <ThemeToggle dark={dark} />
        <button
          className="icon relative"
          aria-label="Urgent notifications"
          onClick={() => show(true)}
        >
          <Bell />
          {!!summary.data?.unresolved_urgent_feedback && <i />}
        </button>
        <Link to="/system-status" className="monogram" title="System Status">
          FF
        </Link>
      </div>
      <time>
        {new Date().toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}
      </time>
      <div className="greeting">
        Good{' '}
        {new Date().getHours() < 12
          ? 'Morning'
          : new Date().getHours() < 18
            ? 'Afternoon'
            : 'Evening'}
        <br />
        <Link to="/" title="FeedbackFlow home"><b>FeedbackFlow</b></Link>
      </div>
      <div className="chips">
        <Link to="/feedback">
          <MessageSquareText size={13} /> Feedback <b>{summary.data?.total_feedback ?? '—'}</b>
        </Link>
        <Link to="/urgent">
          <TriangleAlert size={13} /> Open urgent{' '}
          <b>{summary.data?.unresolved_urgent_feedback ?? '—'}</b>
        </Link>
      </div>
      <div className="dock">
        <nav aria-label="Workspace">
          {links.slice(0, 8).map(([path, name], i) => (
            <Link
              key={path}
              to={path}
              aria-label={name}
              aria-current={
                pathname === path || (path === '/feedback' && title === 'Feedback details')
                  ? 'page'
                  : undefined
              }
            >
              {
                [
                  'Overview',
                  'Inbox',
                  'Submit',
                  'Urgent',
                  'Analytics',
                  'Playground',
                  'Models',
                  'Settings',
                ][i]
              }
            </Link>
          ))}
        </nav>
        <div className="quick">
          {pathname === '/dashboard' && <Range value={range} onChange={setRange} />}
          <div
            className="relative min-w-0"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) set('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') set('')
            }}
          >
            <SearchInput label="Search" value={query} change={set} />
            {query.trim() && (
              <div className="popup">
                <Remote query={results}>
                  {(d) => (d.items.length ? <Priorities rows={d.items} /> : <Empty />)}
                </Remote>
              </div>
            )}
          </div>
        </div>
      </div>
      {notice && (
        <Modal title="Urgent notifications" close={() => show(false)}>
          <div className="p-5 flex justify-between">
            <h2>Unresolved urgent feedback</h2>
            <button aria-label="Close" onClick={() => show(false)}>
              <X />
            </button>
          </div>
          <Remote query={issues}>{(d) => <Priorities rows={d.items} />}</Remote>
          <Link className="link block p-4" to="/urgent" onClick={() => show(false)}>
            Open urgent queue
          </Link>
        </Modal>
      )}
    </header>
  )
}
export default function Layout() {
  const [range, setRange] = useState('Last 30 days'),
    [drawer, show] = useState(false)
  const { prefs } = usePreferences()
  const [system, set] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const { pathname } = useLocation()
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const listener = () => set(media.matches)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [])
  const dark = prefs.theme === 'Dark' || (prefs.theme === 'System' && system)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="shell">
      {drawer && (
        <Modal title="Navigation" drawer close={() => show(false)}>
          <Sidebar dark={dark} close={() => show(false)} />
        </Modal>
      )}
      <Navbar
        key={pathname}
        range={range}
        setRange={setRange}
        open={() => show(true)}
        dark={dark}
      />
      <main>
        <Outlet context={range} />
      </main>
    </div>
  )
}
