import { BrainCircuit, ShieldAlert } from 'lucide-react'
import { useGet } from '../hooks/live'
import type { ModelInformation } from '../types/feedback'
import { Remote } from '../components/Remote'
import { PageHeader } from '../components/Controls'
import { Card } from '../components/ui/card'
import { pct } from '../utils/metrics'
export default function Models() {
  const query = useGet<ModelInformation>('models/info')
  return (
    <>
      <PageHeader title="Model insights" description="Held-out evaluation on synthetic feedback.">
        <button className="btn" disabled={query.isFetching} onClick={() => query.refetch()}>
          Refresh
        </button>
      </PageHeader>
      <Remote query={query}>
        {(m) =>
          !m.available ? (
            <Card className="p-6" role="status">
              Models unavailable. Check System Status or refresh after recovery.
            </Card>
          ) : (
            <div className="stack">
              <Card className="strip">
                <div>
                  Availability<strong style={{ color: 'var(--green)' }}>Loaded</strong>
                </div>
                <div>
                  Model version<strong>{m.model_version}</strong>
                </div>
                <div>
                  Training examples<strong>{m.training_size.toLocaleString()}</strong>
                </div>
                <div>
                  Urgency cutoff<strong>{pct(m.urgency_threshold)}</strong>
                </div>
              </Card>
              <div className="charts equal">
                {(['category', 'urgency'] as const).map((k) => {
                  const category = k === 'category',
                    metrics = m.synthetic_test_metrics[k]
                  const Icon = category ? BrainCircuit : ShieldAlert
                  return (
                    <Card key={k} className="p-6 space-y-5">
                      <h2 className="flex gap-2 items-center">
                        <Icon className="text-indigo-500" />
                        {category ? 'Category' : 'Urgency'} classifier
                      </h2>
                      <p>{category ? m.category_algorithm : m.urgency_algorithm}</p>
                      <p className="muted">
                        {(category ? m.supported_categories : m.supported_urgencies).join(' · ')}
                      </p>
                      {Object.entries({
                        'Test accuracy': metrics.accuracy,
                        'Macro precision': metrics['macro avg'].precision,
                        'Macro recall': metrics['macro avg'].recall,
                        'Macro F1': metrics['macro avg']['f1-score'],
                        ...(!category && m.urgent_recall !== undefined
                          ? { 'Urgent-class recall': m.urgent_recall }
                          : {}),
                      }).map(([label, value]) => (
                        <div key={label}>
                          {label}
                          <strong className="float-right">{pct(value)}</strong>
                          <progress
                            aria-label={label}
                            value={value}
                            max={1}
                            className="block mt-2 w-full"
                          />
                        </div>
                      ))}
                    </Card>
                  )
                })}
              </div>
              <Card className="p-6 space-y-3">
                <h2>Evaluation context</h2>
                <p>
                  {m.dataset_provenance} · Trained {new Date(m.training_timestamp).toLocaleString()}
                </p>
                <p className="muted">
                  These metrics describe synthetic test messages. Real customer performance requires
                  separate validation. The urgency cutoff favors detecting incidents and can also
                  increase false alerts.
                </p>
              </Card>
            </div>
          )
        }
      </Remote>
    </>
  )
}
