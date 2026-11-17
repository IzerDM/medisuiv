import Sidebar from './components/Sidebar'
import { FeedbackProvider } from './components/feedback'
import { useRoute } from './lib/router'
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
  if (path.startsWith('/parametres')) return <Settings />
  return <Dashboard />
}

export default function App(): React.JSX.Element {
  const path = useRoute()
  return (
    <FeedbackProvider>
    <div className="flex h-full">
      <Sidebar path={path} />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-8 py-8">
          <Page path={path} />
        </div>
      </main>
    </div>
    </FeedbackProvider>
  )
}
