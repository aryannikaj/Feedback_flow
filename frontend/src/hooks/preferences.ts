import { useQuery, useQueryClient } from '@tanstack/react-query'
import { themes, sorts, type Preferences } from '../types/feedback'
const key = 'feedbackflow.preferences'
function load(): Preferences {
  try {
    const p =
      JSON.parse(localStorage.getItem(key) || 'null') ??
      JSON.parse(localStorage.getItem('feedbackflow.demo.v2') || 'null')?.prefs
    if (p && themes.includes(p.theme) && sorts.includes(p.sort) && [5, 10, 20, 50].includes(p.size))
      return { theme: p.theme, sort: p.sort, size: p.size }
  } catch {
    /* Storage can be disabled. */
  }
  return { theme: 'Light', sort: 'Newest first', size: 10 }
}
export function usePreferences() {
  const client = useQueryClient()
  const { data: prefs } = useQuery({
    queryKey: [key],
    queryFn: load,
    initialData: load,
    staleTime: Infinity,
  })
  return {
    prefs,
    update: ({ prefs }: { prefs: Preferences }) => {
      client.setQueryData([key], prefs)
      try {
        localStorage.setItem(key, JSON.stringify(prefs))
      } catch {
        alert('Preferences will only apply in this tab.')
      }
    },
  }
}
