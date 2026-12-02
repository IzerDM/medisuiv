import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, EyeOff, Eye, Lock, Trash2, Tags, Check } from 'lucide-react'
import type { Status, StatusInput, StatusKind } from '@shared/types'
import { Button, Card, CardHeader, FormRow, IconButton, Input, Modal, Select, Spinner, StatusBadge } from '../../components/ui'
import { useConfirm, useToast } from '../../components/feedback'
import { useData } from '../../lib/hooks'
import { PALETTE, STATUS_KIND_HINTS, STATUS_KIND_LABELS } from '../../lib/labels'

export default function StatusesManager(): React.JSX.Element {
  const { data: statuses, reload } = useData(() => window.api.listStatuses(true))
  const [editing, setEditing] = useState<Status | 'new' | null>(null)
  const toast = useToast()
  const confirm = useConfirm()

  const act = async (fn: () => Promise<unknown>, ok?: string): Promise<void> => {
    try {
      await fn()
      if (ok) toast.success(ok)
      await reload()
    } catch (e) {
      toast.error(e)
    }
  }

  const remove = async (s: Status): Promise<void> => {
    const yes = await confirm({
      title: 'Supprimer ce statut ?',
      message: (
        <>
          Le statut <b>« {s.label} »</b> n’est utilisé dans aucun historique. Il sera supprimé définitivement.
        </>
      ),
      confirmLabel: 'Supprimer',
      danger: true
    })
    if (yes) await act(() => window.api.deleteStatus(s.id), 'Statut supprimé.')
  }

  return (
    <Card>
      <CardHeader
        title="Statuts"
        icon={<Tags className="w-5 h-5" />}
        subtitle="Les étapes du parcours d’un dossier, dans l’ordre proposé."
        actions={
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus className="w-4 h-4" /> Ajouter un statut
          </Button>
        }
      />
      {!statuses ? (
        <div className="p-8 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
          {statuses.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-4 px-5 py-3 ${s.active ? '' : 'bg-slate-50/70'}`}>
              <div className="flex flex-col">
                <IconButton title="Monter" className="w-7 h-6" disabled={i === 0} onClick={() => act(() => window.api.moveStatus(s.id, -1))}>
                  <ArrowUp className="w-4 h-4" />
                </IconButton>
                <IconButton
                  title="Descendre"
                  className="w-7 h-6"
                  disabled={i === statuses.length - 1}
                  onClick={() => act(() => window.api.moveStatus(s.id, 1))}
                >
                  <ArrowDown className="w-4 h-4" />
                </IconButton>
              </div>
              <div className={`flex-1 min-w-0 ${s.active ? '' : 'opacity-50'}`}>
                <div className="flex items-center gap-2">
                  <StatusBadge label={s.label} color={s.color} />
                  {s.locked && <Lock className="w-3.5 h-3.5 text-slate-400" aria-label="Statut par défaut" />}
                </div>
                <div className="text-sm text-slate-500 mt-1">
                  {STATUS_KIND_LABELS[s.kind]}
                  {s.usage_count > 0 && ` · utilisé ${s.usage_count} fois`}
                  {!s.active && ' · Masqué'}
                </div>
              </div>
              <IconButton title="Modifier" onClick={() => setEditing(s)}>
                <Pencil className="w-4 h-4" />
              </IconButton>
              <IconButton
                title={s.locked ? 'Statut par défaut' : s.active ? 'Masquer' : 'Réactiver'}
                disabled={s.locked}
                onClick={() => act(() => window.api.setStatusActive(s.id, !s.active), s.active ? 'Statut masqué.' : 'Statut réactivé.')}
              >
                {s.active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </IconButton>
              <IconButton
                title={s.usage_count > 0 ? 'Utilisé dans des historiques : il peut seulement être masqué' : 'Supprimer'}
                disabled={s.locked || s.usage_count > 0}
                className="hover:text-rose-600"
                onClick={() => remove(s)}
              >
                <Trash2 className="w-4 h-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <StatusEditor
        status={editing}
        onClose={() => setEditing(null)}
        onSaved={async (msg) => {
          setEditing(null)
          toast.success(msg)
          await reload()
        }}
      />
    </Card>
  )
}

function StatusEditor({
  status,
  onClose,
  onSaved
}: {
  status: Status | 'new' | null
  onClose: () => void
  onSaved: (msg: string) => void
}): React.JSX.Element {
  const isNew = status === 'new'
  const s = status && status !== 'new' ? status : null
  const [form, setForm] = useState<StatusInput>({ label: '', color: PALETTE[1].color, kind: 'normal' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [last, setLast] = useState<typeof status>(null)

  if (status !== last) {
    setLast(status)
    setError(null)
    setForm(s ? { label: s.label, color: s.color, kind: s.kind } : { label: '', color: PALETTE[1].color, kind: 'normal' })
  }

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      if (isNew) await window.api.createStatus(form)
      else if (s) await window.api.updateStatus(s.id, form)
      onSaved(isNew ? 'Statut ajouté.' : 'Statut enregistré.')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={status !== null}
      title={isNew ? 'Nouveau statut' : 'Modifier le statut'}
      onClose={onClose}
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
        <FormRow label="Nom du statut" required>
          <Input autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Ex. : Convalescence" />
        </FormRow>
        <FormRow label="Type" hint={s?.locked ? 'Statut par défaut : son type ne peut pas changer.' : STATUS_KIND_HINTS[form.kind]}>
          <Select value={form.kind} disabled={s?.locked} onChange={(e) => setForm({ ...form, kind: e.target.value as StatusKind })}>
            {(Object.keys(STATUS_KIND_LABELS) as StatusKind[]).map((k) => (
              <option key={k} value={k}>
                {STATUS_KIND_LABELS[k]}
              </option>
            ))}
          </Select>
        </FormRow>
        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">Couleur</span>
          <div className="flex flex-wrap gap-2">
            {PALETTE.map((p) => (
              <button
                key={p.color}
                type="button"
                title={p.name}
                onClick={() => setForm({ ...form, color: p.color })}
                className={`w-9 h-9 rounded-full flex items-center justify-center ring-offset-2 transition ${form.color === p.color ? 'ring-2 ring-slate-400' : ''}`}
                style={{ backgroundColor: p.color }}
              >
                {form.color === p.color && <Check className="w-4 h-4 text-white" />}
              </button>
            ))}
          </div>
          <div className="mt-3">
            Aperçu : <StatusBadge label={form.label || 'Statut'} color={form.color} />
          </div>
        </div>
        {error && <div className="rounded-xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</div>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
