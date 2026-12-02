import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, EyeOff, Eye, Lock, ListChecks } from 'lucide-react'
import type { Field, FieldInput, FieldType } from '@shared/types'
import { Button, Card, CardHeader, Checkbox, FormRow, IconButton, Input, Modal, Select, Textarea, Spinner } from '../../components/ui'
import { useConfirm, useToast } from '../../components/feedback'
import { useData } from '../../lib/hooks'
import { FIELD_TYPE_LABELS } from '../../lib/labels'

export default function FieldsManager(): React.JSX.Element {
  const { data: fields, reload } = useData(() => window.api.listFields(true))
  const [editing, setEditing] = useState<Field | 'new' | null>(null)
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

  const toggleActive = async (f: Field): Promise<void> => {
    if (f.active) {
      const yes = await confirm({
        title: 'Retirer ce champ ?',
        message: (
          <>
            Le champ <b>« {f.label} »</b> ne sera plus affiché ni demandé. <br />
            Les données déjà saisies sont <b>conservées</b> : vous pourrez le réactiver à tout moment.
          </>
        ),
        confirmLabel: 'Retirer'
      })
      if (!yes) return
    }
    await act(() => window.api.setFieldActive(f.id, !f.active), f.active ? 'Champ retiré.' : 'Champ réactivé.')
  }

  return (
    <Card>
      <CardHeader
        title="Champs patient"
        icon={<ListChecks className="w-5 h-5" />}
        subtitle="Les informations demandées pour chaque patient."
        actions={
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus className="w-4 h-4" /> Ajouter un champ
          </Button>
        }
      />
      {!fields ? (
        <div className="p-8 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
          {fields.map((f, i) => (
            <li key={f.id} className={`flex items-center gap-4 px-5 py-3 ${f.active ? '' : 'bg-slate-50/70'}`}>
              <div className="flex flex-col">
                <IconButton title="Monter" className="w-7 h-6" disabled={i === 0} onClick={() => act(() => window.api.moveField(f.id, -1))}>
                  <ArrowUp className="w-4 h-4" />
                </IconButton>
                <IconButton
                  title="Descendre"
                  className="w-7 h-6"
                  disabled={i === fields.length - 1}
                  onClick={() => act(() => window.api.moveField(f.id, 1))}
                >
                  <ArrowDown className="w-4 h-4" />
                </IconButton>
              </div>
              <div className="flex-1 min-w-0">
                <div className={`font-medium flex items-center gap-2 ${f.active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                  {f.label}
                  {f.required && f.active && <span className="text-xs font-medium text-rose-600 bg-rose-50 rounded-full px-2 py-0.5">Obligatoire</span>}
                  {f.locked && <Lock className="w-3.5 h-3.5 text-slate-400" aria-label="Indispensable" />}
                </div>
                <div className="text-sm text-slate-500">
                  {FIELD_TYPE_LABELS[f.type]}
                  {f.type === 'select' && f.options.length > 0 && ` · ${f.options.join(', ')}`}
                  {!f.active && ' · Retiré (données conservées)'}
                </div>
              </div>
              <IconButton title="Modifier" onClick={() => setEditing(f)}>
                <Pencil className="w-4 h-4" />
              </IconButton>
              <IconButton
                title={f.locked ? 'Champ indispensable' : f.active ? 'Retirer' : 'Réactiver'}
                disabled={f.locked}
                onClick={() => toggleActive(f)}
              >
                {f.active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <FieldEditor
        field={editing}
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

function FieldEditor({
  field,
  onClose,
  onSaved
}: {
  field: Field | 'new' | null
  onClose: () => void
  onSaved: (msg: string) => void
}): React.JSX.Element {
  const isNew = field === 'new'
  const f = field && field !== 'new' ? field : null
  const [form, setForm] = useState<FieldInput & { optionsText: string }>({ label: '', type: 'text', options: [], required: false, optionsText: '' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastField, setLastField] = useState<typeof field>(null)

  // Reset the form when a new field is opened.
  if (field !== lastField) {
    setLastField(field)
    setError(null)
    if (f) setForm({ label: f.label, type: f.type, options: f.options, required: f.required, optionsText: f.options.join('\n') })
    else setForm({ label: '', type: 'text', options: [], required: false, optionsText: '' })
  }

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    const input: FieldInput = {
      label: form.label,
      type: form.type,
      required: form.required,
      options: form.optionsText.split('\n').map((s) => s.trim()).filter(Boolean)
    }
    try {
      if (isNew) await window.api.createField(input)
      else if (f) await window.api.updateField(f.id, input)
      onSaved(isNew ? 'Champ ajouté.' : 'Champ enregistré.')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={field !== null}
      title={isNew ? 'Nouveau champ' : 'Modifier le champ'}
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
        <FormRow label="Nom du champ" required>
          <Input autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Ex. : Unité, Date de naissance…" />
        </FormRow>
        <FormRow label="Type" hint={f?.locked ? 'Ce champ est indispensable : son type ne peut pas changer.' : undefined}>
          <Select value={form.type} disabled={f?.locked} onChange={(e) => setForm({ ...form, type: e.target.value as FieldType })}>
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map((t) => (
              <option key={t} value={t}>
                {FIELD_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </FormRow>
        {form.type === 'select' && (
          <FormRow label="Choix possibles" required hint="Un choix par ligne.">
            <Textarea rows={5} value={form.optionsText} onChange={(e) => setForm({ ...form, optionsText: e.target.value })} placeholder={'1er régiment\n2e régiment'} />
          </FormRow>
        )}
        <Checkbox
          checked={f?.locked ? true : form.required}
          disabled={f?.locked}
          onChange={(v) => setForm({ ...form, required: v })}
          label="Champ obligatoire"
        />
        {error && <div className="rounded-xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</div>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
