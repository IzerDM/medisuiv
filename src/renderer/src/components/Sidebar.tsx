import { useLayoutEffect, useRef, useState } from 'react'
import { LayoutDashboard, Users, CalendarDays, Trash2, Settings, Cross, Sun, Moon } from 'lucide-react'
import { navigate } from '../lib/router'
import { setTheme, useTheme } from '../lib/theme'

const items = [
  { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { path: '/patients', label: 'Patients', icon: Users },
  { path: '/calendrier', label: 'Calendrier', icon: CalendarDays },
  { path: '/corbeille', label: 'Corbeille', icon: Trash2 },
  { path: '/parametres', label: 'Paramètres', icon: Settings }
]

export default function Sidebar({ path }: { path: string }): React.JSX.Element {
  const isActive = (p: string): boolean => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/'))
  const active = items.findIndex((i) => isActive(i.path))
  const navRef = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null)
  const theme = useTheme()

  // Liquid pill: slides (with a little overshoot) to the active item.
  useLayoutEffect(() => {
    const place = (): void => {
      const btn = navRef.current?.querySelectorAll<HTMLElement>('[data-nav]')[active]
      setPill(btn ? { y: btn.offsetTop, h: btn.offsetHeight } : null)
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [active])

  return (
    <aside className="glass w-64 shrink-0 mx-3 mb-3 mr-0 rounded-[28px] flex flex-col">
      <div className="flex items-center gap-3 px-5 h-20">
        <div className="gloss w-11 h-11 rounded-2xl text-white flex items-center justify-center bg-gradient-to-br from-sky-500 to-teal-500 [--gloss-shadow:rgb(14_165_233/0.9)]">
          <Cross className="w-6 h-6 drop-shadow" fill="currentColor" strokeWidth={0} />
        </div>
        <div>
          <div className="text-lg font-bold tracking-tight text-slate-900">MédiSuivi</div>
          <div className="text-xs text-slate-500">Suivi des patients</div>
        </div>
      </div>
      <nav ref={navRef} className="relative flex-1 px-3 pt-2 space-y-1">
        {pill && <span className="nav-pill" aria-hidden="true" style={{ transform: `translateY(${pill.y}px)`, height: pill.h, left: 12, right: 12 }} />}
        {items.map(({ path: p, label, icon: Icon }, i) => (
          <button
            key={p}
            data-nav
            onClick={() => navigate(p)}
            aria-current={i === active ? 'page' : undefined}
            className={`relative z-[1] w-full flex items-center gap-3 px-4 py-3 rounded-[14px] text-[15px] font-medium transition-colors duration-300 ${
              i === active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900 hover:bg-white/30 dark:hover:bg-white/[0.05]'
            }`}
          >
            <Icon className={`w-5 h-5 transition-colors duration-300 ${i === active ? 'text-sky-600 dark:text-sky-300' : ''}`} />
            {label}
          </button>
        ))}
      </nav>
      <div className="p-3">
        <button
          type="button"
          onClick={(e) => setTheme(theme === 'dark' ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-[14px] text-[15px] font-medium text-slate-500 hover:text-slate-900 hover:bg-white/30 dark:hover:bg-white/[0.05] transition-colors"
          title={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          {theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
        </button>
      </div>
    </aside>
  )
}
