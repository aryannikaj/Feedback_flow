import { lazy, Suspense, Component, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'
import Landing from './pages/Landing'
import Layout from './layouts/Layout'

import Models from './pages/Models'
import Inbox from './pages/Inbox'
import Health from './pages/Health'
import Settings from './pages/Settings'
import { Submit, Details, Missing } from './pages/Submit'
import { Loading } from './components/Controls'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 30000, retry: false }, mutations: { retry: false } },
})
class ErrorState extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="p-10" role="alert">
        Workspace unavailable. Please{' '}
        <button className="link" onClick={() => location.reload()}>
          retry
        </button>
        .
      </div>
    ) : (
      this.props.children
    )
  }
}
export default function App() {
  return (
    <ErrorState>
      <QueryClientProvider client={client}>
        <Suspense fallback={<Loading />}>
          <BrowserRouter>
            <Routes>
              <Route index element={<Landing />} />
              <Route element={<Layout />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="feedback" element={<Inbox />} />
                <Route path="feedback/new" element={<Submit />} />
                <Route path="feedback/:id" element={<Details />} />
                <Route path="urgent" element={<Inbox key="urgent" queue />} />
                <Route path="analytics" element={<Dashboard key="analytics" analytics />} />
                <Route path="playground" element={<Submit key="playground" playground />} />
                <Route path="models" element={<Models />} />
                <Route path="settings" element={<Settings />} />
                <Route path="system-status" element={<Health />} />
                <Route path="*" element={<Missing />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </Suspense>
      </QueryClientProvider>
    </ErrorState>
  )
}
