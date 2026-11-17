import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Field, Patient, PatientData } from '@shared/types'
import { Button, FormRow, Input, Modal, Select } from './ui'
import { patientName } from '../lib/format'

/** Add / edit form generated from the active custom fields. */
export default function PatientForm({
  open,
  patient,
  onClose,
  onSaved
}: {
  open: boolean
  patient: Patient | null
  onClose: () => void
  onSaved: (p: Patient) => void
}): React.JSX.Element {
  const [fields, setFields] = useState<Field[]>([])
  const [values, setValues] = useState<PatientData>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [dup, setDup] = useState<Patient | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setFormError(null)
    setDup(null)
    setValues(patient ? { ...patient.data } : {})
    window.api.listFields().then(setFields).catch(() => setFields([]))
  }, [open, patient])

  // Live duplicate check on the matricule.
  const matricule = values.matricule || ''
  useEffect(() => {
    if (!open || !matricule.trim()) {
      setDup(null)
      return
    }
    const t = setTimeout(() => {
      window.api
        .findDuplicateMatricule(matricule, patient?.id)
        .then(setDup)
        .catch(() => setDup(null))
    }, 250)
    return () => clearTimeout(t)
  }, [matricule, open, patient])

  const set = (key: string, v: string): void => {
    setValues((prev) => ({ ...prev, [key]: v }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }))
  }

  const validate = (): boolean => {
    const errs: Record<string, string> = {}
    for (const f of fields) {
      const v = (values[f.key] || '').trim()
      if (f.required && !v) errs[f.key] = 'Ce champ est obligatoire.'
      else if (v && f.type === 'number' && !Number.isFinite(Number(v.replace(',', '.')))) errs[f.key] = 'Entrez un nombre.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const save = async (): Promise<void> => {
    setFormError(null)
    if (!validate()) return
    if (dup) {
      setFormError(`Ce matricule est déjà attribué à ${patientName(dup.data)}.`)
      return
    }
    setSaving(true)
    try {
      const p = patient ? await window.api.updatePatient(patient.id, values) : await window.api.createPatient(values)
      onSaved(p)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={patient ? 'Modifier le patient' : 'Nouveau patient'}
      onClose={onClose}
      width="max-w-2xl"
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
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          {fields.map((f, i) => (
            <FormRow key={f.id} label={f.label} required={f.required} error={errors[f.key]}>
              <FieldInput field={f} value={values[f.key] || ''} onChange={(v) => set(f.key, v)} autoFocus={i === 0} invalid={!!errors[f.key]} />
            </FormRow>
          ))}
        </div>
        {dup && (
          <div className="mt-4 flex items-start gap-3 rounded-xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              Attention : le matricule <b>{matricule}</b> est déjà attribué à <b>{patientName(dup.data)}</b>.
            </span>
          </div>
        )}
        {formError && <div className="mt-4 rounded-xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{formError}</div>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

export function FieldInput({
  field,
  value,
  onChange,
  autoFocus,
  invalid
}: {
  field: Field
  value: string
  onChange: (v: string) => void
  autoFocus?: boolean
  invalid?: boolean
}): React.JSX.Element {
  switch (field.type) {
    case 'select':
      return (
        <Select value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} invalid={invalid}>
          <option value="">— Choisir —</option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          {value && !field.options.includes(value) && <option value={value}>{value}</option>}
        </Select>
      )
    case 'date':
      return <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} invalid={invalid} />
    case 'number':
      return <Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} invalid={invalid} />
    default:
      return <Input value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} invalid={invalid} />
  }
}
