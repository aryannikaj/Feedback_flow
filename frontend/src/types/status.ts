export type State = 'Operational' | 'Unavailable' | 'Unknown' | 'Checking'
export interface Report {
  api: State
  database: State
  category: State
  urgency: State
  modelVersion?: string
  version?: string
  error?: string
}
