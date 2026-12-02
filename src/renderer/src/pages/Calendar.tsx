import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarClock, ShieldCheck, Hospital } from 'lucide-react'
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { CalendarItem } from '@shared/types'
import { Button, Card, CardHeader, EmptyState, IconButton, PageHeader } from '../components/ui'
import { useData } from '../lib/hooks'
import { navigate } from '../lib/router'
import { fmtDateLong, patientName, patientSub, toDateStr, todayStr } from '../lib/format'

const WEEKDAYS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.']

export default function Calendar(): React.JSX.Element {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState<string>(todayStr())

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  const from = toDateStr(gridStart)
  const to = toDateStr(gridEnd)
  const { data: items } = useData(() => window.api.getCalendar(from, to), [from, to])

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const it of items ?? []) {
      const list = map.get(it.date) ?? []
      list.push(it)
      map.set(it.date, list)
    }
    for (const list of map.values()) list.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
    return map
  }, [items])

  const days: Date[] = []
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d)
  const today = todayStr()
  const title = format(month, 'MMMM yyyy', { locale: fr })
  const selectedItems = byDay.get(selected) ?? []

  return (
    <div>
      <PageHeader
        title="Calendrier"
        subtitle="Rendez-vous et fins d’exemption"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setMonth(startOfMonth(new Date()))
                setSelected(todayStr())
              }}
            >
              Aujourd’hui
            </Button>
            <IconButton title="Mois précédent" onClick={() => setMonth((m) => addMonths(m, -1))} className="glass-card w-11 h-11 rounded-xl">
              <ChevronLeft className="w-5 h-5" />
            </IconButton>
            <IconButton title="Mois suivant" onClick={() => setMonth((m) => addMonths(m, 1))} className="glass-card w-11 h-11 rounded-xl">
              <ChevronRight className="w-5 h-5" />
            </IconButton>
          </div>
        }
      />

      <Card className="overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-900/[0.06] dark:border-white/[0.07]">
          <h2 className="text-lg font-semibold capitalize text-slate-800">{title}</h2>
          <div className="flex items-center gap-4 text-sm text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Rendez-vous
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Fin d’exemption
            </span>
          </div>
        </div>
        <div className="grid grid-cols-7 border-b border-slate-900/[0.06] dark:border-white/[0.07] bg-slate-50/60">
          {WEEKDAYS.map((w) => (
            <div key={w} className="px-3 py-2 text-sm font-medium text-slate-500">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const key = toDateStr(d)
            const list = byDay.get(key) ?? []
            const inMonth = isSameMonth(d, month)
            const isToday = key === today
            const isSel = key === selected
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={`relative flex flex-col items-stretch justify-start text-left min-h-[96px] p-2 border-b border-r border-slate-900/[0.06] dark:border-white/[0.07] [&:nth-child(7n)]:border-r-0 transition-colors ${
                  isSel ? 'bg-sky-50 ring-2 ring-inset ring-sky-400' : inMonth ? 'bg-surface/55 hover:bg-surface' : 'bg-slate-50/60 hover:bg-slate-100/60'
                }`}
              >
                <span
                  className={`self-start inline-flex w-7 h-7 items-center justify-center rounded-full text-sm tabular-nums ${
                    isToday ? 'bg-sky-600 text-white font-semibold' : inMonth ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  {d.getDate()}
                </span>
                <div className="mt-1 space-y-0.5">
                  {list.slice(0, 3).map((it) => (
                    <div
                      key={`${it.kind}-${it.event_id}`}
                      className={`truncate rounded-md px-1.5 py-0.5 text-xs font-medium ${it.kind === 'rdv' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-800'}`}
                    >
                      {it.kind === 'rdv' ? it.time : 'Fin'} {(it.patient_data.nom || '').toUpperCase()}
                    </div>
                  ))}
                  {list.length > 3 && <div className="text-xs text-slate-500 px-1.5">+ {list.length - 3} autre{list.length - 3 > 1 ? 's' : ''}</div>}
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title={capitalize(fmtDateLong(selected))} subtitle={selectedItems.length ? `${selectedItems.length} élément${selectedItems.length > 1 ? 's' : ''}` : undefined} />
        {selectedItems.length === 0 ? (
          <EmptyState text="Rien de prévu ce jour-là." />
        ) : (
          <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            {selectedItems.map((it) => (
              <li
                key={`${it.kind}-${it.event_id}`}
                className="flex items-center gap-4 px-5 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                onClick={() => navigate(`/patients/${it.patient_id}`)}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${it.kind === 'rdv' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}
                >
                  {it.kind === 'rdv' ? <CalendarClock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-800">
                    {patientName(it.patient_data)}
                    {patientSub(it.patient_data) && <span className="font-normal text-slate-500"> · {patientSub(it.patient_data)}</span>}
                  </div>
                  <div className="text-sm text-slate-500 flex items-center gap-1.5">
                    {it.kind === 'rdv' ? (
                      <>
                        Rendez-vous{it.hospital && <Hospital className="w-3.5 h-3.5 ml-1" />} {it.hospital ?? ''}
                      </>
                    ) : (
                      'Fin d’exemption'
                    )}
                    <span className="text-slate-400">· {it.motif}</span>
                  </div>
                </div>
                {it.time && <div className="text-lg font-semibold text-slate-700 tabular-nums">{it.time}</div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
