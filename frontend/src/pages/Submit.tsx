import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Plus, ArrowLeft, Sparkles, RefreshCw } from 'lucide-react'
import { sources, type Feedback, type PredictionResponse } from '../types/feedback'
import { useGet, useRetry, useCreate, usePrediction } from '../hooks/live'
import { PageHeader, Empty } from '../components/Controls'
import { Remote } from '../components/Remote'
import { Badge, Confidence, ReviewSelect } from '../components/Table'
import { Card } from '../components/ui/card'
import { displayId } from '../utils/metrics'
import { ApiError } from '../services/api'

export function SubmitLink() {
  return (
    <Link className="btn primary" to="/feedback/new">
      <Plus />
      Submit Feedback
    </Link>
  )
}
const examples = {
  'Payment failure': 'Money was deducted but the payment failed.',
  'Interface bug': 'The icon next to settings is slightly crooked.',
  'Feature idea': 'Could you add a way to schedule reports?',
  Praise: 'Love how fast the new inbox feels!',
  Negation: 'My debit card was not charged twice.',
}
function Result({ r }: { r: Feedback | PredictionResponse }) {
  if ('classification_status' in r && r.classification_status !== 'Classified')
    return (
      <p role="status">
        {r.classification_status === 'Pending'
          ? 'Pending classification. No prediction is available yet.'
          : 'Classification failed. Retry from feedback details.'}
      </p>
    )
  return (
    <section className="space-y-5" aria-label="Classification results">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2>{'id' in r ? 'Classified' : 'Prediction'}</h2>
        <span className="muted">
          {r.model_version ? 'Model v' + r.model_version : 'Legacy · Model unknown'}
        </span>
      </div>
      <div className="space-y-3">
        <Badge value={r.category} />
        {r.model_version && r.category_confidence !== null && (
          <Confidence title="Category confidence" value={r.category_confidence} />
        )}
      </div>
      <div className="space-y-3">
        <Badge value={r.urgency} />
        {r.model_version && r.urgency_confidence !== null && (
          <Confidence title="Urgency confidence" value={r.urgency_confidence} />
        )}
      </div>
      <p className={r.requires_manual_review ? 'red' : 'muted'}>
        {r.requires_manual_review
          ? 'Manual review recommended'
          : r.model_version
            ? 'No manual review flagged'
            : 'Review recommendation unavailable'}
      </p>
    </section>
  )
}
export function Submit({ playground = false }: { playground?: boolean }) {
  const [message, set] = useState(''),
    [source, pick] = useState(''),
    [invalid, warn] = useState(false)
  const save = useCreate(),
    predict = usePrediction()
  const action = playground ? predict : save
  const count = Array.from(message.trim()).length
  const normalized = Array.from(message.normalize('NFKC').trim().replace(/\s+/gu, ' ')).length
  const invalidLength = count < 5 || count > 5000 || normalized < 5 || normalized > 5000
  function edit(text: string) {
    set(text)
    warn(false)
    action.reset()
  }
  const saved = save.data
  return (
    <>
      <PageHeader
        title={playground ? 'AI Playground' : 'Submit feedback'}
        description={
          playground
            ? 'Test the classifiers without saving a feedback record.'
            : 'Save a message to the inbox and check its classification.'
        }
      />
      <div className="workbench">
        <Card className="form">
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (action.isPending) return
              const selected = sources.find((s) => s === source)
              if (invalidLength || message.includes('\0') || (!playground && !selected)) {
                warn(true)
                return
              }
              const text = message.trim()
              if (playground) predict.mutate({ text })
              else if (selected)
                save.mutate(
                  { text, source: selected },
                  {
                    onSuccess: () => {
                      set('')
                      pick('')
                    },
                  },
                )
            }}
          >
            <fieldset disabled={action.isPending} className="space-y-4 min-w-0">
              {playground && (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(examples).map(([name, text]) => (
                    <button className="btn" key={name} type="button" onClick={() => edit(text)}>
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <label>
                Feedback message
                <textarea
                  rows={8}
                  required
                  value={message}
                  onChange={(e) => edit(e.target.value)}
                  placeholder="Describe your experience…"
                  aria-describedby="limits"
                />
              </label>
              <p id="limits" className="muted">
                Minimum 5 characters after collapsing spaces <span className="float-right">{count} / 5000</span>
              </p>
              {!playground && (
                <label>
                  Feedback source
                  <select
                    value={source}
                    required
                    onChange={(e) => {
                      pick(e.target.value)
                      edit(message)
                    }}
                  >
                    <option value="">Choose a source</option>
                    {sources.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              {invalid && (
                <p className="red" role="alert">
                  Enter 5–5,000 characters{!playground ? ' and choose a source' : ''}.
                </p>
              )}
              {action.error && (
                <p className="red" role="alert">
                  {action.error.message} {!playground && 'Check the inbox before resubmitting.'}
                </p>
              )}
              <div className="flex gap-2 justify-end flex-wrap">
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    edit('')
                    pick('')
                  }}
                >
                  Clear
                </button>
                <button className="btn primary" disabled={action.isPending}>
                  {playground && <Sparkles />}
                  {action.isPending
                    ? playground
                      ? 'Analyzing…'
                      : 'Saving…'
                    : playground
                      ? 'Analyze Feedback'
                      : 'Submit Feedback'}
                </button>
              </div>
            </fieldset>
          </form>
        </Card>
        <Card className="p-6 space-y-5" aria-live="polite">
          {saved && (
            <Link className="link" to={'/feedback/' + saved.id}>
              Saved · View {displayId(saved.id)} →
            </Link>
          )}
          {action.data ? (
            <Result r={action.data} />
          ) : (
            <div className="text-center py-12 space-y-3">
              <Sparkles className="mx-auto text-indigo-500" size={28} />
              <h2>Classification results</h2>
              <p className="muted">
                {action.isPending
                  ? 'Waiting for the server…'
                  : playground
                    ? 'Analyze a message to see category, urgency and confidence.'
                    : 'Results will appear here after submission.'}
              </p>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
export function Missing({ feedback = false }: { feedback?: boolean }) {
  return (
    <Card className="text-center pb-10">
      <Empty text={feedback ? 'Feedback not found' : '404 · Page not found'} />
      <Link className="link" to={feedback ? '/feedback' : '/dashboard'}>
        {feedback ? 'Back to Inbox' : 'Back to Overview'}
      </Link>
    </Card>
  )
}
export function Details() {
  const { id = '' } = useParams()
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return <Missing feedback />
  return <RecordView key={id} id={Number(id)} />
}
function RecordView({ id }: { id: number }) {
  const query = useGet<Feedback>('feedback/' + id)
  const retry = useRetry(id)
  if (query.error instanceof ApiError && query.error.status === 404) return <Missing feedback />
  return (
    <>
      <Link className="link inline-flex gap-2 mb-5" to="/feedback">
        <ArrowLeft size={18} />
        Back to Inbox
      </Link>
      <Remote query={query}>
        {(r) => (
          <>
            <PageHeader
              title={displayId(id)}
              description={r.source + ' · Submitted ' + new Date(r.created_at).toLocaleString()}
            />
            <div className="workbench">
              <Card className="p-6 space-y-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h2>Review status</h2>
                  <ReviewSelect row={r} />
                </div>
                <p className="whitespace-pre-wrap break-words text-base">{r.text}</p>
                <p className="muted">Updated {new Date(r.updated_at).toLocaleString()}</p>
              </Card>
              <Card className="p-6 space-y-5">
                <Result r={r} />
                <p className="muted">
                  Attempts · {r.classification_attempts}
                  <br />
                  Classified at ·{' '}
                  {r.classified_at ? new Date(r.classified_at).toLocaleString() : '—'}
                </p>
                <button className="btn" disabled={retry.isPending} onClick={() => retry.mutate()}>
                  <RefreshCw />
                  {retry.isPending ? 'Classifying…' : 'Reclassify'}
                </button>
                {retry.error ? (
                  <p className="red" role="alert">
                    {retry.error.message}
                  </p>
                ) : (
                  retry.isSuccess && <p role="status">Classification updated</p>
                )}
              </Card>
            </div>
          </>
        )}
      </Remote>
    </>
  )
}
