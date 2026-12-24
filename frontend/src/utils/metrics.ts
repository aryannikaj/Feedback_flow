export const labelDate = (s: string) =>
  new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const pct = (n: number | null) => (n === null ? '—' : Number((n * 100).toFixed(2)) + '%')
export const displayId = (id: number) => 'FB-' + String(id).padStart(4, '0')
export const ranges = ['Last 7 days', 'Last 14 days', 'Last 30 days', 'Last 90 days', 'All time']
export function dates(range: string) {
  const n = parseInt(range.split(' ')[1])
  const now = Date.now()
  const stamp = (offset: number) => new Date(now - offset * 86400000).toISOString().slice(0, 10)
  return n ? { start_date: stamp(n - 1), end_date: stamp(0) } : {}
}
