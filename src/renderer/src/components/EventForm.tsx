import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, ShieldCheck, CheckCircle2 } from 'lucide-react'
import type { EventInput, Status, TimelineEvent } from '@shared/types'
import { Button, FormRow, Input, Modal, Select, Textarea } from './ui'
import { todayStr } from '../lib/format'

export type EventFormMode =
  | { type: 'new-episode'; patientId: number }
  | { type: 'add-event'; episodeId: number; motif: string }
  | { type: 'edit-event'; event: TimelineEvent; motif: string }

interface FormState {
  motif: string
  status_id: number | ''
  event_date: string
  rdv_date: string
  rdv_time: string
  hospital: string
  service: string
  exemption_start: string
  exemption_end: string
  notes: string
}

const empty = (): FormState => ({
  motif: '',
  status_id: '',
  event_date: todayStr(),
  rdv_date: '',
  rdv_time: '',
  hospital: '',
  service: '',
  exemption_start: todayStr(),
  exemption_end: '',
  notes: ''
})

/**
 * "Nouveau dossier" / "Changer le statut" / edit an event.
 * The form adapts to the kind of the selected status.
 */
export default function EventForm({
  mode,
  onClose,
  onSaved
}: {
  mode: EventFormMode | null
  onClose: () => void
  onSaved: (msg: string) => void
}): React.JSX.Element {
  const [statuses, setStatuses] = useState<Status[]>([])
  const [form, setForm] = useState<FormState>(empty())
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [hospitals, setHospitals] = useState<string[]>([])

  useEffect(() => {
    if (!mode) return
    setError(null)
    window.api.listHospitalSuggestions().then(setHospitals).catch(() => setHospitals([]))
    window.api.listStatuses(true).then((all) => {
      const editingId = mode.type === 'edit-event' ? mode.event.status_id : null
      const usable = all.filter((s) => s.active || s.id === editingId)
      setStatuses(usable)
      const f = empty()
      if (mode.type === 'edit-event') {
        const ev = mode.event
        f.status_id = ev.status_id
        f.event_date = ev.event_date
        f.rdv_date = ev.appointment_at?.split('T')[0] ?? ''
        f.rdv_time = ev.appointment_at?.split('T')[1] ?? ''
        f.hospital = ev.hospital ?? ''
        f.service = ev.service ?? ''
        f.exemption_start = ev.exemption_start ?? todayStr()
        f.exemption_end = ev.exemption_end ?? ''
        f.notes = ev.notes ?? ''
        f.motif = mode.motif
      } else if (mode.type === 'new-episode') {
        // Default first status: the locked default one ("Consulté").
        const def = usable.find((s) => s.locked) ?? usable[0]
        f.status_id = def?.id ?? ''
      } else {
        f.motif = mode.motif
      }
      setForm(f)
    })
  }, [mode])

  const status = useMemo(() => statuses.find((s) => s.id === form.status_id), [statuses, form.status_id])
  const set = <K extends keyof FormState>(k: K, v: FormState[K]): void => setForm((f) => ({ ...f, [k]: v }))

  const save = async (): Promise<void> => {
    if (!mode) return
    setError(null)
    if (mode.type === 'new-episode' && !form.motif.trim()) return setError('Indiquez le motif du dossier.')
    if (!form.status_id) return setError('Choisissez un statut.')
    if (status?.kind === 'appointment' && (!form.rdv_date || !form.rdv_time))
      return setError('Indiquez la date et l’heure du rendez-vous.')
    if (status?.kind === 'exemption') {
      if (!form.exemption_start || !form.exemption_end) return setError('Indiquez les dates de début et de fin de l’exemption.')
      if (form.exemption_end < form.exemption_start) return setError('La fin de l’exemption doit être après le début.')
    }
    const input: EventInput = {
      status_id: Number(form.status_id),
      event_date: form.event_date,
      appointment_at: status?.kind === 'appointment' ? `${form.rdv_date}T${form.rdv_time}` : null,
      hospital: form.hospital,
      service: form.service,
      exemption_start: form.exemption_start,
      exemption_end: form.exemption_end,
      notes: form.notes
    }
    setSaving(true)
    try {
      if (mode.type === 'new-episode') {
        await window.api.createEpisode(mode.patientId, form.motif, input)
        onSaved('Dossier créé.')
      } else if (mode.type === 'add-event') {
        await window.api.addEvent(mode.episodeId, input)
        onSaved(status?.kind === 'final' ? 'Statut enregistré. Le dossier est clôturé.' : 'Statut enregistré.')
      } else {
        await window.api.updateEvent(mode.event.id, input)
        onSaved('Modification enregistrée.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  const title = !mode
    ? ''
    : mode.type === 'new-episode'
      ? 'Nouveau dossier'
      : mode.type === 'add-event'
        ? 'Changer le statut'
        : 'Modifier ce statut'

  return (
    <Modal
      open={!!mode}
      title={title}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        {mode?.type === 'new-episode' ? (
          <FormRow label="Motif" required hint="La raison de l’orientation (ex. : douleur au genou).">
            <Input autoFocus value={form.motif} onChange={(e) => set('motif', e.target.value)} />
          </FormRow>
        ) : (
          mode && (
            <div className="text-sm text-slate-500">
              Dossier : <span className="font-medium text-slate-700">{form.motif}</span>
            </div>
          )
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormRow label="Statut" required>
            <Select value={form.status_id} onChange={(e) => set('status_id', e.target.value ? Number(e.target.value) : '')} autoFocus={mode?.type !== 'new-episode'}>
              <option value="">— Choisir —</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                  {!s.active ? ' (masqué)' : ''}
                </option>
              ))}
            </Select>
          </FormRow>
          <FormRow label="Date du statut">
            <Input type="date" value={form.event_date} onChange={(e) => set('event_date', e.target.value)} />
          </FormRow>
        </div>

        {status?.kind === 'appointment' && (
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-4">
            <div className="flex items-center gap-2 text-indigo-700 font-medium">
              <CalendarClock className="w-5 h-5" /> Rendez-vous
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormRow label="Date du rendez-vous" required>
                <Input type="date" value={form.rdv_date} onChange={(e) => set('rdv_date', e.target.value)} />
              </FormRow>
              <FormRow label="Heure" required>
                <Input type="time" value={form.rdv_time} onChange={(e) => set('rdv_time', e.target.value)} />
              </FormRow>
              <FormRow label="Hôpital">
                <Input list="hospital-suggestions" value={form.hospital} onChange={(e) => set('hospital', e.target.value)} />
              </FormRow>
              <FormRow label="Service">
                <Input value={form.service} onChange={(e) => set('service', e.target.value)} placeholder="Ex. : Orthopédie" />
              </FormRow>
            </div>
            <datalist id="hospital-suggestions">
              {hospitals.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
            <p className="text-sm text-indigo-700/80">Rappels automatiques 48 h et 24 h avant le rendez-vous.</p>
          </div>
        )}

        {status?.kind === 'exemption' && (
          <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4 space-y-4">
            <div className="flex items-center gap-2 text-amber-700 font-medium">
              <ShieldCheck className="w-5 h-5" /> Exemption / repos
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormRow label="Début" required>
                <Input type="date" value={form.exemption_start} onChange={(e) => set('exemption_start', e.target.value)} />
              </FormRow>
              <FormRow label="Fin" required>
                <Input type="date" value={form.exemption_end} min={form.exemption_start} onChange={(e) => set('exemption_end', e.target.value)} />
              </FormRow>
            </div>
            <p className="text-sm text-amber-700/80">Rappel automatique la veille de la fin, à 08:00.</p>
          </div>
        )}

        {status?.kind === 'final' && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">
            <CheckCircle2 className="w-5 h-5" /> Ce statut clôture le dossier.
          </div>
        )}

        <FormRow label="Notes">
          <Textarea rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Observations, consignes…" />
        </FormRow>

        {error && <div className="rounded-xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</div>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
