export const categories = ['Bug Report', 'Feature Request', 'General Praise'] as const
export const statuses = ['New', 'In Review', 'Resolved'] as const
export const sources = ['Web', 'Mobile Application', 'Email', 'Customer Support'] as const
export const sorts = ['Newest first', 'Oldest first', 'Urgent first'] as const
export const themes = ['Light', 'Dark', 'System'] as const
export const states = ['Classified', 'Pending', 'Failed'] as const
export type Review = (typeof statuses)[number]
type Category = (typeof categories)[number]
type Source = (typeof sources)[number]
type Priority = 'Urgent' | 'Normal'
export interface Preferences {
  theme: (typeof themes)[number]
  sort: (typeof sorts)[number]
  size: number
}
export interface PredictionRequest {
  text: string
}
export interface FeedbackCreate extends PredictionRequest {
  source: Source
}
export interface FeedbackStatusUpdate {
  status: Review
}
export interface PredictionResponse {
  category: Category
  urgency: Priority
  category_confidence: number
  urgency_confidence: number
  requires_manual_review: boolean
  model_version: string
}
export interface FeedbackResponse extends FeedbackCreate, FeedbackStatusUpdate {
  id: number
  created_at: string
  updated_at: string
  classified_at: string | null
  classification_attempts: number
  classification_status: (typeof states)[number]
  requires_manual_review: boolean
  category: Category | null
  urgency: Priority | null
  category_confidence: number | null
  urgency_confidence: number | null
  model_version: string | null
}
export type Feedback = FeedbackResponse
export interface PaginatedFeedbackResponse {
  items: Feedback[]
  total: number
  page: number
  page_size: number
  total_pages: number
}
export interface Dates {
  start_date?: string
  end_date?: string
}
export interface FeedbackFilters extends Dates {
  page?: number
  page_size?: number
  search?: string
  category?: Category
  status?: Review
  classification_status?: Feedback['classification_status']
  source?: Source
  urgency?: Priority
  sort_by?: 'created_at' | 'updated_at' | 'urgency'
  sort_order?: 'asc' | 'desc'
  unresolved_only?: boolean
  unresolved_first?: boolean
}
export interface ClassificationBatchResult {
  processed: number
  classified: number
  failed: number
  skipped: number
}
export interface AnalyticsSummary {
  model_category_confidence: number | null
  model_urgency_confidence: number | null
  total_feedback: number
  urgent_feedback: number
  normal_feedback: number
  unresolved_urgent_feedback: number
  bug_reports: number
  resolved_feedback: number
  resolution_rate: number
  classified_feedback: number
  pending_classification: number
  failed_classification: number
  manual_review_required: number
  average_category_confidence: number | null
  average_urgency_confidence: number | null
  classifications_by_model_version: Record<string, number>
  feature_requests: number
  general_praise: number
  new_feedback: number
  in_review_feedback: number
}
export interface AnalyticsTrend {
  period: string
  total: number
  urgent: number
  normal: number
  bugs: number
  resolved: number
  pending: number
  failed: number
}
type Shares = Record<string, { count: number; percentage: number }>
export interface AnalyticsDistribution {
  category: Shares
  urgency: Shares
  status: Shares
  source: Shares
  category_vs_urgency: Record<Category, Record<Priority, number>>
  classified: number
  pending: number
  failed: number
}
export type ModelInformation =
  | { available: false }
  | {
      available: true
      model_version: string
      category_algorithm: string
      urgency_algorithm: string
      supported_categories: string[]
      supported_urgencies: string[]
      training_size: number
      training_timestamp: string
      dataset_provenance: string
      urgency_threshold: number
      urgent_recall?: number
      synthetic_test_metrics: Record<
        'category' | 'urgency',
        { accuracy: number; 'macro avg': Record<string, number> }
      >
    }
export interface HealthResponse {
  status: string
  version?: string
  database?: string
  category_model?: string
  urgency_model?: string
  model_version?: string
}
