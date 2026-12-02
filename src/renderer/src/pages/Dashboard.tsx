import { Users, CalendarClock, CalendarDays, ShieldCheck, BellRing, Check, HardDriveDownload, Hospital, ChevronRight } from 'lucide-react'
import type { AlertItem, AppointmentItem, ExemptionItem } from '@shared/types'
import { Button, Card, CardHeader, EmptyState, PageHeader, Spinner } from '../components/ui'
import { useToast } from '../components/feedback'
import { useData } from '../lib/hooks'
import { CountUp } from '../lib/motion'
import { navigate } from '../lib/router'
import { daysUntil, fmtDate, fmtDateTime, fmtStamp, parseLocal, patientName, patientSub, relativeDay } from '../lib/format'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

export default function Dashboard(): React.JSX.Element {
  const { data } = useData(() => window.api.getDashboard())
  const toast = useToast()

  if (!data)
    return (
      <div className="p-10 flex justify-center">
        <Spinner />
      </div>
    )

  const today = format(new Date(), 'EEEE d MMMM yyyy', { locale: fr })

  return (
    <div>
      <PageHeader title="Tableau de bord" subtitle={today.charAt(0).toUpperCase() + today.slice(1)} />

      {data.backupOverdue && (
        <div className="mb-6 flex items-center gap-4 rounded-3xl border border-amber-200 bg-amber-50 backdrop-blur-xl px-5 py-4 shadow-[inset_0_1px_1px_var(--el)]">
          <HardDriveDownload className="w-6 h-6 text-amber-600 shrink-0" />
          <div className="flex-1 text-amber-900">
            {data.lastBackupAt ? (
              <>
                Dernière sauvegarde le <b>{fmtStamp(data.lastBackupAt)}</b>. Pensez à sauvegarder vos données sur une clé USB.
              </>
            ) : (
              <>Aucune sauvegarde n’a encore été faite. Pensez à sauvegarder vos données sur une clé USB.</>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/parametres/sauvegarde')}>
            Sauvegarder
          </Button>
        </div>
      )}

      {data.missed.length > 0 && (
        <Card className="mb-6 border-rose-200">
          <CardHeader
            title={`Alertes manquées (${data.missed.length})`}
            icon={<BellRing className="w-5 h-5 text-rose-500" />}
            subtitle="Ces rappels sont arrivés pendant que MédiSuivi était fermé."
            actions={
              data.missed.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    try {
                      await window.api.markAllAlertsSeen()
                      toast.success('Toutes les alertes sont marquées comme vues.')
                    } catch (e) {
                      toast.error(e)
                    }
                  }}
                >
                  Tout marquer comme vu
                </Button>
              )
            }
          />
          <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            {data.missed.map((a) => (
              <MissedRow key={a.id} a={a} />
            ))}
          </ul>
        </Card>
      )}

      <div className="stagger grid grid-cols-4 gap-4 mb-6">
        <Stat icon={<Users className="w-5 h-5" />} label="Patients actifs" value={data.stats.activePatients} hint="avec un dossier ouvert" tone="sky" onClick={() => navigate('/patients')} />
        <Stat icon={<CalendarDays className="w-5 h-5" />} label="RDV aujourd’hui" value={data.stats.rdvToday} tone={data.stats.rdvToday ? 'rose' : 'slate'} />
        <Stat icon={<CalendarClock className="w-5 h-5" />} label="RDV dans les 48 h" value={data.stats.rdv48h} tone={data.stats.rdv48h ? 'amber' : 'slate'} />
        <Stat icon={<ShieldCheck className="w-5 h-5" />} label="Exemptions en cours" value={data.stats.exemptionsActive} tone="teal" />
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-3 self-start">
          <CardHeader title="Rendez-vous à venir" icon={<CalendarClock className="w-5 h-5" />} subtitle="Les 7 prochains jours" />
          {data.upcoming.length === 0 ? (
            <EmptyState text="Aucun rendez-vous cette semaine." />
          ) : (
            <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {data.upcoming.map((r) => (
                <AppointmentRow key={r.event_id} r={r} />
              ))}
            </ul>
          )}
        </Card>
        <Card className="col-span-2 self-start">
          <CardHeader title="Exemptions en cours" icon={<ShieldCheck className="w-5 h-5" />} />
          {data.exemptions.length === 0 ? (
            <EmptyState text="Aucune exemption en cours." />
          ) : (
            <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {data.exemptions.map((x) => (
                <ExemptionRow key={x.event_id} x={x} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

const tones = {
  sky: 'from-sky-400 to-sky-600 [--gloss-shadow:rgb(2_132_199/0.8)]',
  rose: 'from-rose-400 to-rose-600 [--gloss-shadow:rgb(225_29_72/0.8)]',
  amber: 'from-amber-400 to-amber-500 [--gloss-shadow:rgb(217_119_6/0.8)]',
  teal: 'from-teal-400 to-teal-600 [--gloss-shadow:rgb(13_148_136/0.8)]',
  slate: 'from-slate-400 to-slate-500 [--gloss-shadow:rgb(71_85_105/0.6)] dark:from-[#5b6b82] dark:to-[#46546a]'
}

function Stat({
  icon,
  label,
  value,
  hint,
  tone,
  onClick
}: {
  icon: React.ReactNode
  label: string
  value: number
  hint?: string
  tone: keyof typeof tones
  onClick?: () => void
}): React.JSX.Element {
  return (
    <Card tilt={6} onClick={onClick} className={`p-5 ${onClick ? 'cursor-pointer' : ''}`}>
      <div>
        <div className={`gloss w-10 h-10 rounded-xl flex items-center justify-center text-white bg-gradient-to-br ${tones[tone]}`}>{icon}</div>
        <div className="mt-4 text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums text-slate-900">
          <CountUp value={value} />
        </div>
        <div className="text-slate-600 mt-0.5">{label}</div>
        {hint && <div className="text-xs text-slate-400 mt-0.5">{hint}</div>}
      </div>
    </Card>
  )
}

function AppointmentRow({ r }: { r: AppointmentItem }): React.JSX.Element {
  const at = parseLocal(r.appointment_at)
  const ms = at.getTime() - Date.now()
  const d = daysUntil(r.appointment_at)
  const urgent = d <= 0
  const soon = !urgent && ms <= 48 * 3600_000
  const sub = patientSub(r.patient_data)
  return (
    <li className="flex items-center gap-4 px-5 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors cursor-pointer" onClick={() => navigate(`/patients/${r.patient_id}`)}>
      <div
        className={`w-16 shrink-0 text-center rounded-2xl py-1.5 shadow-[inset_0_0_0_1px_var(--rim)] ${urgent ? 'bg-rose-50 text-rose-700' : soon ? 'bg-amber-50 text-amber-700' : 'bg-white/50 dark:bg-white/[0.05] text-slate-600'}`}
      >
        <div className="text-xs uppercase font-medium">{format(at, 'EEE', { locale: fr })}</div>
        <div className="text-lg font-semibold leading-tight tabular-nums">{r.appointment_at.slice(8, 10)}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-slate-800 truncate">
          {patientName(r.patient_data)}
          {sub && <span className="font-normal text-slate-500"> · {sub}</span>}
        </div>
        <div className="text-sm text-slate-500 truncate flex items-center gap-1.5">
          {r.hospital ? (
            <>
              <Hospital className="w-3.5 h-3.5 shrink-0" />
              {[r.hospital, r.service].filter(Boolean).join(' — ')}
            </>
          ) : (
            r.motif
          )}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className={`font-medium ${urgent ? 'text-rose-600' : soon ? 'text-amber-600' : 'text-slate-700'}`}>{relativeDay(r.appointment_at)}</div>
        <div className="text-sm text-slate-500 tabular-nums">{fmtDateTime(r.appointment_at)}</div>
      </div>
    </li>
  )
}

function ExemptionRow({ x }: { x: ExemptionItem }): React.JSX.Element {
  const d = daysUntil(x.exemption_end)
  const highlight = d <= 1
  return (
    <li
      className={`flex items-center gap-3 px-5 py-3.5 cursor-pointer ${highlight ? 'bg-amber-50/70 hover:bg-amber-50' : 'hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors'}`}
      onClick={() => navigate(`/patients/${x.patient_id}`)}
    >
      <div className="flex-1 min-w-0">
        <div className="font-medium text-slate-800 truncate">{patientName(x.patient_data)}</div>
        <div className="text-sm text-slate-500 truncate">{x.patient_data.grade || x.motif}</div>
      </div>
      <div className="text-right shrink-0">
        <div className={`text-sm font-medium ${highlight ? 'text-amber-700' : 'text-slate-600'}`}>
          {d === 1 ? 'Se termine demain' : d === 0 ? 'Se termine aujourd’hui' : `Fin ${relativeDay(x.exemption_end)}`}
        </div>
        <div className="text-sm text-slate-500 tabular-nums">jusqu’au {fmtDate(x.exemption_end)}</div>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-300" />
    </li>
  )
}

function MissedRow({ a }: { a: AlertItem }): React.JSX.Element {
  const toast = useToast()
  const what =
    a.type === 'exemption_end_1d'
      ? `Fin d’exemption le ${fmtDate(a.exemption_end)}`
      : `${a.type === 'rdv_48h' ? 'RDV dans 48 h' : 'RDV dans 24 h'} — ${fmtDateTime(a.appointment_at)}${a.hospital ? ` · ${a.hospital}` : ''}`
  return (
    <li className="flex items-center gap-4 px-5 py-3 hover:bg-rose-50/30 cursor-pointer" onClick={() => navigate(`/patients/${a.patient_id}`)}>
      <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="font-medium text-slate-800">
          {patientName(a.patient_data)}
          {a.patient_data.grade && <span className="font-normal text-slate-500"> · {a.patient_data.grade}</span>}
        </div>
        <div className="text-sm text-slate-600">{what}</div>
        <div className="text-xs text-slate-400">Prévue le {fmtStamp(a.due_at)}</div>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={async (e) => {
          e.stopPropagation()
          try {
            await window.api.markAlertSeen(a.id)
            toast.success('Alerte marquée comme vue.')
          } catch (err) {
            toast.error(err)
          }
        }}
      >
        <Check className="w-4 h-4" /> Marquer comme vu
      </Button>
    </li>
  )
}
