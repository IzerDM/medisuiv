import { useState } from 'react'
import { ArrowLeft, CalendarClock, FolderOpen, FolderPlus, Pencil, RefreshCw, ShieldCheck, Trash2, Hospital, StickyNote, MoreHorizontal, Lock } from 'lucide-react'
import type { Episode, Field, TimelineEvent } from '@shared/types'
import { Button, Card, EmptyState, IconButton, Input, Modal, PageHeader, Spinner, StatusBadge, FormRow } from '../components/ui'
import PatientForm from '../components/PatientForm'
import EventForm, { type EventFormMode } from '../components/EventForm'
import { useConfirm, useToast } from '../components/feedback'
import { useData } from '../lib/hooks'
import { navigate } from '../lib/router'
import { fmtDate, fmtDateTime, initials, patientName, relativeDay, daysUntil } from '../lib/format'

export default function PatientPage({ id }: { id: number }): React.JSX.Element {
  const { data, error, reload } = useData(() => window.api.getPatient(id), [id])
  const { data: fields } = useData(() => window.api.listFields())
  const [editing, setEditing] = useState(false)
  const [eventMode, setEventMode] = useState<EventFormMode | null>(null)
  const toast = useToast()
  const confirm = useConfirm()

  if (error)
    return (
      <div>
        <BackLink />
        <Card>
          <EmptyState text="Ce patient est introuvable (il a peut-être été supprimé)." />
        </Card>
      </div>
    )
  if (!data)
    return (
      <div className="p-10 flex justify-center">
        <Spinner />
      </div>
    )

  const { patient, episodes } = data
  const name = patientName(patient.data)

  const removePatient = async (): Promise<void> => {
    const yes = await confirm({
      title: 'Supprimer ce patient ?',
      message: (
        <>
          <b>{name}</b> et tous ses dossiers seront déplacés dans la <b>Corbeille</b>. Ses rappels en attente seront annulés.
          <br />
          Vous pourrez le restaurer depuis la Corbeille.
        </>
      ),
      confirmLabel: 'Déplacer dans la corbeille',
      danger: true
    })
    if (!yes) return
    try {
      await window.api.deletePatient(patient.id)
      toast.success('Patient déplacé dans la corbeille.')
      navigate('/patients')
    } catch (e) {
      toast.error(e)
    }
  }

  const otherFields = (fields ?? []).filter((f) => !['nom', 'prenom'].includes(f.key))

  return (
    <div>
      <BackLink />
      <Card className="p-6 mb-8">
        <div className="flex items-start gap-5">
          <div className="w-16 h-16 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center text-xl font-semibold shrink-0">{initials(patient.data)}</div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{name}</h1>
            <dl className="mt-4 grid grid-cols-3 gap-x-8 gap-y-3">
              {otherFields.map((f) => (
                <FieldValue key={f.id} field={f} value={patient.data[f.key]} />
              ))}
            </dl>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="w-4 h-4" /> Modifier
            </Button>
            <Button variant="danger-ghost" onClick={removePatient}>
              <Trash2 className="w-4 h-4" /> Supprimer
            </Button>
          </div>
        </div>
      </Card>

      <PageHeader
        title="Dossiers"
        subtitle="Chaque orientation vers l’hôpital, avec l’historique de ses statuts."
        actions={
          <Button onClick={() => setEventMode({ type: 'new-episode', patientId: patient.id })}>
            <FolderPlus className="w-5 h-5" /> Nouveau dossier
          </Button>
        }
      />

      {episodes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="w-10 h-10" />}
            text="Aucun dossier pour ce patient. Créez-en un lors de sa prochaine orientation."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {episodes.map((ep) => (
            <EpisodeCard key={ep.id} episode={ep} onChangeStatus={() => setEventMode({ type: 'add-event', episodeId: ep.id, motif: ep.motif })} onEditEvent={(ev) => setEventMode({ type: 'edit-event', event: ev, motif: ep.motif })} onChanged={reload} />
          ))}
        </div>
      )}

      <PatientForm
        open={editing}
        patient={patient}
        onClose={() => setEditing(false)}
        onSaved={async () => {
          setEditing(false)
          toast.success('Patient enregistré.')
          await reload()
        }}
      />
      <EventForm
        mode={eventMode}
        onClose={() => setEventMode(null)}
        onSaved={async (msg) => {
          setEventMode(null)
          toast.success(msg)
          await reload()
        }}
      />
    </div>
  )
}

