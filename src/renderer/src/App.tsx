import Sidebar from './components/Sidebar'
import { FeedbackProvider } from './components/feedback'
import { useEffect } from 'react'
import { navigate, useRoute } from './lib/router'
import Dashboard from './pages/Dashboard'
import Patients from './pages/Patients'
import PatientPage from './pages/PatientPage'
import Calendar from './pages/Calendar'
import Trash from './pages/Trash'
import Settings from './pages/Settings'

function Page({ path }: { path: string }): React.JSX.Element {
  const m = /^\/patients\/(\d+)/.exec(path)
  if (m) return <PatientPage key={m[1]} id={Number(m[1])} />
  if (path.startsWith('/patients')) return <Patients />
  if (path.startsWith('/calendrier')) return <Calendar />
  if (path.startsWith('/corbeille')) return <Trash />
  if (path.startsWith('/parametres')) return <Settings tab={path.split('/')[2]} />
  return <Dashboard />
}

/** Replays the entrance animation when the screen changes (not when a settings tab changes). */
function revealKey(path: string): string {
  const m = /^\/patients\/(\d+)/.exec(path)
  return m ? `p${m[1]}` : path.split('/')[1] || 'home'
}

export default function App(): React.JSX.Element {
  const path = useRoute()
  // Notification clicks (main process) open the right screen.
  useEffect(() => window.apiEvents.onNavigate((p) => navigate(p)), [])
  return (
    <FeedbackProvider>
    <div className="aurora" aria-hidden="true" />
    <div className="flex flex-col h-full">
      {/* Replaces the Windows title bar: drag to move, double-click to maximise. The window
          buttons are drawn over its right end by Windows, in the theme's colours. */}
      <div className="titlebar shrink-0 h-10" />
    <div className="flex flex-1 min-h-0">
      <Sidebar path={path} />
      <main className="flex-1 overflow-y-auto px-3 pb-3">
        <div className="glass-stage min-h-full rounded-[34px]">
          <div key={revealKey(path)} className="page-reveal max-w-6xl mx-auto px-8 py-8">
            <Page path={path} />
          </div>
        </div>
      </main>
    </div>
    </div>
    </FeedbackProvider>
  )
}
