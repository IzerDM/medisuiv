import { LayoutDashboard, Users, CalendarDays, Trash2, Settings, Cross } from 'lucide-react'
import { navigate } from '../lib/router'

const items = [
  { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { path: '/patients', label: 'Patients', icon: Users },
  { path: '/calendrier', label: 'Calendrier', icon: CalendarDays },
  { path: '/corbeille', label: 'Corbeille', icon: Trash2 },
  { path: '/parametres', label: 'Paramètres', icon: Settings }
]

export default function Sidebar({ path }: { path: string }): React.JSX.Element {
  const isActive = (p: string): boolean => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/'))
  return (
    <aside className="w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col">
      <div className="flex items-center gap-3 px-6 h-20 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center">
          <Cross className="w-6 h-6" fill="currentColor" strokeWidth={0} />
        </div>
        <div>
          <div className="text-lg font-semibold tracking-tight">MédiSuivi</div>
          <div className="text-xs text-slate-500">Suivi des patients</div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {items.map(({ path: p, label, icon: Icon }) => (
          <button
            key={p}
            onClick={() => navigate(p)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium transition-colors ${
              isActive(p) ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon className="w-5 h-5" />
            {label}
          </button>
        ))}
      </nav>
    </aside>
  )
}