function BackLink(): React.JSX.Element {
  return (
    <button onClick={() => navigate('/patients')} className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-4">
      <ArrowLeft className="w-4 h-4" /> Tous les patients
    </button>
  )
}

function FieldValue({ field, value }: { field: Field; value: string | undefined }): React.JSX.Element {
  const display = !value ? '—' : field.type === 'date' ? fmtDate(value) : value
  return (
    <div className="min-w-0">
      <dt className="text-sm text-slate-500">{field.label}</dt>
      <dd className="font-medium text-slate-800 truncate">{display}</dd>
    </div>
  )
}

function EpisodeCard({
  episode,
  onChangeStatus,
  onEditEvent,
  onChanged
}: {
  episode: Episode
  onChangeStatus: () => void
  onEditEvent: (ev: TimelineEvent) => void
  onChanged: () => Promise<void>
}): React.JSX.Element {
  const toast = useToast()
  const confirm = useConfirm()
  const [menu, setMenu] = useState(false)
  const [motifOpen, setMotifOpen] = useState(false)
  const [motif, setMotif] = useState(episode.motif)
  const current = episode.events[0]
  const closed = !!episode.closed_at

  const removeEpisode = async (): Promise<void> => {
    setMenu(false)
    const yes = await confirm({
      title: 'Supprimer ce dossier ?',
      message: (
        <>
          Le dossier <b>« {episode.motif} »</b> sera déplacé dans la <b>Corbeille</b> et ses rappels en attente seront annulés.
        </>
      ),
      confirmLabel: 'Déplacer dans la corbeille',
      danger: true
    })
    if (!yes) return
    try {
      await window.api.deleteEpisode(episode.id)
      toast.success('Dossier déplacé dans la corbeille.')
      await onChanged()
    } catch (e) {
      toast.error(e)
    }
  }

  const removeEvent = async (ev: TimelineEvent): Promise<void> => {
    const yes = await confirm({
      title: 'Supprimer ce statut de l’historique ?',
      message: (
        <>
          Le statut <b>« {ev.status_label} »</b> du {fmtDate(ev.event_date)} sera supprimé définitivement de l’historique de ce dossier.
        </>
      ),
      confirmLabel: 'Supprimer',
      danger: true
    })
    if (!yes) return
    try {
      await window.api.deleteEvent(ev.id)
      toast.success('Statut supprimé de l’historique.')
      await onChanged()
    } catch (e) {
      toast.error(e)
    }
  }

  const saveMotif = async (): Promise<void> => {
    try {
      await window.api.updateEpisodeMotif(episode.id, motif)
      setMotifOpen(false)
      toast.success('Motif enregistré.')
      await onChanged()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <Card className={closed ? 'bg-slate-50/50' : ''}>
      <div className="flex items-center gap-4 px-6 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.07]">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-lg font-semibold text-slate-900">{episode.motif}</h3>
            {current && <StatusBadge label={current.status_label} color={current.status_color} />}
            {closed && (
              <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                <Lock className="w-3.5 h-3.5" /> Clôturé le {fmtDate(episode.closed_at)}
              </span>
            )}
          </div>
          <div className="text-sm text-slate-500 mt-0.5">Ouvert le {fmtDate(episode.opened_at)}</div>
        </div>
        <Button variant={closed ? 'secondary' : 'primary'} size="sm" onClick={onChangeStatus}>
          <RefreshCw className="w-4 h-4" /> {closed ? 'Rouvrir / changer le statut' : 'Changer le statut'}
        </Button>
        <div className="relative">
          <IconButton title="Plus d’actions" onClick={() => setMenu((m) => !m)}>
            <MoreHorizontal className="w-5 h-5" />
          </IconButton>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
              <div className="absolute right-0 top-10 z-20 w-56 rounded-xl glass-strong animate-pop-in py-1">
                <button
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-slate-50"
                  onClick={() => {
                    setMenu(false)
                    setMotif(episode.motif)
                    setMotifOpen(true)
                  }}
                >
                  <Pencil className="w-4 h-4 text-slate-500" /> Modifier le motif
                </button>
                <button className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-rose-600 hover:bg-rose-50" onClick={removeEpisode}>
                  <Trash2 className="w-4 h-4" /> Supprimer le dossier
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <ol className="px-6 py-5">
        {episode.events.map((ev, i) => (
          <li key={ev.id} className="relative flex gap-4 group">
            <div className="flex flex-col items-center">
              <span className="w-3.5 h-3.5 mt-1.5 rounded-full ring-4 ring-surface shrink-0" style={{ backgroundColor: ev.status_color }} />
              {i < episode.events.length - 1 && <span className="w-px flex-1 bg-slate-200 my-1" />}
            </div>
            <div className="flex-1 pb-5 min-w-0">
              <div className="flex items-center gap-3">
                <span className="font-medium text-slate-800">{ev.status_label}</span>
                <span className="text-sm text-slate-500">{fmtDate(ev.event_date)}</span>
                <div className="ml-auto flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <IconButton title="Modifier" onClick={() => onEditEvent(ev)}>
                    <Pencil className="w-4 h-4" />
                  </IconButton>
                  <IconButton title="Supprimer" className="hover:text-rose-600" disabled={episode.events.length <= 1} onClick={() => removeEvent(ev)}>
                    <Trash2 className="w-4 h-4" />
                  </IconButton>
                </div>
              </div>
              <EventDetails ev={ev} isCurrent={i === 0 && !closed} />
            </div>
          </li>
        ))}
      </ol>

      <Modal
        open={motifOpen}
        title="Modifier le motif"
        onClose={() => setMotifOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMotifOpen(false)}>
              Annuler
            </Button>
            <Button onClick={saveMotif}>Enregistrer</Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void saveMotif()
          }}
        >
          <FormRow label="Motif" required>
            <Input autoFocus value={motif} onChange={(e) => setMotif(e.target.value)} />
          </FormRow>
        </form>
      </Modal>
    </Card>
  )
}

