import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { AlertItem } from '@shared/types'
import { dueAlerts, markFired, markSeen, syncAlerts } from './alerts'
import { onDataChanged } from './events-bus'
import { parseLocal } from './repo/validate'
import { displayName } from './repo/patients'

const INTERVAL = 60_000
/** An alert shown more than this late is considered "missed" (PC asleep, app closed…). */
const LATE_TOLERANCE = 15 * 60_000

let startedAt = Date.now()
let timer: NodeJS.Timeout | null = null
let iconPath: string | undefined
let getWindow: () => BrowserWindow | null = () => null
let showWindow: (path?: string) => void = () => {}
/** Keep references so click handlers survive garbage collection. */
const live: Notification[] = []

function keep(n: Notification): void {
  live.push(n)
  if (live.length > 50) live.shift()
}

export function alertTexts(a: AlertItem): { title: string; body: string } {
  const who = [a.patient_data.grade, displayName(a.patient_data)].filter(Boolean).join(' ')
  if (a.type === 'exemption_end_1d') {
    const end = a.exemption_end ? format(parseLocal(a.exemption_end), 'EEEE d MMMM', { locale: fr }) : ''
    return { title: 'Fin d’exemption demain', body: `${who}\nFin de l’exemption le ${end}.` }
  }
  const when = a.appointment_at ? format(parseLocal(a.appointment_at), "EEEE d MMMM 'à' HH:mm", { locale: fr }) : ''
  const where = [a.hospital, a.service].filter(Boolean).join(' — ')
  return {
    title: a.type === 'rdv_48h' ? 'Rendez-vous dans 48 h' : 'Rendez-vous demain',
    body: `${who}\n${when}${where ? `\n${where}` : ''}`
  }
}

function notify(title: string, body: string, onClick: () => void): void {
  if (!Notification.isSupported()) return
  const n = new Notification({ title, body, icon: iconPath, silent: false })
  n.on('click', onClick)
  n.show()
  keep(n)
}

/** One scheduler pass: reconcile alerts, then show the ones that are due. */
export function runScheduler(): void {
  try {
    syncAlerts()
    const now = Date.now()
    const due = dueAlerts(now)
    if (!due.length) return
    const missed = due.filter((a) => a.due_at < startedAt || now - a.due_at > LATE_TOLERANCE)
    const onTime = due.filter((a) => !missed.includes(a))

    markFired(
      onTime.map((a) => a.id),
      false,
      now
    )
    markFired(
      missed.map((a) => a.id),
      true,
      now
    )

    console.log(`[rappels] ${onTime.length} à l'heure, ${missed.length} manquée(s)`)
    for (const a of onTime) {
      const { title, body } = alertTexts(a)
      notify(title, body, () => {
        markSeen(a.id)
        showWindow(`/patients/${a.patient_id}`)
      })
    }
    if (missed.length === 1) {
      const a = missed[0]
      const { title, body } = alertTexts(a)
      notify(`Alerte manquée — ${title}`, body, () => showWindow(`/patients/${a.patient_id}`))
    } else if (missed.length > 1) {
      notify(`${missed.length} alertes manquées`, 'Ouvrez MédiSuivi pour les consulter sur le tableau de bord.', () => showWindow('/'))
    }
    getWindow()?.webContents.send('data-changed')
  } catch (err) {
    console.error('[scheduler]', err)
  }
}

export function startScheduler(opts: {
  icon?: string
  getWindow: () => BrowserWindow | null
  showWindow: (path?: string) => void
}): void {
  startedAt = Date.now()
  iconPath = opts.icon
  getWindow = opts.getWindow
  showWindow = opts.showWindow
  runScheduler()
  timer = setInterval(runScheduler, INTERVAL)
  powerMonitor.on('resume', () => setTimeout(runScheduler, 5000))
  powerMonitor.on('unlock-screen', runScheduler)
  // Any data change (new RDV, edit, deletion, restore…) recomputes alerts right away.
  let pending: NodeJS.Timeout | null = null
  onDataChanged(() => {
    if (pending) return
    pending = setTimeout(() => {
      pending = null
      runScheduler()
    }, 300)
  })
}

export function stopScheduler(): void {
  if (timer) clearInterval(timer)
  timer = null
}
