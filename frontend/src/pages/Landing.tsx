import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Inbox,
  Layers,
  Plus,
  Sparkles,
  TriangleAlert,
  MessageSquareText,
} from 'lucide-react'
import { docs, request } from '../services/api'
import type { PredictionResponse } from '../types/feedback'
import { pct } from '../utils/metrics'
import { usePreferences } from '../hooks/preferences'
import './landing.css'

const samples = [
  ['Payment issue', 'Money was deducted but the payment failed.'],
  ['Feature idea', 'Please add per-project keyboard shortcuts.'],
  ['Praise', 'Lovely work on the new search, it saves me clicks!'],
]
const features = [
  {
    name: 'Collect feedback',
    icon: Inbox,
    path: '/feedback/new',
    text: 'Bring messages from web, mobile, email and support into one searchable inbox.',
  },
  {
    name: 'Review urgent issues',
    icon: TriangleAlert,
    path: '/urgent',
    text: 'See unresolved urgent reports first. Check the prediction and update the review status.',
  },
  {
    name: 'Track progress',
    icon: ChartNoAxesCombined,
    path: '/analytics',
    text: 'Compare feedback volume, categories and resolution rates over time.',
  },
]
const questions = [
  [
    'What does FeedbackFlow classify?',
    'Each English message gets one category (Bug Report, Feature Request or General Praise) and one priority (Urgent or Normal).',
  ],
  [
    'Does the demo save my feedback?',
    'The examples and AI Playground use the prediction endpoint without adding a record. Use Submit Feedback to save a message in the inbox.',
  ],
  [
    'How reliable are the predictions?',
    'The models were trained on synthetic examples. They can misread negation or mixed messages. A score below 60% on either label suggests manual review. Always check important decisions.',
  ],
  [
    'What if the models are offline?',
    'You can still submit feedback when the API and database are available. It stays Pending until you run Classify pending from the inbox after recovery.',
  ],
]
function Mark() {
  return (
    <a className="ff-logo" href="#home">
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      FeedbackFlow
    </a>
  )
}

function Preview() {
  const [index, select] = useState(0)
  const text = samples[index][1]
  const result = useQuery({
    queryKey: ['landing-example', text],
    queryFn: ({ signal }) =>
      request<PredictionResponse>('predict', { method: 'POST', body: { text }, signal }),
  })
  const data = result.data
  return (
    <section className="ff-demo" id="demo" aria-label="Live classification example">
      <div className="ff-sample">
        <h2>
          <MessageSquareText size={18} />
          Customer feedback
        </h2>
        <blockquote>“{text}”</blockquote>
        <div className="ff-picks">
          {samples.map(([name], i) => (
            <button key={name} aria-pressed={index === i} onClick={() => select(i)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="ff-output" aria-live="polite">
        <h2>
          <Sparkles size={18} />
          AI prediction{' '}
          <span>{result.isFetching ? 'Analyzing…' : data ? 'Live result' : 'Offline'}</span>
        </h2>
        {result.error ? (
          <p>
            Prediction unavailable. <button onClick={() => result.refetch()}>Retry</button>
          </p>
        ) : data ? (
          <>
            {(['category', 'urgency'] as const).map((key) => (
              <div key={key} className={'ff-score ' + key}>
                <div>
                  <strong>{data[key]}</strong>
                  <span>
                    {pct(
                      data[(key + '_confidence') as 'category_confidence' | 'urgency_confidence'],
                    )}
                  </span>
                </div>
                <meter
                  aria-label={key + ' confidence'}
                  min="0"
                  max="1"
                  value={key === 'category' ? data.category_confidence : data.urgency_confidence}
                />
              </div>
            ))}
            <small>
              {data.requires_manual_review
                ? 'Manual review recommended'
                : 'Scores show confidence in each label.'}
            </small>
          </>
        ) : (
          <div className="skeleton" />
        )}
      </div>
    </section>
  )
}

export default function Landing() {
  const { prefs } = usePreferences()
  useEffect(() => {
    document.title = 'FeedbackFlow · Customer feedback triage'
    const media = matchMedia('(prefers-color-scheme: dark)')
    const sync = () =>
      document.documentElement.classList.toggle(
        'dark',
        prefs.theme === 'Dark' || (prefs.theme === 'System' && media.matches),
      )
    sync()
    media.addEventListener('change', sync)
    if (!location.hash) window.scrollTo(0, 0)
    return () => media.removeEventListener('change', sync)
  }, [prefs.theme])
  return (
    <main className="landing" id="home">
      <header className="ff-hero">
        <div className="ff-bar">
          <Mark />
          <nav aria-label="Landing page">
            <a href="#demo">Live demo</a>
            <a href="#workflow">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
          <Link className="ff-pill white" to="/dashboard">
            Open dashboard <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="ff-intro">
          <span className="ff-kicker">
            <Layers size={14} /> AI-powered feedback triage
          </span>
          <h1>
            Customer feedback,
            <br />
            <em>prioritized.</em>
          </h1>
          <p>Spot urgent issues, organize requests and track resolutions in one shared inbox.</p>
          <div className="ff-actions">
            <Link className="ff-pill lime-button" to="/dashboard">
              Explore dashboard <ArrowRight size={18} />
            </Link>
            <Link className="ff-pill glass-button" to="/playground">
              <Sparkles size={17} />
              Try AI Playground
            </Link>
          </div>
        </div>
      </header>
      <div className="ff-body">
        <Preview />
        <section id="workflow" className="ff-section">
          <h2>From inbox to resolution</h2>
          <div className="ff-features">
            {features.map(({ name, icon: Icon, path, text }) => (
              <Link key={name} to={path}>
                <div>
                  <Icon />
                  <ArrowUpRight size={20} />
                </div>
                <h3>{name}</h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="faq" className="ff-section ff-faq">
          <div>
            <h2>Common questions</h2>
            <Link to="/models">
              Explore model insights <ArrowRight size={15} />
            </Link>
          </div>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={19} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <footer>
          <Mark />
          <Link to="/feedback">Inbox</Link>
          <Link to="/system-status">System status</Link>
          <a href={docs} target="_blank" rel="noreferrer">
            API docs ↗
          </a>
        </footer>
      </div>
    </main>
  )
}