function EventDetails({ ev, isCurrent }: { ev: TimelineEvent; isCurrent: boolean }): React.JSX.Element | null {
  const rows: React.JSX.Element[] = []
  if (ev.status_kind === 'appointment' && ev.appointment_at) {
    const d = daysUntil(ev.appointment_at)
    const future = d >= 0
    rows.push(
      <div key="rdv" className="flex items-center gap-2 text-slate-700">
        <CalendarClock className="w-4 h-4 text-indigo-500" />
        <span>
          Rendez-vous le <b>{fmtDateTime(ev.appointment_at)}</b>
          {isCurrent && future && <span className={`ml-2 text-sm ${d <= 1 ? 'text-amber-600' : 'text-slate-500'}`}>({relativeDay(ev.appointment_at)})</span>}
        </span>
      </div>
    )
    if (ev.hospital || ev.service)
      rows.push(
        <div key="hosp" className="flex items-center gap-2 text-slate-600">
          <Hospital className="w-4 h-4 text-slate-400" />
          {[ev.hospital, ev.service].filter(Boolean).join(' — ')}
        </div>
      )
  }
  if (ev.status_kind === 'exemption' && ev.exemption_start && ev.exemption_end) {
    const d = daysUntil(ev.exemption_end)
    rows.push(
      <div key="exo" className="flex items-center gap-2 text-slate-700">
        <ShieldCheck className="w-4 h-4 text-amber-500" />
        <span>
          Exempté du <b>{fmtDate(ev.exemption_start)}</b> au <b>{fmtDate(ev.exemption_end)}</b>
          {isCurrent && d >= 0 && <span className={`ml-2 text-sm ${d <= 1 ? 'text-amber-600' : 'text-slate-500'}`}>(fin {relativeDay(ev.exemption_end)})</span>}
        </span>
      </div>
    )
  }
  if (ev.notes)
    rows.push(
      <div key="notes" className="flex items-start gap-2 text-slate-600">
        <StickyNote className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
        <span className="whitespace-pre-wrap">{ev.notes}</span>
      </div>
    )
  if (!rows.length) return null
  return <div className="mt-1.5 space-y-1 text-[15px]">{rows}</div>
}
