import { useMemo, useState } from 'react'
import { Plus, Search, Users, X, FileSpreadsheet } from 'lucide-react'
import type { PatientListItem } from '@shared/types'
import { Button, Card, EmptyState, Input, PageHeader, Select, Spinner, StatusBadge } from '../components/ui'
import PatientForm from '../components/PatientForm'
import { useToast } from '../components/feedback'
import { useData } from '../lib/hooks'
import { navigate } from '../lib/router'
import { fmtStamp, initials, patientName } from '../lib/format'

type Sort = 'name' | 'updated'

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export default function Patients(): React.JSX.Element {
  const { data: patients, loading } = useData(() => window.api.listPatients())
  const { data: statuses } = useData(() => window.api.listStatuses(true))
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [sort, setSort] = useState<Sort>('name')
  const [creating, setCreating] = useState(false)
  const toast = useToast()

  const filtered = useMemo(() => {
    if (!patients) return []
    const q = normalize(query.trim())
    const terms = q.split(/\s+/).filter(Boolean)
    let list = patients.filter((p) => {
      if (statusFilter === 'none' && p.status_id !== null) return false
      if (statusFilter && statusFilter !== 'none' && String(p.status_id) !== statusFilter) return false
      if (!terms.length) return true
      const hay = normalize(`${p.data.nom || ''} ${p.data.prenom || ''} ${p.data.matricule || ''}`)
      return terms.every((t) => hay.includes(t))
    })
    list = [...list].sort((a, b) =>
      sort === 'name'
        ? patientName(a.data).localeCompare(patientName(b.data), 'fr')
        : b.last_activity.localeCompare(a.last_activity)
    )
    return list
  }, [patients, query, statusFilter, sort])

  return (
    <div>
      <PageHeader
        title="Patients"
        subtitle={patients ? `${patients.length} patient${patients.length > 1 ? 's' : ''} enregistré${patients.length > 1 ? 's' : ''}` : undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/parametres/excel')}>
              <FileSpreadsheet className="w-5 h-5" /> Import / export Excel
            </Button>
            <Button onClick={() => setCreating(true)}>
              <Plus className="w-5 h-5" /> Nouveau patient
            </Button>
          </>
        }
      />

      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher par nom, prénom ou matricule…" className="pl-11 pr-10" />
          {query && (
            <button className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" onClick={() => setQuery('')} title="Effacer">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="w-56 shrink-0">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tous les statuts</option>
          {statuses?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
          <option value="none">Sans dossier</option>
        </Select>
        </div>
        <div className="w-56 shrink-0">
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="name">Trier par nom</option>
          <option value="updated">Dernière mise à jour</option>
        </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading && !patients ? (
          <div className="p-10 flex justify-center">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="w-10 h-10" />}
            text={patients?.length ? 'Aucun patient ne correspond à votre recherche.' : 'Aucun patient pour le moment. Ajoutez votre premier patient.'}
            action={
              !patients?.length && (
                <Button onClick={() => setCreating(true)}>
                  <Plus className="w-5 h-5" /> Nouveau patient
                </Button>
              )
            }
          />
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="text-sm text-slate-500 border-b border-slate-900/[0.06] dark:border-white/[0.07] bg-slate-50/60">
                <th className="font-medium px-5 py-3">Patient</th>
                <th className="font-medium px-3 py-3">Grade</th>
                <th className="font-medium px-3 py-3">Matricule</th>
                <th className="font-medium px-3 py-3">Statut actuel</th>
                <th className="font-medium px-5 py-3 text-right">Mis à jour</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {filtered.map((p) => (
                <PatientRow key={p.id} p={p} />
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <PatientForm
        open={creating}
        patient={null}
        onClose={() => setCreating(false)}
        onSaved={(p) => {
          setCreating(false)
          toast.success('Patient ajouté.')
          navigate(`/patients/${p.id}`)
        }}
      />
    </div>
  )
}

function PatientRow({ p }: { p: PatientListItem }): React.JSX.Element {
  return (
    <tr className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors cursor-pointer" onClick={() => navigate(`/patients/${p.id}`)}>
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-sm font-semibold shrink-0">{initials(p.data)}</div>
          <span className="font-medium text-slate-800">{patientName(p.data)}</span>
        </div>
      </td>
      <td className="px-3 py-3 text-slate-600">{p.data.grade || '—'}</td>
      <td className="px-3 py-3 text-slate-600 tabular-nums">{p.data.matricule || '—'}</td>
      <td className="px-3 py-3">
        {p.status_label && p.status_color ? (
          <div className="flex items-center gap-2">
            <StatusBadge label={p.status_label} color={p.status_color} size="sm" />
            {p.open_episodes === 0 && <span className="text-xs text-slate-400">clôturé</span>}
          </div>
        ) : (
          <span className="text-sm text-slate-400">Aucun dossier</span>
        )}
      </td>
      <td className="px-5 py-3 text-right text-sm text-slate-500 tabular-nums">{fmtStamp(p.last_activity)}</td>
    </tr>
  )
}
